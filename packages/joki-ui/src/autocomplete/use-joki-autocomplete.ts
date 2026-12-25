// Composable for JokiAutocomplete: wires autocompleteMachine, shared listbox core, anchored
// top-layer placement, local/external suggestion filtering, inline completion and arrow preview,
// native input form & JokiField integration, and keyboard/pointer interaction.
//
// Designed from Vercel's ui-sdk Autocomplete (https://github.com/vercel-labs/ui,
// packages/core/src/components/autocomplete/, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.

import { useActorRef, useSelector } from "@xstate/vue";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  toValue,
  useId,
  watch,
  type MaybeRefOrGetter,
} from "vue";
import type { FieldControlBinding } from "../field/field-context.js";
import {
  submitImplicitly,
  watchFieldsetDisabled,
  watchFormReset,
  type FormResetWatcher,
} from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { useListboxCore } from "../shared/listbox-core.js";
import type { PlacementOptions } from "../shared/placement.js";
import { useAnchoredPlacement } from "../shared/use-anchored-placement.js";
import type {
  AutocompleteElements,
  AutocompleteFilter,
  AutocompleteOpenChangeDetails,
  AutocompleteOpenChangeReason,
  AutocompleteQueryChangeDetails,
  AutocompleteQueryChangeReason,
  AutocompleteStatus,
  AutocompleteSubmitDetails,
  AutocompleteValueChangeDetails,
  AutocompleteValueChangeReason,
  JokiAutocompleteItemData,
} from "./autocomplete-context.js";
import { autocompleteMachine, type AutocompleteHighlightSource } from "./autocomplete-machine.js";

export interface JokiAutocompleteOptions<Item extends JokiAutocompleteItemData = JokiAutocompleteItemData> {
  readonly modelValue: () => string | undefined;
  readonly defaultValue: () => string | undefined;
  readonly items: () => readonly Item[];
  readonly emptyItems: () => readonly Item[] | undefined;
  readonly filter: () => AutocompleteFilter<Item>;
  readonly inlineComplete: () => boolean;
  readonly autoHighlight: () => boolean;
  readonly openOnFocus: () => boolean;
  readonly submitOnSelect: () => boolean;
  readonly status: () => AutocompleteStatus;
  readonly loop: () => boolean;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly placement: MaybeRefOrGetter<PlacementOptions>;
  readonly field: FieldControlBinding | null;
  readonly onUpdateModelValue: (value: string) => void;
  readonly onValueChange: (value: string, details: AutocompleteValueChangeDetails) => void;
  readonly onQueryChange: (query: string, details: AutocompleteQueryChangeDetails) => void;
  readonly onOpenChange: (open: boolean, details: AutocompleteOpenChangeDetails) => void;
  readonly onSubmit: (value: string, details: AutocompleteSubmitDetails) => void;
  readonly onLoadMore: () => void;
}

function createPointerMoveGuard() {
  let last: { readonly x: number; readonly y: number } | undefined;
  return (event: PointerEvent): boolean => {
    const moved = last === undefined || last.x !== event.clientX || last.y !== event.clientY;
    last = { x: event.clientX, y: event.clientY };
    return moved && event.pointerType !== "touch";
  };
}

function keepFocusInPlace(event: PointerEvent): void {
  event.preventDefault();
}

function placeCaretAtEnd(input: HTMLInputElement | null): void {
  if (input === null || input.ownerDocument.activeElement !== input) return;
  const end = input.value.length;
  input.setSelectionRange(end, end);
}

function matchesFilter<Item extends JokiAutocompleteItemData>(
  item: Item,
  query: string,
  filter: AutocompleteFilter<Item>,
): boolean {
  if (filter === false || query === "") return true;
  if (typeof filter === "function") return filter(item, query);
  const needle = query.toLowerCase();
  const candidates = item.keywords ? [item.label, ...item.keywords] : [item.label];
  if (filter === "startsWith") {
    return candidates.some((text) => text.toLowerCase().startsWith(needle));
  }
  return candidates.some((text) => text.toLowerCase().includes(needle));
}

function findInlineCompletion<Item extends JokiAutocompleteItemData>(
  query: string,
  items: readonly Item[],
): Item | undefined {
  if (query === "") return undefined;
  const needle = query.toLowerCase();
  return items.find((item) => !item.disabled && item.label.toLowerCase().startsWith(needle));
}

function createValueChangeDetails(
  reason: AutocompleteValueChangeReason,
  event?: Event,
  item?: { readonly value: string; readonly label: string },
): AutocompleteValueChangeDetails {
  let canceled = false;
  return {
    reason,
    event,
    item,
    cancel() {
      canceled = true;
    },
    get canceled() {
      return canceled;
    },
  };
}

export function useJokiAutocomplete<Item extends JokiAutocompleteItemData>(
  options: JokiAutocompleteOptions<Item>,
) {
  const id = useId();
  const inputRef = shallowRef<HTMLInputElement | null>(null);
  const elements: AutocompleteElements = {
    triggerId: options.field?.id ?? `joki-autocomplete-input-${id}`,
    panelId: `joki-autocomplete-panel-${id}`,
    listId: `joki-autocomplete-list-${id}`,
    trigger: () => inputRef.value,
    input: inputRef,
    triggerEl: shallowRef<HTMLElement | null>(null),
    clear: shallowRef<HTMLElement | null>(null),
    panel: shallowRef<HTMLElement | null>(null),
  };

  const initialControlled = options.modelValue();
  const localValue = shallowRef(initialControlled ?? options.defaultValue() ?? "");
  const localQuery = shallowRef(localValue.value);
  const fieldsetDisabled = shallowRef(false);
  const pointerMoved = createPointerMoveGuard();

  const isControlled = () => options.modelValue() !== undefined;
  const currentValue = computed(() => options.modelValue() ?? localValue.value);
  const disabled = computed(
    () => options.disabled() || (options.field?.disabled() ?? false) || fieldsetDisabled.value,
  );
  const readonly = computed(() => options.readonly());
  const editable = () => !disabled.value && !readonly.value;
  const required = computed(() => options.required() || (options.field?.required() ?? false));
  const fieldName = computed(() => options.name() ?? options.field?.name());

  function filterItemsFor(queryText: string): readonly Item[] {
    if (queryText === "") {
      const fallback = options.emptyItems();
      if (fallback !== undefined) return fallback;
    }
    const filter = options.filter();
    const list = options.items();
    if (filter === false || queryText === "") return list;
    return list.filter((item) => matchesFilter(item, queryText, filter));
  }

  const visibleItems = computed<readonly Item[]>(() => filterItemsFor(localQuery.value));

  function enabledKeysOf(list: readonly Item[]): string[] {
    return list.flatMap((item) => (item.disabled ? [] : [item.value]));
  }

  function lastEnabledKeyOf(list: readonly Item[]): string | null {
    return enabledKeysOf(list).at(-1) ?? null;
  }

  function signatureOf(list: readonly Item[]): string | null {
    const last = list.at(-1);
    return last === undefined ? null : `${list.length}:${last.value}`;
  }

  function autoHighlightFor(
    queryText: string,
    list: readonly Item[],
    preferredKey?: string,
  ): { readonly key: string | null; readonly source: AutocompleteHighlightSource } {
    if (queryText.length > 0 && (options.autoHighlight() || options.inlineComplete())) {
      return { key: preferredKey ?? enabledKeysOf(list)[0] ?? null, source: "auto" };
    }
    return { key: null, source: "none" };
  }

  let requestedValue = currentValue.value;
  let lastOpenEvent: Event | undefined;
  let disposed = false;
  let resetWatcher: FormResetWatcher | undefined;

  function writeQuery(next: string, reason: AutocompleteQueryChangeReason): void {
    if (next === localQuery.value) return;
    localQuery.value = next;
    options.onQueryChange(next, { reason });
  }

  function scheduleControlledSync(attempted: string): void {
    void nextTick(() => {
      const controlled = options.modelValue();
      if (controlled === undefined || controlled === attempted) return;
      const inputEl = elements.input.value;
      localValue.value = controlled;
      requestedValue = controlled;
      if (inputEl !== null && inputEl.value !== controlled) {
        inputEl.value = controlled;
      }
      writeQuery(controlled, "sync");
    });
  }

  function applyValue(
    next: string,
    reason: AutocompleteValueChangeReason,
    config: {
      readonly event?: Event | undefined;
      readonly query?: string | undefined;
      readonly item?: { readonly value: string; readonly label: string } | undefined;
      readonly moveCaret?: boolean | undefined;
    } = {},
  ): boolean {
    if (!editable() && reason !== "reset") return false;
    const previous = currentValue.value;
    const nextQuery = config.query ?? next;

    if (next !== previous) {
      const details = createValueChangeDetails(reason, config.event, config.item);
      options.onValueChange(next, details);
      if (details.canceled) {
        const inputEl = elements.input.value;
        if (inputEl !== null && inputEl.value !== previous) {
          inputEl.value = previous;
        }
        return false;
      }
      requestedValue = next;
      localValue.value = next;
      resetWatcher?.invalidate();
      options.onUpdateModelValue(next);
      if (isControlled()) scheduleControlledSync(next);
    }

    const queryReason: AutocompleteQueryChangeReason =
      reason === "list-navigation" || reason === "escape-key" ? "sync" : reason;
    writeQuery(nextQuery, queryReason);

    const inputEl = elements.input.value;
    if (inputEl !== null) {
      if (inputEl.value !== next) inputEl.value = next;
      if (config.moveCaret) placeCaretAtEnd(inputEl);
    }
    options.field?.checkValidity();
    return true;
  }

  function emitSubmit(event?: Event): boolean {
    options.onSubmit(currentValue.value, { event });
    return !(event?.defaultPrevented ?? false);
  }

  const actor = useActorRef(autocompleteMachine, {
    input: {
      submitInput: (event) => {
        if (!emitSubmit(event)) {
          event?.preventDefault();
        }
      },
      acceptInline: () => {
        writeQuery(currentValue.value, "accept-inline");
      },
      revertToQuery: (event) => {
        const reverted = applyValue(localQuery.value, "escape-key", {
          event,
          query: localQuery.value,
          moveCaret: true,
        });
        if (!reverted) {
          writeQuery(currentValue.value, "sync");
        }
      },
      loadMore: () => {
        options.onLoadMore();
      },
    },
  });

  const isOpen = useSelector(actor, (snapshot) => snapshot.matches("open"));
  const highlightedKey = useSelector(actor, (snapshot) => snapshot.context.highlightedKey);
  const isInlineActive = useSelector(
    actor,
    (snapshot) => snapshot.matches({ open: "inlineCompleted" }) || snapshot.matches({ open: "previewing" }),
  );

  const activeIndex = computed(() => {
    const key = highlightedKey.value;
    if (key === null) return -1;
    return visibleItems.value.findIndex((item) => !item.disabled && item.value === key);
  });

  function send(event: Parameters<typeof actor.send>[0]): void {
    if (disposed) return;
    actor.send(event);
  }

  function commitItem(item: Item | undefined, event?: Event): void {
    if (item === undefined || item.disabled || !editable()) return;
    const accepted = applyValue(item.label, "item-press", {
      event,
      query: item.label,
      item: { value: item.value, label: item.label },
      moveCaret: true,
    });
    if (!accepted) {
      if (event instanceof KeyboardEvent) event.preventDefault();
      return;
    }
    lastOpenEvent = event;
    send({ type: "COMMIT" });
    if (options.submitOnSelect()) {
      const allowed = emitSubmit(event);
      if (event instanceof MouseEvent || event instanceof PointerEvent) {
        if (allowed) submitImplicitly(elements.input.value?.form);
      } else if (!allowed) {
        event?.preventDefault();
      }
    } else if (event instanceof KeyboardEvent) {
      event.preventDefault();
    }
  }

  function applyClear(reason: AutocompleteValueChangeReason, event?: Event): boolean {
    if (!editable()) return false;
    if (!applyValue("", reason, { event, query: "", moveCaret: true })) return false;
    lastOpenEvent = event;
    send({ type: "CLEAR" });
    return true;
  }

  function previewItem(target: Item): boolean {
    const query = localQuery.value;
    if (!applyValue(target.label, "list-navigation", { query })) return false;
    const inputEl = elements.input.value;
    if (inputEl !== null && inputEl.ownerDocument.activeElement === inputEl) {
      const start = target.label.toLowerCase().startsWith(query.toLowerCase()) ? query.length : target.label.length;
      inputEl.setSelectionRange(start, target.label.length);
    }
    return currentValue.value !== query;
  }

  const core = useListboxCore({
    id: elements.listId,
    options: () => visibleItems.value,
    active: () => activeIndex.value,
    onMove: (index) => {
      const target = visibleItems.value[index];
      if (target === undefined || target.disabled) return;
      const previewed = options.inlineComplete() && previewItem(target);
      send({
        type: "HIGHLIGHT",
        key: target.value,
        source: "user",
        previewed,
        lastItemKey: lastEnabledKeyOf(visibleItems.value),
        itemsSignature: signatureOf(visibleItems.value),
        status: options.status(),
      });
    },
    onCommit: (event) => {
      commitItem(visibleItems.value[activeIndex.value], event);
    },
    shown: () => isOpen.value,
    loop: options.loop,
  });

  useAnchoredPlacement(
    () => elements.input.value,
    elements.panel,
    () => isOpen.value,
    () => toValue(options.placement),
    `--joki-autocomplete-${id.replace(/[^\w-]/g, "-")}-anchor`,
  );

  function ownsTarget(target: Node): boolean {
    const labels = elements.input.value?.labels;
    const inLabel = labels !== null && labels !== undefined && [...labels].some((label) => label.contains(target));
    return Boolean(
      inLabel ||
        elements.input.value?.contains(target) ||
        elements.triggerEl.value?.contains(target) ||
        elements.clear.value?.contains(target) ||
        elements.panel.value?.contains(target),
    );
  }

  function dismissFromOutside(event: PointerEvent): void {
    const target = event.target;
    if (!(target instanceof Node) || ownsTarget(target)) return;
    lastOpenEvent = event;
    send({ type: "DISMISS", reason: "outside-press" });
  }

  watch(isOpen, (open) => {
    if (open) {
      document.addEventListener("pointerdown", dismissFromOutside, true);
    } else {
      document.removeEventListener("pointerdown", dismissFromOutside, true);
    }
    const reason = actor.getSnapshot().context.lastOpenReason;
    const event = lastOpenEvent;
    lastOpenEvent = undefined;
    options.onOpenChange(open, { reason, event });
  });

  watch(
    visibleItems,
    (list) => {
      const snapshot = actor.getSnapshot();
      const signature = signatureOf(list);
      if (!snapshot.matches("open")) {
        send({
          type: "ITEMS_SYNC",
          highlightedKey: null,
          highlightSource: "none",
          itemsSignature: signature,
        });
        return;
      }

      const currentKey = snapshot.context.highlightedKey;
      const source = snapshot.context.highlightSource;
      const enabled = enabledKeysOf(list);
      const currentStillEnabled = currentKey !== null && enabled.includes(currentKey);
      const preferred = options.inlineComplete() ? findInlineCompletion(localQuery.value, list)?.value : undefined;
      const auto = autoHighlightFor(localQuery.value, list, preferred);

      let nextKey: string | null;
      let nextSource: AutocompleteHighlightSource;
      if (source === "user" && currentStillEnabled) {
        nextKey = currentKey;
        nextSource = "user";
      } else if (auto.source === "auto") {
        nextKey = auto.key;
        nextSource = "auto";
      } else if (currentStillEnabled) {
        nextKey = currentKey;
        nextSource = source;
      } else {
        nextKey = null;
        nextSource = "none";
      }

      send({
        type: "ITEMS_SYNC",
        highlightedKey: nextKey,
        highlightSource: nextSource,
        itemsSignature: signature,
      });
    },
    { flush: "sync" },
  );

  watch(
    () => options.modelValue(),
    (next) => {
      if (next === undefined) return;
      resetWatcher?.override();
      if (next === requestedValue) return;
      requestedValue = next;
      localValue.value = next;
      writeQuery(next, "sync");
      const inputEl = elements.input.value;
      if (inputEl !== null && inputEl.value !== next) {
        inputEl.value = next;
      }
      if (isInlineActive.value) send({ type: "EXTERNAL_VALUE" });
    },
    { flush: "sync" },
  );

  let stopFieldset: (() => void) | undefined;

  onMounted(() => {
    const inputEl = elements.input.value;
    if (inputEl === null) return;

    const initial = currentValue.value;
    if (inputEl.value !== inputEl.defaultValue && inputEl.value !== initial && editable()) {
      handleTyped(inputEl, undefined);
    } else if (inputEl.value !== initial) {
      inputEl.value = initial;
    }

    stopFieldset = watchFieldsetDisabled(inputEl, (next) => {
      fieldsetDisabled.value = next;
    });
    resetWatcher = watchFormReset(
      inputEl,
      () => inputEl.form,
      () => {
        if (isOpen.value) send({ type: "DISMISS", reason: "reset" });
        const target = options.defaultValue() ?? "";
        applyValue(target, "reset", { query: target });
      },
      () => {
        const controlled = options.modelValue();
        if (controlled !== undefined && inputEl.value !== controlled) {
          inputEl.value = controlled;
          localValue.value = controlled;
          writeQuery(controlled, "sync");
        }
      },
    );
  });

  onBeforeUnmount(() => {
    disposed = true;
    document.removeEventListener("pointerdown", dismissFromOutside, true);
    stopFieldset?.();
    resetWatcher?.stop();
  });

  function openWithTarget(
    target: "first" | "last" | "none",
    reason: AutocompleteOpenChangeReason,
    event?: Event,
  ): void {
    if (!editable()) return;
    const list = visibleItems.value;
    const keys = enabledKeysOf(list);
    const key = target === "first" ? (keys[0] ?? null) : target === "last" ? (keys.at(-1) ?? null) : null;
    lastOpenEvent = event;
    send({
      type: "OPEN",
      highlightedKey: key,
      highlightSource: key !== null ? "user" : "none",
      lastItemKey: lastEnabledKeyOf(list),
      itemsSignature: signatureOf(list),
      status: options.status(),
      reason,
    });
  }

  function handleTyped(inputEl: HTMLInputElement, event?: Event): void {
    if (!editable()) {
      inputEl.value = currentValue.value;
      return;
    }
    const text = inputEl.value;
    const candidates = filterItemsFor(text);
    const insertion = event instanceof InputEvent ? event : undefined;
    const completing =
      options.inlineComplete() &&
      !(insertion?.isComposing ?? false) &&
      (insertion?.inputType?.startsWith("insert") ?? false) &&
      insertion?.inputType !== "insertReplacementText" &&
      inputEl.selectionEnd === text.length;
    const match = completing ? findInlineCompletion(text, candidates) : undefined;
    const completed = match !== undefined ? text + match.label.slice(text.length) : text;
    const hasSuffix = match !== undefined && completed !== text;

    if (!applyValue(completed, "input-change", { event, query: text })) {
      return;
    }

    if (hasSuffix) {
      inputEl.value = completed;
      inputEl.setSelectionRange(text.length, completed.length);
    }

    if (event !== undefined || inputEl.matches(":focus")) {
      const auto = autoHighlightFor(text, candidates, match?.value);
      lastOpenEvent = event;
      send({
        type: "INPUT",
        completed: hasSuffix,
        highlightedKey: auto.key,
        highlightSource: auto.source,
        lastItemKey: lastEnabledKeyOf(candidates),
        itemsSignature: signatureOf(candidates),
        status: options.status(),
      });
    }
  }

  function handleInput(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    handleTyped(event.target, event);
  }

  function handleInputKeydown(event: KeyboardEvent): void {
    if (disabled.value) return;

    if (event.altKey && event.key === "ArrowDown" && !isOpen.value) {
      event.preventDefault();
      openWithTarget("none", "imperative", event);
      return;
    }
    if (event.altKey && event.key === "ArrowUp" && isOpen.value) {
      event.preventDefault();
      lastOpenEvent = event;
      send({ type: "ESCAPE", event });
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!editable()) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      event.preventDefault();
      if (!isOpen.value) {
        openWithTarget(step === -1 ? "last" : "first", "imperative", event);
        return;
      }
      core.move(step);
      return;
    }

    if (event.key === "ArrowRight" || event.key === "End") {
      if (isInlineActive.value && !event.shiftKey) {
        send({ type: "ACCEPT_INLINE" });
      }
      return;
    }

    if (event.key === "Escape") {
      if (isOpen.value && !isInputMethodKeydown(event)) {
        event.preventDefault();
        event.stopPropagation();
        lastOpenEvent = event;
        send({ type: "ESCAPE", event });
      }
      return;
    }

    if (event.key === "Tab") {
      if (isOpen.value) {
        lastOpenEvent = event;
        send({ type: "DISMISS", reason: "focus-out" });
      }
      return;
    }

    if (event.key === "Enter") {
      if (isInputMethodKeydown(event)) return;
      if (isOpen.value) {
        if (activeIndex.value >= 0) {
          commitItem(visibleItems.value[activeIndex.value], event);
        } else {
          lastOpenEvent = event;
          send({ type: "COMMIT_INPUT", event });
        }
      } else if (!emitSubmit(event)) {
        event.preventDefault();
      }
    }
  }

  function handleInputFocusin(event: FocusEvent): void {
    if (options.openOnFocus() && !isOpen.value && editable()) {
      openWithTarget("none", "trigger-focus", event);
    }
  }

  function handleInputFocusout(event: FocusEvent): void {
    if (!isOpen.value) return;
    const next = event.relatedTarget;
    if (next instanceof Node && ownsTarget(next)) return;
    if (next === null && !document.hasFocus()) return;
    lastOpenEvent = event;
    send({ type: "DISMISS", reason: "focus-out" });
  }

  function handleInputClick(event: MouseEvent): void {
    if (options.openOnFocus() && !isOpen.value && editable()) {
      openWithTarget("none", "trigger-press", event);
    }
  }

  function handleTriggerClick(event: MouseEvent): void {
    elements.input.value?.focus({ preventScroll: true });
    if (isOpen.value) {
      lastOpenEvent = event;
      send({ type: "DISMISS", reason: "trigger-press" });
    } else {
      openWithTarget("none", "trigger-press", event);
    }
  }

  function handleClearClick(event: MouseEvent): void {
    if (!applyClear("clear-press", event)) return;
    void nextTick(() => elements.input.value?.focus({ preventScroll: true }));
  }

  function highlightFromHover(index: number): void {
    const target = visibleItems.value[index];
    if (target === undefined || target.disabled || activeIndex.value === index) return;
    send({
      type: "HIGHLIGHT",
      key: target.value,
      source: "user",
      previewed: false,
      lastItemKey: lastEnabledKeyOf(visibleItems.value),
      itemsSignature: signatureOf(visibleItems.value),
      status: options.status(),
    });
  }

  const defaultAttr = computed(() => {
    if (initialControlled !== undefined) {
      return initialControlled !== "" ? initialControlled : undefined;
    }
    return options.defaultValue();
  });

  const hasClearableContent = computed(() => currentValue.value !== "");

  return {
    elements,
    isOpen: () => isOpen.value,
    status: options.status,
    count: () => visibleItems.value.length,
    query: () => localQuery.value,
    visibleItems: () => visibleItems.value,
    disabled: () => disabled.value,
    readonly: () => readonly.value,
    hasClearableContent: () => hasClearableContent.value,
    dismiss: (reason: AutocompleteOpenChangeReason = "imperative", event?: Event) => {
      lastOpenEvent = event;
      send({ type: "DISMISS", reason });
    },
    focus: () => elements.input.value?.focus(),
    getValue: () => currentValue.value,
    setValue: (value: string) => applyValue(value, "imperative", { query: value }),
    clear: () => {
      if (currentValue.value === "") return false;
      return applyClear("imperative");
    },
    inputBindings: () => ({
      id: elements.triggerId,
      type: "text" as const,
      role: "combobox" as const,
      name: fieldName.value,
      form: options.form(),
      autocomplete: "off",
      autocapitalize: "none",
      spellcheck: "false" as const,
      "^value": defaultAttr.value,
      "aria-autocomplete": options.inlineComplete() ? ("both" as const) : ("list" as const),
      "aria-expanded": isOpen.value ? ("true" as const) : ("false" as const),
      "aria-controls": isOpen.value ? elements.listId : undefined,
      "aria-activedescendant": core.activeDescendant(),
      required: required.value ? true : undefined,
      readonly: readonly.value ? true : undefined,
      disabled: disabled.value ? true : undefined,
      "data-state": isOpen.value ? ("open" as const) : ("closed" as const),
      "data-filled": hasClearableContent.value ? ("" as const) : undefined,
      "data-disabled": disabled.value ? ("" as const) : undefined,
      "data-readonly": readonly.value ? ("" as const) : undefined,
      "data-required": required.value ? ("" as const) : undefined,
      onInput: handleInput,
      onKeydown: handleInputKeydown,
      onFocusin: handleInputFocusin,
      onFocusout: handleInputFocusout,
      onClick: handleInputClick,
    }),
    triggerBindings: () => ({
      tabindex: -1,
      "aria-expanded": isOpen.value ? ("true" as const) : ("false" as const),
      "aria-controls": isOpen.value ? elements.listId : undefined,
      disabled: disabled.value ? true : undefined,
      "data-state": isOpen.value ? ("open" as const) : ("closed" as const),
      "data-disabled": disabled.value ? ("" as const) : undefined,
      "data-readonly": readonly.value ? ("" as const) : undefined,
      onPointerdown: keepFocusInPlace,
      onClick: handleTriggerClick,
    }),
    clearBindings: () => ({
      type: "button" as const,
      tabindex: -1,
      disabled: disabled.value ? true : undefined,
      "data-disabled": !editable() ? ("" as const) : undefined,
      onPointerdown: keepFocusInPlace,
      onClick: handleClearClick,
    }),
    panelBindings: () => ({
      id: elements.panelId,
      tabindex: -1,
      "data-state": isOpen.value ? ("open" as const) : ("closed" as const),
      "data-status": options.status(),
      onPointerdown: keepFocusInPlace,
    }),
    listBindings: () => ({
      ...core.listbox,
      "aria-busy": options.status() === "loading" ? ("true" as const) : undefined,
      "data-status": options.status(),
    }),
    itemBindings: (index: number) => {
      const item = visibleItems.value[index];
      const base = core.option(index, activeIndex.value === index);
      return {
        ...base,
        onPointermove: (event: PointerEvent) => {
          if (pointerMoved(event)) highlightFromHover(index);
        },
        onClick: (event: MouseEvent) => {
          commitItem(item, event);
        },
      };
    },
  };
}
