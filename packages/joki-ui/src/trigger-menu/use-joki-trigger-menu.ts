import { useActorRef, useSelector } from "@xstate/vue";
import {
  computed,
  inject,
  nextTick,
  onBeforeUnmount,
  onMounted,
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
import {
  TEXT_EDITOR,
  textDiff,
  type EditorChange,
  type TextEditorAdapter,
  type TextRange,
  type TokenInsert,
} from "../shared/text-editor.js";
import { useAnchoredPlacement, type PlacementAnchor } from "../shared/use-anchored-placement.js";
import { createCaretRects, insertText, type TextField } from "./caret.js";
import type {
  AsyncTriggerDefinition,
  TriggerMenuItemData,
  TriggerDefinition,
  TriggerMenuFamily,
  TriggerMenuOpenChangeDetails,
  TriggerMenuQueryChangeDetails,
  TriggerMenuSelectDetails,
} from "./trigger-context.js";
import { filterTriggerItems, findTriggerMatch, lookBehind, type TriggerMatch } from "./trigger-match.js";
import {
  triggerMenuMachine,
  type OpenChangeDecision,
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

export interface UseJokiTriggerMenuOptions<Item extends TriggerMenuItemData = TriggerMenuItemData> {
  readonly triggers: MaybeRefOrGetter<readonly TriggerDefinition<Item>[]>;
  readonly editor?: MaybeRefOrGetter<TextEditorAdapter | undefined>;
  readonly open?: MaybeRefOrGetter<boolean | undefined>;
  readonly loop?: MaybeRefOrGetter<boolean>;
  readonly placement?: MaybeRefOrGetter<PlacementOptions>;
  readonly onUpdateOpen?: (open: boolean) => void;
  readonly onOpenChange?: (open: boolean, details: TriggerMenuOpenChangeDetails) => void;
  readonly onQueryChange?: (query: string, details: TriggerMenuQueryChangeDetails) => void;
  readonly onSelect?: (
    item: Item,
    details: TriggerMenuSelectDetails<Item>,
  ) => void | PromiseLike<void | Partial<TokenInsert>>;
}

function isAsyncRule<Item extends TriggerMenuItemData>(
  rule: TriggerDefinition<Item>,
): rule is AsyncTriggerDefinition<Item> {
  return typeof rule.items === "function";
}

function isPromiseLike(value: unknown): value is PromiseLike<void | Partial<TokenInsert>> {
  return (
    value !== null &&
    (typeof value === "object" || typeof value === "function") &&
    "then" in value &&
    typeof value.then === "function"
  );
}

function isNodeLike(value: unknown): value is Node {
  return value !== null && typeof value === "object" && "nodeType" in value && typeof value.nodeType === "number";
}

function isKeyboardEventLike(event: Event | undefined): event is KeyboardEvent {
  return event !== undefined && "key" in event && typeof event.key === "string";
}

function isFocusEventLike(event: Event): event is FocusEvent {
  return "relatedTarget" in event;
}

function eventTargetNode(event: Event): Node | null {
  const first = typeof event.composedPath === "function" ? event.composedPath()[0] : undefined;
  const candidate = first ?? event.target;
  return isNodeLike(candidate) ? candidate : null;
}

function createElementAttrManager() {
  let appliedEl: HTMLElement | null = null;
  const saved = new Map<string, string | null>();

  function release(): void {
    if (appliedEl === null) return;
    for (const [name, previous] of saved) {
      if (previous === null) appliedEl.removeAttribute(name);
      else appliedEl.setAttribute(name, previous);
    }
    saved.clear();
    appliedEl = null;
  }

  function apply(el: HTMLElement | undefined, attrs: Record<string, string | undefined>): void {
    if (el !== appliedEl) release();
    if (el === undefined) return;
    appliedEl = el;
    for (const [name, previous] of saved) {
      if (!(name in attrs)) {
        if (previous === null) el.removeAttribute(name);
        else el.setAttribute(name, previous);
        saved.delete(name);
      }
    }
    for (const [name, value] of Object.entries(attrs)) {
      if (!saved.has(name)) saved.set(name, el.getAttribute(name));
      if (value === undefined) {
        if (el.hasAttribute(name)) el.removeAttribute(name);
      } else if (el.getAttribute(name) !== value) {
        el.setAttribute(name, value);
      }
    }
  }

  return { apply, release };
}

function createPointerMoveGuard() {
  let last: { readonly x: number; readonly y: number } | undefined;
  return (event: PointerEvent): boolean => {
    const moved = last === undefined || last.x !== event.clientX || last.y !== event.clientY;
    last = { x: event.clientX, y: event.clientY };
    return moved && event.pointerType !== "touch";
  };
}

function isReopenShortcut(event: KeyboardEvent): boolean {
  return event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey && (event.key === " " || event.code === "Space");
}

function keepFocusInPlace(event: PointerEvent): void {
  event.preventDefault();
}

function queryChangeReason(reason: TriggerMenuOpenChangeReason | null): TriggerMenuQueryChangeReason {
  if (reason === "imperative") return "imperative";
  if (reason === "shortcut") return "shortcut";
  return "input-change";
}

export function useJokiTriggerMenu<Item extends TriggerMenuItemData = TriggerMenuItemData>(
  options: UseJokiTriggerMenuOptions<Item>,
) {
  const uid = useId();
  const elements: PartElements = partElements();
  const listId = `joki-trigger-menu-list-${uid}`;
  const injectedEditor = inject(TEXT_EDITOR, null);

  const fieldEl = shallowRef<TextField | null>(null);
  const listCount = shallowRef(0);
  const emptyCount = shallowRef(0);
  const pointerMoved = createPointerMoveGuard();
  const adapterAttrs = createElementAttrManager();

  const externalAdapter = computed<TextEditorAdapter | undefined>(() => {
    if (fieldEl.value !== null) return undefined;
    return toValue(options.editor) ?? injectedEditor?.();
  });

  let disposed = false;
  let previousValue = "";
  let composing = false;
  let programmatic = false;
  let lastSelection = "";
  let rectAtField: ((offset: number) => DOMRect | null) | null = null;
  let lastRect = typeof DOMRect === "undefined" ? null : new DOMRect(0, 0, 0, 0);
  let detachFieldListeners: (() => void) | null = null;
  let detachAdapterListeners: (() => void) | null = null;
  let lastOpenChangeDecision: OpenChangeDecision | null = null;

  function proposeOpenChange(
    nextOpen: boolean,
    reason: TriggerMenuOpenChangeReason,
    nextTrigger: string | null,
  ): OpenChangeDecision {
    let canceled = false;
    const details: TriggerMenuOpenChangeDetails = {
      reason,
      trigger: nextOpen ? nextTrigger : null,
      cancel() {
        canceled = true;
      },
      get canceled() {
        return canceled;
      },
    };
    options.onOpenChange?.(nextOpen, details);
    if (canceled) {
      lastOpenChangeDecision = "cancel";
      return "cancel";
    }
    options.onUpdateOpen?.(nextOpen);
    const owned = controlledOpen();
    if (owned !== undefined && owned !== nextOpen) {
      lastOpenChangeDecision = "defer";
      return "defer";
    }
    lastOpenChangeDecision = "allow";
    return "allow";
  }

  const listed = computed(() => listCount.value > 0);
  const activeListId = computed(() => (listed.value ? listId : elements.panelId));
  const optionId = (index: number) => `${listId}-option-${index}`;

  const rules = () => toValue(options.triggers);
  const loop = () => toValue(options.loop) ?? true;
  const controlledOpen = () => toValue(options.open);
  const hasEmpty = () => emptyCount.value > 0;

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

  function writeContent(
    range: TextRange,
    content: string | TokenInsert,
    pending?: PromiseLike<void | Partial<TokenInsert>>,
  ): void {
    if (fieldEl.value !== null) {
      writeRange(range.start, range.end, typeof content === "string" ? content : content.label);
      return;
    }
    const adapter = externalAdapter.value;
    if (adapter === undefined) return;
    programmatic = true;
    try {
      adapter.replace(range, content, pending !== undefined ? { pending } : undefined);
    } finally {
      programmatic = false;
    }
  }

  function handleCommit(
    rawItem: TriggerMenuItemData,
    match: TriggerMatch,
    ruleIndex: number,
    event?: Event,
  ): void {
    const item = rawItem as Item;
    const rule = rules()[ruleIndex];
    const adapter = externalAdapter.value;
    const originField = fieldEl.value;
    const at = caret() ?? match.end;
    const range: TextRange = { start: match.start, end: at };
    const resolvedMatch: TriggerMatch = { ...match, end: at };
    let prevented = false;
    let settledSync = false;
    let customContent: { readonly value: string | TokenInsert } | undefined;

    const details: TriggerMenuSelectDetails<Item> = {
      trigger: resolvedMatch.trigger,
      match: resolvedMatch,
      item,
      event,
      insert: (content: string | TokenInsert) => {
        if (settledSync) {
          if (disposed || fieldEl.value !== originField || externalAdapter.value !== adapter) return;
          writeContent(range, content);
          return;
        }
        customContent = { value: content };
      },
      cancel: () => {
        prevented = true;
      },
      get canceled() {
        return prevented || customContent !== undefined;
      },
    };

    const selectResult = options.onSelect?.(item, details);
    settledSync = true;
    const pending = isPromiseLike(selectResult) ? selectResult : undefined;
    if (customContent !== undefined) {
      const content = customContent.value;
      writeContent(range, content, typeof content === "string" ? undefined : pending);
    } else if (!prevented) {
      const content: string | TokenInsert =
        rule?.insert?.(item, { match: resolvedMatch }) ??
        (adapter?.tokens === true
          ? {
              type: rule?.type ?? "mention",
              value: item.value,
              label: item.label,
              data: { trigger: resolvedMatch.trigger },
            }
          : `${resolvedMatch.trigger}${item.label} `);
      writeContent(range, content, typeof content === "string" ? undefined : pending);
    }

    const fromTab = isKeyboardEventLike(event) && event.key === "Tab";
    if (item.after === "submit" && !fromTab) {
      if (adapter !== undefined) {
        adapter.submit?.(event);
      } else {
        fieldEl.value?.form?.requestSubmit();
      }
    }
  }

  const actor = useActorRef(triggerMenuMachine, {
    input: {
      hasEmpty,
      getLoader: (ruleIndex) => {
        const rule = rules()[ruleIndex];
        return rule !== undefined && isAsyncRule(rule)
          ? (rule.items as TriggerItemsLoader<TriggerMenuItemData>)
          : null;
      },
      onCommit: handleCommit,
      canOpenChange: proposeOpenChange,
    },
  });

  const snap = useSelector(actor, (snapshot) => snapshot);
  const isActive = computed(() => snap.value.matches("active"));
  const isOpeningSettling = computed(() => snap.value.matches({ active: "settling" }));
  const isSettling = computed(
    () => isOpeningSettling.value || snap.value.matches({ active: { error: "settling" } }),
  );
  const match = computed(() => snap.value.context.match);
  const ruleIndex = computed(() => snap.value.context.ruleIndex);
  const activeIndex = computed(() => snap.value.context.activeIndex);
  const navigated = computed(() => snap.value.context.navigated);
  const items = computed(() => snap.value.context.items as readonly Item[]);
  const isAsyncActive = computed(() => snap.value.context.isAsync);
  const lastReason = computed(() => snap.value.context.lastReason);
  const status = computed<TriggerMenuAsyncStatus>(() =>
    snap.value.matches({ active: "loading" })
      ? "loading"
      : snap.value.matches({ active: "error" })
        ? "error"
        : "idle",
  );
  const machineOpen = computed(
    () =>
      snap.value.matches({ active: "open" }) ||
      snap.value.matches({ active: "loading" }) ||
      snap.value.matches({ active: { error: "settling" } }) ||
      snap.value.matches({ active: { error: "shown" } }) ||
      (snap.value.matches({ active: { error: "hidden" } }) && hasEmpty()),
  );
  const isOpen = computed(() => (controlledOpen() === false ? false : machineOpen.value));
  const isMounted = computed(() => isOpen.value || (controlledOpen() !== false && isSettling.value));
  const isLoading = computed(() => status.value === "loading");
  const isEmpty = computed(() => isOpen.value && !isLoading.value && items.value.length === 0);
  const trigger = computed(() => match.value?.trigger ?? null);
  const query = computed(() => match.value?.query ?? "");

  const anchorOffset = computed<number | null>(() => (isOpen.value && match.value !== null ? match.value.start : null));

  const virtualAnchor = computed<PlacementAnchor>(() => {
    const offset = anchorOffset.value;
    const field = fieldEl.value;
    if (offset !== null && field !== null) {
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
    }
    const adapter = externalAdapter.value;
    if (offset === null || adapter === undefined) return null;
    return {
      getBoundingClientRect: () => {
        const measured = adapter.rectAt(offset);
        if (measured !== null) {
          const rect = new DOMRect(measured.x, measured.y, measured.width, measured.height);
          lastRect = rect;
          return rect;
        }
        return lastRect ?? adapter.element?.getBoundingClientRect() ?? new DOMRect(0, 0, 0, 0);
      },
    };
  });

  useAnchoredPlacement(
    virtualAnchor,
    () => elements.panel.value,
    () => isOpen.value || elements.present.value,
    () => ({ ...DEFAULT_PLACEMENT, ...toValue(options.placement) }),
    `--${elements.panelId.replace(/[^\w-]/g, "-")}-anchor`,
  );

  function caret(): number | null {
    const field = fieldEl.value;
    if (field !== null) {
      if (field.ownerDocument.activeElement !== field) return null;
      if (field.selectionStart === null || field.selectionEnd === null) return null;
      return field.selectionStart === field.selectionEnd ? field.selectionEnd : null;
    }
    const sel = externalAdapter.value?.selection() ?? null;
    return sel !== null && sel.start === sel.end ? sel.end : null;
  }

  function matchAtCaret() {
    const at = caret();
    if (at === null) return null;
    const currentRules = rules();
    if (currentRules.length === 0) return null;
    const length = lookBehind(currentRules);
    const field = fieldEl.value;
    if (field !== null) {
      const offset = Math.max(0, at - length);
      return findTriggerMatch(field.value.slice(offset, at), offset, currentRules);
    }
    const before = externalAdapter.value?.textBefore(length) ?? null;
    return before !== null ? findTriggerMatch(before.text, before.offset, currentRules) : null;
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
    sync = false,
  ): void {
    const rule = rules()[found.rule];
    if (rule === undefined) return;
    const asyncRule = isAsyncRule(rule);
    actor.send({
      type: "MATCH",
      match: found.match,
      ruleIndex: found.rule,
      items: asyncRule ? [] : resolveStaticItems(found.rule, found.match.query),
      isAsync: asyncRule,
      reason,
      forceReopen,
      sync,
    });
  }

  function evaluateMatchAfterEdit(editStart: number, editEnd: number, user: boolean): void {
    const found = matchAtCaret();
    const current = match.value;
    const touched = found !== null && editStart <= found.match.end && editEnd >= found.match.start;
    const same =
      found !== null &&
      current !== null &&
      current.start === found.match.start &&
      current.trigger === found.match.trigger;

    if (found === null || (!same && !(user && touched))) {
      if (isActive.value) actor.send({ type: "CLOSE", reason: "input-change", invalidate: true });
      return;
    }

    dispatchMatch(found, "input-change");
  }

  function processEdit(range: TextRange, insertedLength: number, user: boolean): void {
    actor.send({ type: "EDIT_TRACKED", range, inserted: insertedLength });
    if (programmatic) return;
    evaluateMatchAfterEdit(range.start, range.start + insertedLength, user);
  }

  function onBeforeInput(): void {
    const field = fieldEl.value;
    if (field !== null && !composing) previousValue = field.value;
  }

  function processInput(user: boolean): void {
    const field = fieldEl.value;
    if (field === null || composing) return;
    const value = field.value;
    const { range, inserted } = textDiff(previousValue, value);
    previousValue = value;
    processEdit(range, inserted.length, user);
  }

  function recordSelection(): void {
    const field = fieldEl.value;
    if (field !== null) lastSelection = `${field.selectionStart}:${field.selectionEnd}`;
  }

  function onInput(event: Event): void {
    if ((event as InputEvent).isComposing === false) composing = false;
    if (composing) return;
    processInput(!programmatic);
    recordSelection();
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
    if (range.start !== range.end || inserted.length > 0) processInput(true);
    recordSelection();
  }

  function onSelection(): void {
    if (!isActive.value || programmatic) return;
    const current = match.value;
    if (current === null) return;
    const at = caret();
    if (at === null || at < current.start + current.trigger.length) {
      actor.send({ type: "CLOSE", reason: "caret-move", invalidate: true });
      return;
    }
    const found = matchAtCaret();
    if (found === null || found.match.start !== current.start || found.match.trigger !== current.trigger) {
      actor.send({ type: "CLOSE", reason: "caret-move", invalidate: true });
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
    if (isActive.value) actor.send({ type: "CLOSE", reason: "focus-out" });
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
    for (const type of selectionEvents) field.addEventListener(type, noteSelection);

    return () => {
      field.removeEventListener("beforeinput", onBeforeInput);
      field.removeEventListener("input", onInput);
      field.removeEventListener("compositionstart", onCompositionStart);
      field.removeEventListener("compositionend", onCompositionEnd);
      field.removeEventListener("blur", onBlur);
      for (const type of selectionEvents) field.removeEventListener(type, noteSelection);
      rectAtField = null;
    };
  }

  let boundAdapterTarget: { readonly root: EventTarget; readonly detach: () => void } | null = null;

  function releaseAdapterDomListeners(): void {
    boundAdapterTarget?.detach();
    boundAdapterTarget = null;
  }

  function syncAdapterDomListeners(adapter: TextEditorAdapter): void {
    const el = adapter.element;
    if (el === undefined) {
      releaseAdapterDomListeners();
      return;
    }
    const root = el.getRootNode();
    if (boundAdapterTarget?.root === root) return;
    releaseAdapterDomListeners();

    const onAdapterKeydown = (event: Event) => {
      if (!isKeyboardEventLike(event)) return;
      const currentEl = adapter.element;
      if (currentEl === undefined) return;
      const target = eventTargetNode(event);
      if (target !== null && currentEl.contains(target)) {
        handleKeydown(event);
      }
    };

    const onAdapterFocusOut = (event: Event) => {
      if (!isFocusEventLike(event)) return;
      const currentEl = adapter.element;
      if (currentEl === undefined || !isActive.value) return;
      const target = eventTargetNode(event);
      if (target === null || !currentEl.contains(target)) return;
      const related = event.relatedTarget;
      if (isNodeLike(related) && (currentEl.contains(related) || elements.panel.value?.contains(related))) return;
      actor.send({ type: "CLOSE", reason: "focus-out" });
    };

    root.addEventListener("keydown", onAdapterKeydown, true);
    root.addEventListener("focusout", onAdapterFocusOut);
    boundAdapterTarget = {
      root,
      detach: () => {
        root.removeEventListener("keydown", onAdapterKeydown, true);
        root.removeEventListener("focusout", onAdapterFocusOut);
      },
    };
  }

  function syncAdapterAttrs(): void {
    const adapter = externalAdapter.value;
    const el = adapter?.element;
    if (adapter === undefined || el === undefined) {
      releaseAdapterDomListeners();
      adapterAttrs.release();
      return;
    }
    syncAdapterDomListeners(adapter);
    const open = isOpen.value;
    const activeDesc = open && navigated.value && activeIndex.value >= 0 ? optionId(activeIndex.value) : undefined;
    const isCombobox = el.getAttribute("role") === "combobox";
    adapterAttrs.apply(el, {
      ...(isCombobox ? { "aria-expanded": String(open) } : {}),
      "aria-autocomplete": "list",
      "aria-haspopup": "listbox",
      "aria-controls": open ? activeListId.value : undefined,
      "aria-activedescendant": activeDesc,
    });
  }

  function attachAdapter(adapter: TextEditorAdapter): () => void {
    let composedEdit: { readonly start: number; readonly end: number; readonly user: boolean } | null = null;

    const unsubscribe = adapter.subscribe((change: EditorChange) => {
      syncAdapterAttrs();
      if (change.type === "compositionstart") {
        composedEdit = null;
      } else if (change.type === "compositionend") {
        if (!adapter.composing() && composedEdit !== null) {
          const edit = composedEdit;
          composedEdit = null;
          if (!programmatic) evaluateMatchAfterEdit(edit.start, edit.end, edit.user);
        }
      } else if (change.type === "input") {
        if (adapter.composing()) {
          actor.send({ type: "EDIT_TRACKED", range: change.range, inserted: change.inserted.length });
          const editEnd = change.range.start + change.inserted.length;
          const delta = change.inserted.length - (change.range.end - change.range.start);
          composedEdit =
            composedEdit === null
              ? { start: change.range.start, end: editEnd, user: change.user }
              : {
                  start: Math.min(composedEdit.start, change.range.start),
                  end: Math.max(composedEdit.end + delta, editEnd),
                  user: composedEdit.user || change.user,
                };
          return;
        }
        composedEdit = null;
        processEdit(change.range, change.inserted.length, change.user);
      } else if (change.type === "selection") {
        onSelection();
      }
    });

    syncAdapterAttrs();

    return () => {
      unsubscribe();
      releaseAdapterDomListeners();
      adapterAttrs.release();
    };
  }

  function syncControlledOpen(next: boolean | undefined, previous?: boolean | undefined): void {
    if (next === false || (next === undefined && previous !== undefined)) {
      if (isActive.value) actor.send({ type: "SYNC_CLOSE" });
    } else if (next === true && !machineOpen.value) {
      reopenAtCaret("imperative", true);
    }
  }

  function registerField(element: TextField | null): void {
    if (element === fieldEl.value) return;
    detachFieldListeners?.();
    detachFieldListeners = null;
    fieldEl.value = element;
    if (element !== null) {
      detachFieldListeners = attachField(element);
      if (controlledOpen() === true) syncControlledOpen(true);
    }
  }

  function moveBy(step: 1 | -1): void {
    const enabled = items.value.flatMap((item, index) => (item.disabled ? [] : [index]));
    if (enabled.length === 0) return;
    const next = rovingTarget(enabled, activeIndex.value, step, loop());
    if (next !== undefined) actor.send({ type: "MOVE", index: next, navigated: true });
  }

  function reopenAtCaret(reason: TriggerMenuOpenChangeReason, sync = false): boolean {
    const found = matchAtCaret();
    if (found === null) return false;
    dispatchMatch(found, reason, true, sync);
    return true;
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || isInputMethodKeydown(event)) return;
    if (externalAdapter.value?.composing() ?? composing) return;

    if (isReopenShortcut(event)) {
      if (reopenAtCaret("shortcut")) event.preventDefault();
      return;
    }

    if (!isOpen.value) return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (event.altKey || event.metaKey) return;
      event.preventDefault();
      moveBy(event.key === "ArrowDown" ? 1 : -1);
      return;
    }

    if (event.key === "Enter") {
      if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      actor.send({ type: "COMMIT", event });
      return;
    }

    if (event.key === "Tab") {
      if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
      const activeItem = items.value[activeIndex.value];
      if (activeItem !== undefined && !activeItem.disabled) {
        event.preventDefault();
        actor.send({ type: "COMMIT", event });
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      actor.send({ type: "CLOSE", reason: "escape-key", remember: true });
    }
  }

  function dismissFromOutside(event: PointerEvent): void {
    const target = eventTargetNode(event);
    if (target === null) return;
    const hostEl = fieldEl.value ?? externalAdapter.value?.element;
    if (elements.panel.value?.contains(target) || hostEl?.contains(target)) return;
    lastOpenChangeDecision = null;
    actor.send({ type: "CLOSE", reason: "outside-press" });
    if (lastOpenChangeDecision === "cancel") {
      event.preventDefault();
    }
  }

  watch(
    externalAdapter,
    (adapter, previous) => {
      detachAdapterListeners?.();
      detachAdapterListeners = null;
      if (previous !== undefined && previous !== adapter && isActive.value) {
        actor.send({ type: "CLOSE", reason: "imperative" });
      }
      if (adapter !== undefined && typeof document !== "undefined") {
        detachAdapterListeners = attachAdapter(adapter);
        if (controlledOpen() === true) syncControlledOpen(true);
      }
    },
    { immediate: true },
  );

  watch(
    () => [externalAdapter.value, externalAdapter.value?.element, isOpen.value, navigated.value, activeIndex.value, activeListId.value] as const,
    () => {
      if (typeof document !== "undefined") syncAdapterAttrs();
    },
    { immediate: true },
  );

  onMounted(() => {
    if (externalAdapter.value !== undefined) syncAdapterAttrs();
  });

  watch(isSettling, async (settling) => {
    if (!settling) return;
    await nextTick();
    if (isSettling.value) actor.send({ type: "SETTLED" });
  });

  const outsideDocs = new Set<Document>();

  function setOutsideListener(open: boolean): void {
    for (const doc of outsideDocs) {
      doc.removeEventListener("pointerdown", dismissFromOutside, true);
    }
    outsideDocs.clear();
    if (!open || typeof document === "undefined") return;
    outsideDocs.add(document);
    const hostDoc = (fieldEl.value ?? externalAdapter.value?.element)?.ownerDocument;
    if (hostDoc !== undefined && hostDoc !== null) outsideDocs.add(hostDoc);
    for (const doc of outsideDocs) {
      doc.addEventListener("pointerdown", dismissFromOutside, true);
    }
  }

  watch(isOpen, setOutsideListener);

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
    (next, previous) => {
      if (next === undefined && previous === undefined) return;
      syncControlledOpen(next, previous);
    },
    { immediate: true },
  );

  watch(
    () => {
      if (!isActive.value || isAsyncActive.value || match.value === null) return null;
      return {
        query: match.value.query,
        items: resolveStaticItems(ruleIndex.value, match.value.query),
        emptyAllowed: hasEmpty(),
      };
    },
    (next, prev) => {
      if (next === null) return;
      if (prev !== undefined && prev !== null && next.query !== prev.query && next.emptyAllowed === prev.emptyAllowed) {
        return;
      }
      actor.send({ type: "ITEMS_CHANGED", items: next.items });
    },
  );

  watch([activeIndex, isOpen], async ([index, open]) => {
    if (!open || index < 0 || typeof document === "undefined") return;
    await nextTick();
    document.getElementById(optionId(index))?.scrollIntoView({ block: "nearest" });
  });

  onBeforeUnmount(() => {
    disposed = true;
    detachFieldListeners?.();
    detachFieldListeners = null;
    detachAdapterListeners?.();
    detachAdapterListeners = null;
    setOutsideListener(false);
  });

  function listLabel(): Record<string, string | undefined> {
    const el = fieldEl.value ?? externalAdapter.value?.element ?? null;
    if (el === null) return {};
    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) return { "aria-labelledby": labelledBy };
    const labels =
      el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? Array.from(el.labels ?? []) : [];
    if (labels.length > 0) {
      return {
        "aria-labelledby": labels.map((label, index) => (label.id ||= `${listId}-label-${index}`)).join(" "),
      };
    }
    const label = el.getAttribute("aria-label");
    return label ? { "aria-label": label } : {};
  }

  const family: TriggerMenuFamily = {
    elements,
    isOpen: () => isOpen.value,
    isMounted: () => isMounted.value,
    isEmpty: () => isEmpty.value,
    isLoading: () => isLoading.value,
    status: () => status.value,
    trigger: () => trigger.value,
    query: () => query.value,
    count: () => items.value.length,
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
    syncExternalValue: (value: string) => {
      previousValue = value;
    },
    dismiss: (reason: TriggerMenuOpenChangeReason = "escape-key") => {
      actor.send({ type: "CLOSE", reason, remember: reason === "escape-key" });
    },
    inputBindings(kind: "input" | "textarea") {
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
    },
    contentBindings() {
      const useOwnListbox = !listed.value;
      return {
        id: elements.panelId,
        role: useOwnListbox ? "listbox" : "presentation",
        tabindex: -1,
        hidden: isOpeningSettling.value ? "" : undefined,
        "data-state": isOpen.value ? "open" : "closed",
        "data-trigger": trigger.value ?? undefined,
        "aria-busy": useOwnListbox && isLoading.value ? "true" : undefined,
        ...(useOwnListbox ? listLabel() : {}),
        onPointerdown: keepFocusInPlace,
      };
    },
    listBindings() {
      return {
        id: listId,
        role: "listbox",
        "aria-busy": isLoading.value ? "true" : undefined,
        ...listLabel(),
        onPointerdown: keepFocusInPlace,
      };
    },
    itemBindings(index: number) {
      const item = items.value[index];
      const highlighted = activeIndex.value === index;
      const disabled = item?.disabled === true;
      return {
        id: optionId(index),
        role: "option",
        tabindex: -1,
        "aria-selected": highlighted ? "true" : "false",
        "aria-disabled": disabled ? "true" : undefined,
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
          actor.send({ type: "COMMIT", event });
        },
      };
    },
  };

  return {
    family,
    items: () => items.value,
    match: () => match.value,
  };
}
