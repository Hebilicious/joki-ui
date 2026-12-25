import { useActorRef, useSelector } from "@xstate/vue";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  shallowRef,
  toValue,
  useId,
  watch,
  type MaybeRefOrGetter,
} from "vue";
import { partElements, type PartElements } from "../shared/context.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import type { PlacementOptions } from "../shared/placement.js";
import { rovingTarget } from "../shared/roving-focus.js";
import { useAnchoredPlacement, type PlacementAnchor } from "../shared/use-anchored-placement.js";
import { createCaretRects, insertText, textDiff, type TextField } from "./caret.js";
import type {
  AsyncTriggerDefinition,
  JokiTriggerMenuItemData,
  TriggerDefinition,
  TriggerMenuOpenChangeDetails,
  TriggerMenuQueryChangeDetails,
  TriggerMenuSelectDetails,
} from "./trigger-context.js";
import { filterTriggerItems, findTriggerMatch, lookBehind, type TriggerMatch } from "./trigger-match.js";
import {
  triggerMenuMachine,
  type TriggerItemsLoader,
  type TriggerMenuAsyncStatus,
  type TriggerMenuOpenChangeReason,
  type TriggerMenuQueryChangeReason,
} from "./trigger-menu-machine.js";

const DEFAULT_PLACEMENT: PlacementOptions = {
  side: "bottom",
  align: "start",
  offset: 4,
  padding: 8,
  strategy: "script",
};

const PAGE_STEP = 10;

export interface UseJokiTriggerMenuOptions<Item extends JokiTriggerMenuItemData = JokiTriggerMenuItemData> {
  readonly triggers: MaybeRefOrGetter<readonly TriggerDefinition<Item>[]>;
  readonly open?: MaybeRefOrGetter<boolean | undefined>;
  readonly autoHighlight?: MaybeRefOrGetter<boolean>;
  readonly loop?: MaybeRefOrGetter<boolean>;
  readonly placement?: MaybeRefOrGetter<PlacementOptions>;
  readonly shortcut?: MaybeRefOrGetter<string | false>;
  readonly status?: MaybeRefOrGetter<TriggerMenuAsyncStatus | undefined>;
  readonly keepOpenWhenEmpty?: MaybeRefOrGetter<boolean>;
  readonly onUpdateOpen?: (open: boolean) => void;
  readonly onOpenChange?: (open: boolean, details: TriggerMenuOpenChangeDetails) => void;
  readonly onQueryChange?: (query: string, details: TriggerMenuQueryChangeDetails) => void;
  readonly onSelect?: (item: Item, details: TriggerMenuSelectDetails<Item>) => void;
}

function isAsyncRule<Item extends JokiTriggerMenuItemData>(
  rule: TriggerDefinition<Item>,
): rule is AsyncTriggerDefinition<Item> {
  return typeof rule.items === "function";
}

function createPointerMoveGuard() {
  let last: { readonly x: number; readonly y: number } | undefined;
  return (event: PointerEvent): boolean => {
    const moved = last === undefined || last.x !== event.clientX || last.y !== event.clientY;
    last = { x: event.clientX, y: event.clientY };
    return moved && event.pointerType !== "touch";
  };
}

function matchesShortcut(event: KeyboardEvent, shortcut: string): boolean {
  const parts = shortcut
    .toLowerCase()
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  const key = parts[parts.length - 1]!;
  const modifiers = new Set(parts.slice(0, -1));
  if (event.ctrlKey !== modifiers.has("ctrl")) return false;
  if (event.altKey !== modifiers.has("alt")) return false;
  if (event.shiftKey !== modifiers.has("shift")) return false;
  if (event.metaKey !== modifiers.has("meta")) return false;
  if (key === "space") return event.key === " " || event.code === "Space";
  return event.key.toLowerCase() === key;
}

function keepFocusInPlace(event: PointerEvent): void {
  event.preventDefault();
}

function queryChangeReason(reason: TriggerMenuOpenChangeReason | null): TriggerMenuQueryChangeReason {
  if (reason === "imperative") return "imperative";
  if (reason === "shortcut") return "shortcut";
  return "input-change";
}

export function useJokiTriggerMenu<Item extends JokiTriggerMenuItemData = JokiTriggerMenuItemData>(
  options: UseJokiTriggerMenuOptions<Item>,
) {
  const uid = useId();
  const elements: PartElements = partElements();
  const listId = `joki-trigger-menu-list-${uid}`;

  const fieldEl = shallowRef<TextField | null>(null);
  const listCount = shallowRef(0);
  const emptyCount = shallowRef(0);
  const pointerMoved = createPointerMoveGuard();

  let previousValue = "";
  let composing = false;
  let programmatic = false;
  let lastSelection = "";
  let rectAtField: ((offset: number) => DOMRect | null) | null = null;
  let lastRect = typeof DOMRect === "undefined" ? null : new DOMRect(0, 0, 0, 0);
  let detachFieldListeners: (() => void) | null = null;

  const listed = computed(() => listCount.value > 0);
  const activeListId = computed(() => (listed.value ? listId : elements.panelId));
  const optionId = (index: number) => `${listId}-option-${index}`;

  const rules = () => toValue(options.triggers);
  const autoHighlight = () => toValue(options.autoHighlight) ?? true;
  const loop = () => toValue(options.loop) ?? true;
  const externalStatus = () => toValue(options.status);
  const controlledOpen = () => toValue(options.open);
  const hasEmpty = () =>
    emptyCount.value > 0 || toValue(options.keepOpenWhenEmpty) === true || externalStatus() === "loading";

  function writeRange(start: number, end: number, text: string): void {
    const field = fieldEl.value;
    if (field === null) return;
    programmatic = true;
    try {
      insertText(field, { start, end }, text);
    } finally {
      programmatic = false;
    }
    previousValue = field.value;
    lastSelection = `${field.selectionStart}:${field.selectionEnd}`;
  }

  function handleCommit(
    rawItem: JokiTriggerMenuItemData,
    match: TriggerMatch,
    ruleIndex: number,
    commitOptions: { readonly tab: boolean; readonly event?: Event | undefined },
  ): void {
    const item = rawItem as Item;
    const rule = rules()[ruleIndex];
    const at = caret() ?? match.end;
    const range = { start: match.start, end: at };
    const resolvedMatch: TriggerMatch = { ...match, end: at };
    let prevented = false;
    let inserted = false;

    const details: TriggerMenuSelectDetails<Item> = {
      trigger: resolvedMatch.trigger,
      match: resolvedMatch,
      item,
      event: commitOptions.event,
      insert: (content: string) => {
        inserted = true;
        writeRange(range.start, range.end, content);
      },
      preventDefault: () => {
        prevented = true;
      },
      get defaultPrevented() {
        return prevented || inserted;
      },
    };

    options.onSelect?.(item, details);
    if (!details.defaultPrevented) {
      const content =
        rule?.insert?.(item, { match: resolvedMatch }) ?? `${resolvedMatch.trigger}${item.label} `;
      writeRange(range.start, range.end, content);
    }
  }

  const actor = useActorRef(triggerMenuMachine, {
    input: {
      hasEmpty,
      autoHighlight,
      getLoader: (ruleIndex) => {
        const rule = rules()[ruleIndex];
        if (rule === undefined || !isAsyncRule(rule)) return null;
        return {
          loader: rule.items as TriggerItemsLoader<JokiTriggerMenuItemData>,
          debounce: rule.debounce ?? 0,
        };
      },
      onCommit: handleCommit,
    },
  });

  const inOpenOrLoading = useSelector(
    actor,
    (snapshot) => snapshot.matches({ active: "open" }) || snapshot.matches({ active: "loading" }),
  );
  const inErrorShown = useSelector(actor, (snapshot) => snapshot.matches({ active: { error: "shown" } }));
  const inErrorHidden = useSelector(actor, (snapshot) => snapshot.matches({ active: { error: "hidden" } }));
  const isSettling = useSelector(
    actor,
    (snapshot) => snapshot.matches({ active: "settling" }) || snapshot.matches({ active: { error: "settling" } }),
  );
  const isActive = useSelector(actor, (snapshot) => snapshot.matches("active"));
  const match = useSelector(actor, (snapshot) => snapshot.context.match);
  const ruleIndex = useSelector(actor, (snapshot) => snapshot.context.ruleIndex);
  const activeIndex = useSelector(actor, (snapshot) => snapshot.context.activeIndex);
  const navigated = useSelector(actor, (snapshot) => snapshot.context.navigated);
  const items = useSelector(actor, (snapshot) => snapshot.context.items as readonly Item[]);
  const loadStatus = useSelector<typeof actor, TriggerMenuAsyncStatus>(actor, (snapshot) =>
    snapshot.matches({ active: "loading" })
      ? "loading"
      : snapshot.matches({ active: "error" })
        ? "error"
        : "idle",
  );
  const isAsyncActive = useSelector(actor, (snapshot) => snapshot.context.isAsync);
  const lastReason = useSelector(actor, (snapshot) => snapshot.context.lastReason);

  const machineOpen = computed(() => inOpenOrLoading.value || inErrorShown.value || (inErrorHidden.value && hasEmpty()));
  const isOpen = computed(() => {
    const controlled = controlledOpen();
    if (controlled === false) return false;
    return machineOpen.value;
  });
  const isMounted = computed(() => isOpen.value || (controlledOpen() !== false && isSettling.value));

  const status = computed<TriggerMenuAsyncStatus>(() => externalStatus() ?? loadStatus.value);
  const isLoading = computed(() => status.value === "loading");
  const isEmpty = computed(() => isOpen.value && !isLoading.value && items.value.length === 0);
  const trigger = computed(() => match.value?.trigger ?? null);
  const query = computed(() => match.value?.query ?? "");

  const anchorOffset = computed<number | null>(() => (isOpen.value && match.value !== null ? match.value.start : null));

  const virtualAnchor = computed<PlacementAnchor>(() => {
    const offset = anchorOffset.value;
    const field = fieldEl.value;
    if (offset === null || field === null) return null;
    return {
      getBoundingClientRect: () => {
        const measured = rectAtField?.(offset) ?? null;
        if (measured !== null) {
          lastRect = measured;
          return measured;
        }
        return lastRect ?? field.getBoundingClientRect();
      },
    };
  });

  useAnchoredPlacement(
    virtualAnchor,
    () => elements.panel.value,
    () => isOpen.value,
    () => ({ ...DEFAULT_PLACEMENT, ...toValue(options.placement) }),
    `--${elements.panelId.replace(/[^\w-]/g, "-")}-anchor`,
  );

  function caret(): number | null {
    const field = fieldEl.value;
    if (field === null || field.ownerDocument.activeElement !== field) return null;
    if (field.selectionStart === null || field.selectionEnd === null) return null;
    return field.selectionStart === field.selectionEnd ? field.selectionEnd : null;
  }

  function matchAtCaret() {
    const field = fieldEl.value;
    const at = caret();
    if (field === null || at === null) return null;
    const currentRules = rules();
    if (currentRules.length === 0) return null;
    const length = lookBehind(currentRules);
    const offset = Math.max(0, at - length);
    const text = field.value.slice(offset, at);
    return findTriggerMatch(text, offset, currentRules);
  }

  function resolveStaticItems(ruleIdx: number, currentQuery: string): readonly Item[] {
    const rule = rules()[ruleIdx];
    if (rule === undefined || isAsyncRule(rule)) return [];
    return filterTriggerItems(rule.items, currentQuery, rule.filter ?? "contains");
  }

  function dispatchMatch(
    found: NonNullable<ReturnType<typeof matchAtCaret>>,
    reason: TriggerMenuOpenChangeReason,
    forceReopen = false,
  ): void {
    const rule = rules()[found.rule];
    if (rule === undefined) return;
    const asyncRule = isAsyncRule(rule);
    const resolvedItems = asyncRule ? [] : resolveStaticItems(found.rule, found.match.query);
    actor.send({
      type: "MATCH",
      match: found.match,
      ruleIndex: found.rule,
      items: resolvedItems,
      isAsync: asyncRule,
      reason,
      forceReopen,
    });
  }

  function onBeforeInput(): void {
    const field = fieldEl.value;
    if (field !== null && !composing) {
      previousValue = field.value;
    }
  }

  function processInput(user: boolean): void {
    const field = fieldEl.value;
    if (field === null || composing) return;
    const value = field.value;
    const { range, inserted } = textDiff(previousValue, value);
    previousValue = value;

    actor.send({ type: "EDIT_TRACKED", range, inserted: inserted.length });
    if (programmatic) return;

    const found = matchAtCaret();
    const current = match.value;
    const editEnd = range.start + inserted.length;
    const touched = found !== null && range.start <= found.match.end && editEnd >= found.match.start;
    const same =
      found !== null &&
      current !== null &&
      current.start === found.match.start &&
      current.trigger === found.match.trigger;

    if (found === null || (!same && !(user && touched))) {
      if (isActive.value) actor.send({ type: "CLOSE", reason: "input-change" });
      return;
    }

    dispatchMatch(found, "input-change");
  }

  function onInput(event: Event): void {
    const inputEvent = event as InputEvent;
    if (inputEvent.isComposing === false) composing = false;
    if (composing) return;
    processInput(!programmatic);
    noteSelection();
  }

  function onCompositionStart(): void {
    const field = fieldEl.value;
    composing = true;
    if (field !== null) previousValue = field.value;
  }

  function onCompositionEnd(): void {
    composing = false;
    const field = fieldEl.value;
    if (field === null) return;
    const { range, inserted } = textDiff(previousValue, field.value);
    if (range.start !== range.end || inserted.length > 0) {
      processInput(true);
    }
    noteSelection();
  }

  function onSelection(): void {
    if (!isActive.value || programmatic) return;
    const current = match.value;
    if (current === null) return;
    const at = caret();
    if (at === null || at < current.start + current.trigger.length) {
      actor.send({ type: "CLOSE", reason: "caret-move" });
      return;
    }
    const found = matchAtCaret();
    if (found === null || found.match.start !== current.start || found.match.trigger !== current.trigger) {
      actor.send({ type: "CLOSE", reason: "caret-move" });
    }
  }

  function noteSelection(): void {
    const field = fieldEl.value;
    if (field === null) return;
    const key = `${field.selectionStart}:${field.selectionEnd}`;
    if (key === lastSelection) return;
    lastSelection = key;
    onSelection();
  }

  function onBlur(): void {
    composing = false;
    lastSelection = "";
    if (isActive.value) {
      actor.send({ type: "CLOSE", reason: "focus-out" });
    }
  }

  function attachField(field: TextField): () => void {
    previousValue = field.value;
    lastSelection = `${field.selectionStart}:${field.selectionEnd}`;
    rectAtField = createCaretRects(field);

    const selectionEvents = ["selectionchange", "keyup", "pointerup", "focus"] as const;
    field.addEventListener("beforeinput", onBeforeInput);
    field.addEventListener("input", onInput);
    field.addEventListener("compositionstart", onCompositionStart);
    field.addEventListener("compositionend", onCompositionEnd);
    field.addEventListener("blur", onBlur);
    for (const type of selectionEvents) {
      field.addEventListener(type, noteSelection);
    }

    return () => {
      field.removeEventListener("beforeinput", onBeforeInput);
      field.removeEventListener("input", onInput);
      field.removeEventListener("compositionstart", onCompositionStart);
      field.removeEventListener("compositionend", onCompositionEnd);
      field.removeEventListener("blur", onBlur);
      for (const type of selectionEvents) {
        field.removeEventListener(type, noteSelection);
      }
      rectAtField = null;
    };
  }

  function registerField(element: TextField | null): void {
    if (element === fieldEl.value) return;
    detachFieldListeners?.();
    detachFieldListeners = null;
    fieldEl.value = element;
    if (element !== null) {
      detachFieldListeners = attachField(element);
      if (controlledOpen() === true) {
        reopenAtCaret("imperative");
      }
    }
  }

  function enabledIndexes(): number[] {
    return items.value.flatMap((item, index) => (item.disabled ? [] : [index]));
  }

  function moveBy(step: 1 | -1 | "first" | "last"): void {
    const enabled = enabledIndexes();
    if (enabled.length === 0) return;
    const next = rovingTarget(enabled, activeIndex.value, step, loop());
    if (next !== undefined) {
      actor.send({ type: "MOVE", index: next, navigated: true });
    }
  }

  function movePage(direction: 1 | -1): void {
    const enabled = enabledIndexes();
    if (enabled.length === 0) return;
    const pos = enabled.indexOf(activeIndex.value);
    const start = pos >= 0 ? pos : direction > 0 ? 0 : enabled.length - 1;
    const nextPos = Math.max(0, Math.min(enabled.length - 1, start + direction * PAGE_STEP));
    const next = enabled[nextPos];
    if (next !== undefined) {
      actor.send({ type: "MOVE", index: next, navigated: true });
    }
  }

  function reopenAtCaret(reason: TriggerMenuOpenChangeReason): boolean {
    const found = matchAtCaret();
    if (found === null) return false;
    dispatchMatch(found, reason, true);
    return true;
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || isInputMethodKeydown(event)) return;

    const shortcut = toValue(options.shortcut) ?? "ctrl+space";
    if (shortcut !== false && shortcut !== "" && matchesShortcut(event, shortcut)) {
      if (reopenAtCaret("shortcut")) {
        event.preventDefault();
      }
      return;
    }

    if (!isOpen.value) return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (event.altKey || event.metaKey) return;
      event.preventDefault();
      moveBy(event.key === "ArrowDown" ? 1 : -1);
      return;
    }

    if (event.key === "PageDown" || event.key === "PageUp") {
      event.preventDefault();
      movePage(event.key === "PageDown" ? 1 : -1);
      return;
    }

    if (event.key === "Enter") {
      if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      actor.send({ type: "COMMIT", tab: false, event });
      return;
    }

    if (event.key === "Tab") {
      if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
      const activeItem = items.value[activeIndex.value];
      if (activeItem !== undefined && !activeItem.disabled) {
        event.preventDefault();
        actor.send({ type: "COMMIT", tab: true, event });
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      actor.send({ type: "DISMISS", reason: "escape-key", remember: true });
    }
  }

  function dismissFromOutside(event: PointerEvent): void {
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (elements.panel.value?.contains(target) || fieldEl.value?.contains(target)) return;
    actor.send({ type: "CLOSE", reason: "outside-press" });
  }

  watch(isSettling, async (settling) => {
    if (!settling) return;
    await nextTick();
    if (isSettling.value) actor.send({ type: "SETTLED" });
  });

  watch(isOpen, (open) => {
    if (typeof document !== "undefined") {
      if (open) document.addEventListener("pointerdown", dismissFromOutside, true);
      else document.removeEventListener("pointerdown", dismissFromOutside, true);
    }
  });

  watch(machineOpen, (open, wasOpen) => {
    if (wasOpen !== undefined && open !== wasOpen) {
      const reason = lastReason.value ?? "imperative";
      options.onUpdateOpen?.(open);
      options.onOpenChange?.(open, { reason, trigger: open ? trigger.value : null });
    }
  });

  watch(
    () => [isActive.value, query.value, trigger.value] as const,
    ([active, nextQuery, nextTrigger], prev) => {
      if (!active || nextTrigger === null) return;
      if (prev !== undefined && prev[0] && prev[1] === nextQuery && prev[2] === nextTrigger) return;
      options.onQueryChange?.(nextQuery, {
        reason: queryChangeReason(lastReason.value),
        trigger: nextTrigger,
      });
    },
  );

  watch(
    controlledOpen,
    (next) => {
      if (next === undefined) return;
      if (!next && isActive.value) {
        actor.send({ type: "CLOSE", reason: "imperative" });
      } else if (next && !machineOpen.value) {
        reopenAtCaret("imperative");
      }
    },
    { immediate: true },
  );

  watch(
    () => {
      if (!isActive.value || isAsyncActive.value || match.value === null) return null;
      return {
        items: resolveStaticItems(ruleIndex.value, match.value.query),
        emptyAllowed: hasEmpty(),
      };
    },
    (next) => {
      if (next === null) return;
      actor.send({ type: "ITEMS_CHANGED", items: next.items });
    },
  );

  watch([activeIndex, isOpen], async ([index, open]) => {
    if (!open || index < 0 || typeof document === "undefined") return;
    await nextTick();
    document.getElementById(optionId(index))?.scrollIntoView({ block: "nearest" });
  });

  onBeforeUnmount(() => {
    detachFieldListeners?.();
    detachFieldListeners = null;
    if (typeof document !== "undefined") {
      document.removeEventListener("pointerdown", dismissFromOutside, true);
    }
  });

  function listLabel(): Record<string, string | undefined> {
    const el = fieldEl.value;
    if (el === null) return {};
    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) return { "aria-labelledby": labelledBy };
    const labels = Array.from(el.labels ?? []);
    if (labels.length > 0) {
      return {
        "aria-labelledby": labels
          .map((label, index) => (label.id ||= `${listId}-label-${index}`))
          .join(" "),
      };
    }
    const label = el.getAttribute("aria-label");
    return label ? { "aria-label": label } : {};
  }

  function close(reason: TriggerMenuOpenChangeReason = "imperative"): void {
    actor.send({ type: "CLOSE", reason });
  }

  function dismiss(reason: TriggerMenuOpenChangeReason = "escape-key"): void {
    actor.send({ type: "DISMISS", reason, remember: reason === "escape-key" });
  }

  function insert(content: string): void {
    const at = caret();
    if (at === null) return;
    const current = match.value;
    writeRange(current !== null ? current.start : at, at, content);
    if (current !== null) actor.send({ type: "CLOSE", reason: "item-press" });
  }

  function focus(): void {
    fieldEl.value?.focus();
  }

  function inputBindings(kind: "input" | "textarea"): Record<string, unknown> {
    const open = isOpen.value;
    const activeDesc = open && navigated.value && activeIndex.value >= 0 ? optionId(activeIndex.value) : undefined;
    return {
      role: kind === "input" ? "combobox" : undefined,
      "aria-expanded": kind === "input" ? String(open) : undefined,
      "aria-autocomplete": "list",
      "aria-haspopup": "listbox",
      "aria-controls": open ? activeListId.value : undefined,
      "aria-activedescendant": activeDesc,
      "data-state": open ? "open" : "closed",
      "data-trigger": open ? (trigger.value ?? undefined) : undefined,
      onKeydown: handleKeydown,
    };
  }

  function contentBindings(): Record<string, unknown> {
    const useOwnListbox = !listed.value;
    return {
      id: elements.panelId,
      role: useOwnListbox ? "listbox" : "presentation",
      tabindex: -1,
      hidden: isSettling.value ? "" : undefined,
      "data-state": isOpen.value ? "open" : "closed",
      "data-trigger": trigger.value ?? undefined,
      "aria-busy": useOwnListbox && isLoading.value ? "true" : undefined,
      ...(useOwnListbox ? listLabel() : {}),
      onPointerdown: keepFocusInPlace,
    };
  }

  function listBindings(): Record<string, unknown> {
    return {
      id: listId,
      role: "listbox",
      "aria-busy": isLoading.value ? "true" : undefined,
      ...listLabel(),
      onPointerdown: keepFocusInPlace,
    };
  }

  function itemBindings(index: number): Record<string, unknown> {
    const item = items.value[index];
    const highlighted = activeIndex.value === index;
    const disabled = item?.disabled === true;
    return {
      id: optionId(index),
      role: "option",
      tabindex: -1,
      "aria-selected": highlighted ? "true" : "false",
      "aria-disabled": disabled ? "true" : undefined,
      "data-state": highlighted ? "checked" : "unchecked",
      "data-highlighted": highlighted ? "" : undefined,
      "data-disabled": disabled ? "" : undefined,
      onPointerdown: keepFocusInPlace,
      onPointermove: (event: PointerEvent) => {
        if (!disabled && pointerMoved(event) && activeIndex.value !== index) {
          actor.send({ type: "MOVE", index, navigated: false });
        }
      },
      onClick: (event: MouseEvent) => {
        if (disabled || item === undefined) return;
        actor.send({ type: "MOVE", index, navigated: false });
        actor.send({ type: "COMMIT", tab: false, event });
      },
    };
  }

  return {
    elements,
    panelId: elements.panelId,
    listId,
    isOpen: () => isOpen.value,
    isMounted: () => isMounted.value,
    isSettling: () => isSettling.value,
    isEmpty: () => isEmpty.value,
    isLoading: () => isLoading.value,
    status: () => status.value,
    trigger: () => trigger.value,
    query: () => query.value,
    items: () => items.value,
    count: () => items.value.length,
    match: () => match.value,
    listed: () => listed.value,
    registerField,
    registerList: () => {
      listCount.value += 1;
      return () => {
        listCount.value = Math.max(0, listCount.value - 1);
      };
    },
    registerEmpty: () => {
      emptyCount.value += 1;
      return () => {
        emptyCount.value = Math.max(0, emptyCount.value - 1);
      };
    },
    close,
    dismiss,
    insert,
    focus,
    syncExternalValue: (value: string) => {
      previousValue = value;
    },
    inputBindings,
    contentBindings,
    listBindings,
    itemBindings,
  };
}
