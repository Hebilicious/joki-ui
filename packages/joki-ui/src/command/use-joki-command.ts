import { useActorRef, useSelector } from "@xstate/vue";
import { computed, nextTick, shallowRef, useId, watch } from "vue";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { activeAfterOptionsChange, useListboxCore } from "../shared/listbox-core.js";
import type { CommandInputConnection, JokiCommandItemData } from "./command-context.js";
import {
  commandPagesMachine,
  commonPrefixLength,
  createPagesChangeDetails,
  effectivePageState,
  samePages,
  type CommandPagesChangeDetails,
  type CommandPagesChangeReason,
  type PendingPageSync,
} from "./command-pages-machine.js";

/* A filter field over a list of results that is always shown, like a command palette: DOM focus stays
   in the field, whose `aria-activedescendant` names the highlighted result. The app filters the
   results itself and passes them in; the command moves the highlight, manages nested pages with
   per-page query restoration, and reports choices.
   The design follows ui-sdk's Command (https://github.com/vercel-labs/ui, packages/core/src/components/
   command, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). */

export interface JokiCommandOptions {
  readonly items: () => readonly JokiCommandItemData[];
  readonly loop: () => boolean;
  readonly pages: () => readonly string[] | undefined;
  readonly defaultPages: () => readonly string[];
  readonly onSelect: (index: number) => void;
  readonly onUpdatePages: (pages: readonly string[]) => void;
  readonly onPagesChange: (pages: readonly string[], details: CommandPagesChangeDetails) => void;
}

// Browsers may fire pointermove with unchanged coordinates when layout or scroll moves items under a resting pointer.
function createPointerMoveGuard() {
  let last: { readonly x: number; readonly y: number } | undefined;
  return (event: PointerEvent): boolean => {
    const moved = last === undefined || last.x !== event.clientX || last.y !== event.clientY;
    last = { x: event.clientX, y: event.clientY };
    return moved && event.pointerType !== "touch";
  };
}

interface ItemPageEntry {
  readonly page: string;
}

export function useJokiCommand(options: JokiCommandOptions) {
  const listId = `joki-command-${useId()}`;
  const highlighted = shallowRef(-1);
  const pointerMoved = createPointerMoveGuard();
  const itemPages = new Map<number, ItemPageEntry>();
  let connectedInput: CommandInputConnection | null = null;

  const initialPages = options.pages() ?? options.defaultPages();
  const actor = useActorRef(commandPagesMachine, { input: { initialPages } });
  const snapshot = useSelector(actor, (state) => state);
  const pages = computed(() => snapshot.value.context.pages);
  const page = computed(() => pages.value.at(-1) ?? null);

  watch(
    () => {
      const controlled = options.pages();
      return controlled === undefined ? undefined : [...controlled];
    },
    (next) => {
      if (next !== undefined) actor.send({ type: "SYNC_PAGES", pages: next });
    },
    { flush: "sync" },
  );

  function readQuery(): string {
    const pending = actor.getSnapshot().context.pending;
    return pending !== null ? pending.appliedQuery : (connectedInput?.getQuery() ?? "");
  }

  function writeQuery(next: string): void {
    connectedInput?.setQuery(next);
  }

  function currentPageState() {
    return effectivePageState(actor.getSnapshot().context);
  }

  function requestPagesTransition(
    nextPages: readonly string[],
    nextQueries: readonly string[],
    nextQuery: string | undefined,
    uncontrolledEvent:
      | { readonly type: "PUSH"; readonly page: string; readonly query: string }
      | { readonly type: "POP" }
      | { readonly type: "SET_PAGES"; readonly pages: readonly string[] },
    reason: CommandPagesChangeReason,
    event?: Event,
  ): boolean {
    const { pages: current } = currentPageState();
    if (samePages(current, nextPages)) return false;

    const details = createPagesChangeDetails(reason, event);
    options.onPagesChange(nextPages, details);
    if (details.canceled) return false;

    const controlled = options.pages() !== undefined;
    const previousQuery = readQuery();
    if (controlled) {
      const appliedQuery = nextQuery ?? previousQuery;
      const pending: PendingPageSync = {
        nextPages,
        nextQueries,
        previousQuery,
        appliedQuery,
      };
      actor.send({ type: "STAGE_CONTROLLED", pending });
      const recorded = actor.getSnapshot().context.pending;
      options.onUpdatePages(nextPages);
      if (samePages(options.pages() ?? [], nextPages)) {
        actor.send({ type: "SYNC_PAGES", pages: nextPages });
      }
      if (nextQuery !== undefined) writeQuery(nextQuery);
      if (recorded !== null && actor.getSnapshot().context.pending === recorded) {
        void nextTick(() => {
          const currentPending = actor.getSnapshot().context.pending;
          if (currentPending !== recorded) return;
          actor.send({ type: "SYNC_EXPIRED", expected: recorded });
          if (recorded.appliedQuery !== recorded.previousQuery && readQuery() === recorded.appliedQuery) {
            writeQuery(recorded.previousQuery);
          }
        });
      }
    } else {
      actor.send(uncontrolledEvent);
      options.onUpdatePages(nextPages);
      if (nextQuery !== undefined) writeQuery(nextQuery);
    }
    return true;
  }

  function push(nextPage: string, reason: CommandPagesChangeReason = "imperative", event?: Event): boolean {
    const { pages: currentPages, queries } = currentPageState();
    const currentQuery = readQuery();
    const nextPages = [...currentPages, nextPage];
    const nextQueries = [...queries.slice(0, currentPages.length), currentQuery];
    return requestPagesTransition(
      nextPages,
      nextQueries,
      "",
      { type: "PUSH", page: nextPage, query: currentQuery },
      reason,
      event,
    );
  }

  function pop(reason: CommandPagesChangeReason = "imperative", event?: Event): boolean {
    const { pages: currentPages, queries } = currentPageState();
    if (currentPages.length === 0) return false;
    const nextPages = currentPages.slice(0, -1);
    const restoredQuery = queries[nextPages.length] ?? "";
    const nextQueries = queries.slice(0, nextPages.length);
    return requestPagesTransition(nextPages, nextQueries, restoredQuery, { type: "POP" }, reason, event);
  }

  function setPages(
    nextPages: readonly string[],
    reason: CommandPagesChangeReason = "imperative",
    event?: Event,
  ): boolean {
    const { pages: currentPages, queries } = currentPageState();
    const copied = [...nextPages];
    const prefix = commonPrefixLength(currentPages, copied);
    const nextQueries = queries.slice(0, prefix);
    return requestPagesTransition(
      copied,
      nextQueries,
      undefined,
      { type: "SET_PAGES", pages: copied },
      reason,
      event,
    );
  }

  function commit(index: number, event?: Event): void {
    const item = options.items()[index];
    if (item === undefined || item.disabled) return;
    const targetPage = itemPages.get(index)?.page ?? item.page;
    if (targetPage !== undefined) {
      push(targetPage, "item-press", event);
      return;
    }
    options.onSelect(index);
  }

  const core = useListboxCore({
    id: listId,
    options: options.items,
    active: () => highlighted.value,
    onMove: (index) => {
      highlighted.value = index;
    },
    onCommit: (event) => {
      if (highlighted.value >= 0) commit(highlighted.value, event);
    },
    onOptionsChange: (enabled) => {
      highlighted.value = activeAfterOptionsChange(highlighted.value, enabled);
    },
    loop: options.loop,
  });

  watch(
    [options.items, pages],
    () => {
      highlighted.value = core.enabledIndexes()[0] ?? -1;
    },
    { immediate: true },
  );

  return {
    get count() {
      return options.items().length;
    },
    get page() {
      return page.value;
    },
    get pages() {
      return pages.value;
    },
    push,
    pop,
    setPages,
    connectInput(connection: CommandInputConnection) {
      connectedInput = connection;
      return () => {
        if (connectedInput === connection) connectedInput = null;
      };
    },
    registerItemPage(index: number, targetPage: string) {
      const entry: ItemPageEntry = { page: targetPage };
      itemPages.set(index, entry);
      return () => {
        if (itemPages.get(index) === entry) itemPages.delete(index);
      };
    },
    input() {
      return {
        role: "combobox",
        autocomplete: "off",
        autocapitalize: "none",
        spellcheck: "false" as const,
        "aria-expanded": "true" as const,
        "aria-controls": listId,
        "aria-autocomplete": "list" as const,
        "aria-activedescendant": core.activeDescendant(),
        onKeydown: (event: KeyboardEvent) => {
          if (core.navigate(event)) return;
          if (isInputMethodKeydown(event)) return;
          const fieldText = event.target instanceof HTMLInputElement ? event.target.value : readQuery();
          if (event.key === "Escape") {
            if (fieldText !== "") {
              event.preventDefault();
              writeQuery("");
            } else if (pop("escape-key", event)) {
              event.preventDefault();
            }
            return;
          }
          if (event.key === "Backspace" && fieldText === "" && pop("back", event)) {
            event.preventDefault();
          }
        },
      };
    },
    get list() {
      return core.listbox;
    },
    item(index: number) {
      const option = core.option(index, highlighted.value === index);
      return {
        ...option,
        onPointermove: (event: PointerEvent) => {
          if (pointerMoved(event)) option.onPointermove();
        },
      };
    },
  };
}
