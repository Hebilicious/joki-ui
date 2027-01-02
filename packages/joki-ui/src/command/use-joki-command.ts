import { useActorRef, useSelector } from "@xstate/vue";
import { computed, nextTick, shallowRef, useId, watch } from "vue";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { activeAfterOptionsChange, useListboxCore } from "../shared/listbox-core.js";
import type { CommandInputConnection, CommandItemData } from "./command-context.js";
import {
  commandPagesMachine,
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
  readonly items: () => readonly CommandItemData[];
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

export function useJokiCommand(options: JokiCommandOptions) {
  const listId = `joki-command-${useId()}`;
  const highlighted = shallowRef(-1);
  const pointerMoved = createPointerMoveGuard();
  let connectedInput: CommandInputConnection | null = null;

  const initialPages = options.pages() ?? options.defaultPages();
  const actor = useActorRef(commandPagesMachine, { input: { initialPages } });
  const snapshot = useSelector(actor, (state) => state);
  const pages = computed(() => snapshot.value.context.pages);
  const page = computed(() => pages.value.at(-1) ?? null);

  function readQuery(): string {
    return connectedInput?.getQuery() ?? "";
  }

  function writeQuery(next: string): void {
    connectedInput?.setQuery(next);
  }

  watch(
    () => {
      const controlled = options.pages();
      return controlled === undefined ? undefined : [...controlled];
    },
    (next) => {
      if (next === undefined) return;
      const pending = actor.getSnapshot().context.pending;
      const matchedQuery = pending !== null && samePages(pending.nextPages, next) ? pending.nextQuery : undefined;
      actor.send({ type: "SYNC_PAGES", pages: next });
      if (matchedQuery !== undefined) writeQuery(matchedQuery);
    },
    { flush: "sync" },
  );

  function requestPagesTransition(
    nextPages: readonly string[],
    nextQueries: readonly string[],
    nextQuery: string,
    uncontrolledEvent: { readonly type: "PUSH"; readonly page: string; readonly query: string } | { readonly type: "POP" },
    reason: CommandPagesChangeReason,
    event?: Event,
  ): boolean {
    if (samePages(actor.getSnapshot().context.pages, nextPages)) return false;

    let canceled = false;
    const details: CommandPagesChangeDetails = {
      reason,
      event,
      cancel() {
        canceled = true;
      },
      get canceled() {
        return canceled;
      },
    };
    options.onPagesChange(nextPages, details);
    if (canceled) return false;

    if (options.pages() !== undefined) {
      const pending: PendingPageSync = { nextPages, nextQueries, nextQuery };
      actor.send({ type: "STAGE_CONTROLLED", pending });
      options.onUpdatePages(nextPages);
      if (actor.getSnapshot().context.pending === pending) {
        void nextTick(() => {
          const snap = actor.getSnapshot();
          if (snap.status === "active" && snap.context.pending === pending) {
            actor.send({ type: "SYNC_EXPIRED", expected: pending });
          }
        });
      }
    } else {
      actor.send(uncontrolledEvent);
      options.onUpdatePages(nextPages);
      writeQuery(nextQuery);
    }
    return true;
  }

  function push(nextPage: string, reason: CommandPagesChangeReason, event?: Event): boolean {
    const { pages: currentPages, queries } = actor.getSnapshot().context;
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

  function pop(reason: CommandPagesChangeReason, event?: Event): boolean {
    const { pages: currentPages, queries } = actor.getSnapshot().context;
    if (currentPages.length === 0) return false;
    const nextPages = currentPages.slice(0, -1);
    const restoredQuery = queries[nextPages.length] ?? "";
    const nextQueries = queries.slice(0, nextPages.length);
    return requestPagesTransition(nextPages, nextQueries, restoredQuery, { type: "POP" }, reason, event);
  }

  function commit(index: number, event?: Event): void {
    const item = options.items()[index];
    if (item === undefined || item.disabled) return;
    if (item.page !== undefined) {
      push(item.page, "item-press", event);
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
    connectInput(connection: CommandInputConnection) {
      connectedInput = connection;
      return () => {
        if (connectedInput === connection) connectedInput = null;
      };
    },
    focus() {
      connectedInput?.focus();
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
      const option = core.option(index);
      return {
        ...option,
        onPointermove: (event: PointerEvent) => {
          if (pointerMoved(event)) option.onPointermove();
        },
      };
    },
  };
}
