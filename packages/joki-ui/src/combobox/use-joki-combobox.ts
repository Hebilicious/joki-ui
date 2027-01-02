// Composable for JokiCombobox: wires comboboxMachine, shared listbox core, anchored top-layer
// placement, remembered labels for unrendered chosen values, loadMore on end-of-list highlight,
// field/form integration, and keyboard/pointer interaction.
//
// Designed from Vercel's ui-sdk Combobox (https://github.com/vercel-labs/ui,
// packages/core/src/components/combobox/, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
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
  type ShallowRef,
} from "vue";
import type { FieldControlBinding } from "../field/field-context.js";
import { partElements } from "../shared/context.js";
import {
  createCancelableDetails,
  createReconciler,
  useControllable,
  type CancelableChangeDetails,
} from "../shared/controllable.js";
import {
  HIDDEN_INPUT_STYLE,
  dispatchNativeChange,
  watchFieldsetDisabled,
  watchFormReset,
  type FormResetWatcher,
} from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { useListboxCore } from "../shared/listbox-core.js";
import type { PlacementOptions } from "../shared/placement.js";
import { rovingStep } from "../shared/roving-focus.js";
import { useAnchoredPlacement } from "../shared/use-anchored-placement.js";
import type {
  ComboboxElements,
  ComboboxQueryChangeDetails,
  ComboboxQueryChangeReason,
  ComboboxStatus,
  ComboboxItemData,
  ComboboxValue,
} from "./combobox-context.js";
import { comboboxMachine, type HighlightSource, type RestorableChoice } from "./combobox-machine.js";

export interface JokiComboboxOptions<Item extends ComboboxItemData = ComboboxItemData> {
  readonly modelValue: () => Item["value"] | null | undefined;
  readonly defaultValue?: () => Item["value"] | null | undefined;
  readonly options: () => readonly Item[];
  readonly status: () => ComboboxStatus;
  readonly itemToLabel: () => ((value: Item["value"]) => string) | undefined;
  readonly autoHighlight: () => boolean;
  readonly loop: () => boolean;
  readonly disabled: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly placement: MaybeRefOrGetter<PlacementOptions>;
  readonly field: FieldControlBinding | null;
  readonly hiddenInput: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly validationInput: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly onValueChange?: ((value: Item["value"] | null, details: CancelableChangeDetails) => void) | undefined;
  readonly onUpdateModelValue: (value: Item["value"] | null) => void;
  readonly onQueryChange: (query: string, details: ComboboxQueryChangeDetails) => void;
  readonly onOpenChange: (open: boolean, details: CancelableChangeDetails) => void;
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

export function useJokiCombobox<Item extends ComboboxItemData>(options: JokiComboboxOptions<Item>) {
  const id = useId();
  const inputRef = shallowRef<HTMLInputElement | null>(null);
  const elements: ComboboxElements = Object.assign(
    partElements(options.field?.id ?? `joki-combobox-input-${id}`, `joki-combobox-panel-${id}`),
    {
      listId: `joki-combobox-list-${id}`,
      trigger: () => inputRef.value,
      input: inputRef,
      triggerEl: shallowRef<HTMLElement | null>(null),
      clear: shallowRef<HTMLElement | null>(null),
    },
  );

  const rememberedLabels = new Map<string, string>();
  const fieldsetDisabled = shallowRef(false);
  const pointerMoved = createPointerMoveGuard();
  const keyOf = (value: ComboboxValue): string =>
    typeof value === "number" ? `n:${Object.is(value, -0) ? "-0" : String(value)}` : `s:${value}`;

  function hasValue(value: Item["value"] | null | undefined): value is Item["value"] {
    return value !== null && value !== undefined;
  }

  function sameValue(
    a: Item["value"] | null | undefined,
    b: Item["value"] | null | undefined,
  ): boolean {
    const aHas = hasValue(a);
    const bHas = hasValue(b);
    if (!aHas && !bHas) return true;
    if (!aHas || !bHas) return false;
    return Object.is(a, b);
  }

  const selected = useControllable<Item["value"] | null>({
    value: () => options.modelValue(),
    defaultValue: () => options.defaultValue?.() ?? null,
    onUpdate: (next) => options.onUpdateModelValue(next),
    equals: sameValue,
  });

  const initialControlledValue = options.modelValue() !== undefined ? selected.value.value : null;

  function rememberCurrentOptions(): void {
    const current = selected.value.value;
    const currentKey = hasValue(current) ? keyOf(current) : null;
    if (currentKey === null && rememberedLabels.size === 0) return;
    for (const item of options.options()) {
      const key = keyOf(item.value);
      if (key === currentKey || rememberedLabels.has(key)) {
        rememberedLabels.set(key, item.label);
      }
    }
  }

  function resolveLabel(value: Item["value"] | null | undefined): string {
    if (!hasValue(value)) return "";
    const key = keyOf(value);
    const rendered = options.options().find((item) => keyOf(item.value) === key);
    if (rendered !== undefined) {
      rememberedLabels.set(key, rendered.label);
      return rendered.label;
    }
    return rememberedLabels.get(key) ?? options.itemToLabel()?.(value) ?? String(value);
  }

  rememberCurrentOptions();

  const localQuery = shallowRef(resolveLabel(selected.value.value));
  const disabled = computed(
    () => options.disabled() || (options.field?.disabled() ?? false) || fieldsetDisabled.value,
  );
  const required = computed(() => options.required());
  const fieldName = computed(() => options.name() ?? options.field?.name());
  const serializedValue = computed(() => {
    const current = selected.value.value;
    return hasValue(current) ? String(current) : "";
  });

  function writeQuery(next: string, reason: ComboboxQueryChangeReason, moveCaret = false): void {
    const changed = next !== localQuery.value;
    localQuery.value = next;
    const inputEl = elements.input.value;
    if (inputEl !== null) {
      if (inputEl.value !== next) inputEl.value = next;
      if (moveCaret) placeCaretAtEnd(inputEl);
    }
    if (changed) {
      options.onQueryChange(next, { reason });
    }
  }

  function isChosenItem(item: Item | undefined): boolean {
    const current = selected.value.value;
    if (item === undefined || !hasValue(current)) return false;
    return keyOf(item.value) === keyOf(current);
  }

  function enabledKeys(): string[] {
    const list = options.options();
    return core.enabledIndexes().map((index) => keyOf(list[index]!.value));
  }

  function lastEnabledKey(): string | null {
    return enabledKeys().at(-1) ?? null;
  }

  function optionsSignature(): string | null {
    const list = options.options();
    const last = list.at(-1);
    return last === undefined ? null : `${list.length}:${keyOf(last.value)}`;
  }

  function autoHighlightTarget(isTyping: boolean, queryText: string): {
    readonly key: string | null;
    readonly source: HighlightSource;
  } {
    if (isTyping && queryText.length > 0 && options.autoHighlight()) {
      return { key: enabledKeys()[0] ?? null, source: "auto" };
    }
    return { key: null, source: "none" };
  }

  interface PendingCommit {
    readonly value: Item["value"] | null;
    readonly label: string;
    readonly reason: ComboboxQueryChangeReason;
    readonly moveCaret: boolean;
  }

  const reconciler = createReconciler();
  let pendingCommit: PendingCommit | null = null;
  let committing = false;
  let disposed = false;

  function withCommit(fn: () => void): void {
    committing = true;
    try {
      fn();
    } finally {
      committing = false;
    }
  }

  function syncValidationInput(): void {
    const proxy = options.validationInput.value;
    if (proxy !== null) {
      proxy.checked = hasValue(selected.value.value);
    }
  }

  function applyCommittedSideEffects(
    next: Item["value"] | null,
    label: string,
    reason: ComboboxQueryChangeReason,
    moveCaret: boolean,
  ): void {
    syncValidationInput();
    dispatchNativeChange(
      () => options.hiddenInput.value ?? options.validationInput.value,
      () => sameValue(selected.value.value, next),
    );
    options.field?.checkValidity();
    writeQuery(label, reason, moveCaret);
  }

  function settlePendingCommit(revertOnDecline: boolean): boolean {
    if (pendingCommit === null) return false;
    const pending = pendingCommit;
    if (sameValue(selected.value.value, pending.value)) {
      pendingCommit = null;
      reconciler.cancel();
      applyCommittedSideEffects(pending.value, pending.label, pending.reason, pending.moveCaret);
      return true;
    }
    if (revertOnDecline) {
      pendingCommit = null;
      syncValidationInput();
      if (!isEditing.value) {
        writeQuery(resolveLabel(selected.value.value), "sync", pending.moveCaret);
      }
      return true;
    }
    return false;
  }

  function canChangeValue(next: Item["value"] | null): boolean {
    if (sameValue(next, selected.value.value) || options.onValueChange === undefined) return true;
    const details = createCancelableDetails();
    options.onValueChange(next, details);
    return !details.canceled;
  }

  function proposeValue(
    next: Item["value"] | null,
    label: string,
    reason: ComboboxQueryChangeReason,
    moveCaret: boolean,
  ): void {
    if (!canChangeValue(next)) {
      syncValidationInput();
      if (!isEditing.value) {
        writeQuery(resolveLabel(selected.value.value), "sync", moveCaret);
      }
      return;
    }
    if (!selected.isControlled()) {
      resetWatcher?.invalidate();
      withCommit(() => {
        selected.set(next);
        applyCommittedSideEffects(next, label, reason, moveCaret);
      });
      return;
    }
    if (sameValue(next, selected.value.value)) {
      writeQuery(resolveLabel(selected.value.value), reason, moveCaret);
      return;
    }
    resetWatcher?.invalidate();
    pendingCommit = { value: next, label, reason, moveCaret };
    withCommit(() => {
      options.onUpdateModelValue(next);
    });
    if (settlePendingCommit(false)) return;
    reconciler.schedule(() => {
      settlePendingCommit(true);
    });
  }

  const actor = useActorRef(comboboxMachine, {
    input: {
      commit: (key) => {
        const picked = options.options().find((item) => !item.disabled && keyOf(item.value) === key);
        if (picked === undefined) return;
        rememberedLabels.set(key, picked.label);
        proposeValue(picked.value, picked.label, "item-press", true);
      },
      revertQuery: (reason) => {
        writeQuery(resolveLabel(selected.value.value), reason, true);
      },
      restoreCleared: (choice: RestorableChoice) => {
        const restoredValue = choice.value as Item["value"];
        rememberedLabels.set(keyOf(restoredValue), choice.label);
        proposeValue(restoredValue, choice.label, "escape-key", true);
      },
      clear: () => {
        proposeValue(null, "", "clear-press", true);
      },
      loadMore: () => {
        options.onLoadMore();
      },
      canOpenChange: (next) => {
        const details = createCancelableDetails();
        options.onOpenChange(next, details);
        return !details.canceled;
      },
    },
  });

  const isOpen = useSelector(actor, (snapshot) => snapshot.matches("open"));
  const highlightedKey = useSelector(actor, (snapshot) => snapshot.context.highlightedKey);
  const isEditing = useSelector(
    actor,
    (snapshot) => snapshot.matches({ open: "typing" }) || snapshot.matches({ open: "cleared" }),
  );

  const activeIndex = computed(() => {
    const key = highlightedKey.value;
    if (key === null) return -1;
    return options.options().findIndex((item) => !item.disabled && keyOf(item.value) === key);
  });

  function send(event: Parameters<typeof actor.send>[0]): void {
    if (disposed) return;
    actor.send(event);
  }

  const core = useListboxCore({
    id: elements.listId,
    options: options.options,
    active: () => activeIndex.value,
    onMove: (index) => {
      const target = options.options()[index];
      if (target === undefined || target.disabled) return;
      send({
        type: "HIGHLIGHT",
        key: keyOf(target.value),
        source: "user",
        lastOptionKey: lastEnabledKey(),
        optionsSignature: optionsSignature(),
        status: options.status(),
      });
    },
    onCommit: () => {
      send({ type: "COMMIT" });
    },
    shown: () => isOpen.value,
    loop: options.loop,
  });

  useAnchoredPlacement(
    () => elements.input.value,
    elements.panel,
    () => isOpen.value || elements.present.value,
    () => toValue(options.placement),
    `--joki-combobox-${id.replace(/[^\w-]/g, "-")}-anchor`,
  );

  function ownsTarget(target: Node): boolean {
    return Boolean(
      elements.input.value?.contains(target) ||
        elements.triggerEl.value?.contains(target) ||
        elements.clear.value?.contains(target) ||
        elements.panel.value?.contains(target),
    );
  }

  function dismissFromOutside(event: PointerEvent): void {
    const target = event.target;
    if (!(target instanceof Node) || ownsTarget(target)) return;
    send({ type: "DISMISS" });
  }

  watch(isOpen, (open) => {
    if (open) {
      document.addEventListener("pointerdown", dismissFromOutside, true);
    } else {
      document.removeEventListener("pointerdown", dismissFromOutside, true);
    }
  });

  function syncLabelFromValue(value: Item["value"] | null | undefined): void {
    if (committing || isEditing.value) return;
    const label = resolveLabel(value);
    if (label !== localQuery.value) {
      writeQuery(label, "sync");
    }
  }

  watch(
    options.options,
    () => {
      rememberCurrentOptions();
      const snapshot = actor.getSnapshot();
      const signature = optionsSignature();
      if (!snapshot.matches("open")) {
        send({
          type: "OPTIONS_SYNC",
          highlightedKey: null,
          highlightSource: "none",
          optionsSignature: signature,
        });
        if (hasValue(selected.value.value)) syncLabelFromValue(selected.value.value);
        return;
      }

      const currentKey = snapshot.context.highlightedKey;
      const source = snapshot.context.highlightSource;
      const currentStillEnabled = currentKey !== null && enabledKeys().includes(currentKey);
      const auto = autoHighlightTarget(isEditing.value, localQuery.value);

      let nextKey: string | null;
      let nextSource: HighlightSource;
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
        type: "OPTIONS_SYNC",
        highlightedKey: nextKey,
        highlightSource: nextSource,
        optionsSignature: signature,
      });
    },
    { flush: "sync" },
  );

  watch(
    () => selected.value.value,
    (next) => {
      resetWatcher?.invalidate();
      rememberCurrentOptions();
      syncValidationInput();
      if (settlePendingCommit(false)) return;
      if (pendingCommit !== null) {
        pendingCommit = null;
        reconciler.cancel();
      }
      syncLabelFromValue(next);
    },
    { flush: "sync" },
  );

  watch(options.validationInput, syncValidationInput, { flush: "sync" });
  watch(
    options.required,
    () => {
      options.field?.checkValidity();
    },
    { flush: "post" },
  );

  let stopFieldset: (() => void) | undefined;
  let resetWatcher: FormResetWatcher | undefined;

  onMounted(() => {
    const inputEl = elements.input.value;
    if (inputEl === null) return;
    if (inputEl.value !== localQuery.value) {
      if (inputEl.value !== inputEl.defaultValue && !disabled.value) {
        handleTyped(inputEl.value);
      } else {
        inputEl.value = localQuery.value;
      }
    }
    stopFieldset = watchFieldsetDisabled(inputEl, (next) => {
      fieldsetDisabled.value = next;
    });
    resetWatcher = watchFormReset(
      inputEl,
      () => inputEl.form,
      () => {
        if (isOpen.value) send({ type: "DISMISS" });
        const explicitDefault = options.defaultValue?.();
        const target =
          explicitDefault !== undefined
            ? explicitDefault
            : options.modelValue() === undefined
              ? null
              : initialControlledValue;
        proposeValue(target, resolveLabel(target), "reset", false);
        syncValidationInput();
      },
    );
    syncValidationInput();
  });

  onBeforeUnmount(() => {
    disposed = true;
    reconciler.cancel();
    document.removeEventListener("pointerdown", dismissFromOutside, true);
    stopFieldset?.();
    resetWatcher?.stop();
  });

  function openWithTarget(target: "first" | "last" | "none"): void {
    if (disabled.value) return;
    const keys = enabledKeys();
    const key = target === "first" ? (keys[0] ?? null) : target === "last" ? (keys.at(-1) ?? null) : null;
    send({
      type: "OPEN",
      highlightedKey: key,
      highlightSource: key !== null ? "user" : "none",
      lastOptionKey: lastEnabledKey(),
      optionsSignature: optionsSignature(),
      status: options.status(),
    });
  }

  function handleTyped(text: string): void {
    if (disabled.value) return;
    pendingCommit = null;
    reconciler.cancel();
    let clearedChoice: RestorableChoice | null = null;
    const current = selected.value.value;
    if (text === "" && hasValue(current)) {
      if (canChangeValue(null)) {
        clearedChoice = { value: current, label: resolveLabel(current) };
        withCommit(() => {
          selected.set(null);
          syncValidationInput();
          dispatchNativeChange(
            () => options.hiddenInput.value ?? options.validationInput.value,
            () => !hasValue(selected.value.value),
          );
          options.field?.checkValidity();
        });
      }
    }
    writeQuery(text, "input-change");
    const auto = autoHighlightTarget(true, text);
    send({
      type: "INPUT",
      clearedChoice,
      highlightedKey: auto.key,
      highlightSource: auto.source,
      lastOptionKey: lastEnabledKey(),
      optionsSignature: optionsSignature(),
      status: options.status(),
    });
  }

  function handleInput(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    if (disabled.value) {
      event.target.value = localQuery.value;
      return;
    }
    handleTyped(event.target.value);
  }

  function handleInputKeydown(event: KeyboardEvent): void {
    if (disabled.value) return;

    if (event.altKey && event.key === "ArrowDown" && !isOpen.value) {
      event.preventDefault();
      openWithTarget("none");
      return;
    }
    if (event.altKey && event.key === "ArrowUp" && isOpen.value) {
      event.preventDefault();
      send({ type: "ESCAPE" });
      return;
    }

    if (event.key === "Escape") {
      if (isOpen.value && !isInputMethodKeydown(event)) {
        event.preventDefault();
        event.stopPropagation();
        send({ type: "ESCAPE" });
      }
      return;
    }

    if (event.key === "Tab") {
      if (isOpen.value) send({ type: "DISMISS" });
      return;
    }

    if (event.key === "Enter") {
      if (isOpen.value && !isInputMethodKeydown(event)) {
        event.preventDefault();
        if (activeIndex.value >= 0) send({ type: "COMMIT" });
      }
      return;
    }

    const step = rovingStep(event.key, "vertical", false);
    if (step !== undefined) {
      if (!isOpen.value) {
        if (event.key === "Home" || event.key === "End") return;
        event.preventDefault();
        openWithTarget(step === -1 ? "last" : "first");
        return;
      }
      event.preventDefault();
      core.move(step);
    }
  }

  function handleInputFocusout(event: FocusEvent): void {
    if (!isOpen.value) return;
    const next = event.relatedTarget;
    if (next instanceof Node && ownsTarget(next)) return;
    if (next === null && !document.hasFocus()) return;
    send({ type: "DISMISS" });
  }

  function handleInputClick(): void {
    if (!isOpen.value && !disabled.value) {
      openWithTarget("none");
    }
  }

  function handleTriggerClick(): void {
    elements.input.value?.focus({ preventScroll: true });
    if (isOpen.value) {
      send({ type: "DISMISS" });
    } else {
      openWithTarget("none");
    }
  }

  function handleClearClick(): void {
    if (disabled.value) return;
    send({ type: "CLEAR" });
    void nextTick(() => elements.input.value?.focus({ preventScroll: true }));
  }

  const hasClearableContent = computed(() => hasValue(selected.value.value) || localQuery.value !== "");
  const hasSubmissionInput = computed(() => fieldName.value !== undefined);
  const hasValidationInput = computed(() => required.value);

  const hiddenInputAttrs = computed(() => ({
    type: "hidden" as const,
    name: fieldName.value,
    value: serializedValue.value,
    disabled: disabled.value ? true : undefined,
  }));

  const validationInputAttrs = computed(() => ({
    type: "checkbox" as const,
    checked: hasValue(selected.value.value),
    required: true,
    disabled: disabled.value ? true : undefined,
    tabindex: -1,
    "aria-hidden": "true" as const,
    style: HIDDEN_INPUT_STYLE,
    onFocus: () => {
      elements.input.value?.focus();
    },
  }));

  return {
    elements,
    isOpen: () => isOpen.value,
    status: options.status,
    count: () => options.options().length,
    query: () => localQuery.value,
    disabled: () => disabled.value,
    hasClearableContent: () => hasClearableContent.value,
    hasSubmissionInput: () => hasSubmissionInput.value,
    hasValidationInput: () => hasValidationInput.value,
    hiddenInputAttrs: () => hiddenInputAttrs.value,
    validationInputAttrs: () => validationInputAttrs.value,
    dismiss: () => send({ type: "DISMISS" }),
    focus: () => elements.input.value?.focus(),
    inputBindings: () => ({
      id: elements.triggerId,
      type: "text" as const,
      role: "combobox" as const,
      autocomplete: "off",
      autocapitalize: "none",
      spellcheck: "false" as const,
      ...(typeof document === "undefined" ? { value: localQuery.value } : {}),
      "aria-autocomplete": "list" as const,
      "aria-expanded": isOpen.value ? ("true" as const) : ("false" as const),
      "aria-controls": isOpen.value ? elements.listId : undefined,
      "aria-activedescendant": core.activeDescendant(),
      "aria-required": required.value ? ("true" as const) : undefined,
      disabled: disabled.value ? true : undefined,
      "data-state": isOpen.value ? ("open" as const) : ("closed" as const),
      "data-disabled": disabled.value ? ("" as const) : undefined,
      "data-required": required.value ? ("" as const) : undefined,
      onInput: handleInput,
      onKeydown: handleInputKeydown,
      onFocusout: handleInputFocusout,
      onClick: handleInputClick,
    }),
    triggerBindings: () => ({
      tabindex: -1,
      "aria-expanded": isOpen.value ? ("true" as const) : ("false" as const),
      "aria-controls": isOpen.value ? elements.listId : undefined,
      "data-state": isOpen.value ? ("open" as const) : ("closed" as const),
      "data-disabled": disabled.value ? ("" as const) : undefined,
      onPointerdown: keepFocusInPlace,
      onClick: handleTriggerClick,
    }),
    clearBindings: () => ({
      tabindex: -1,
      "data-disabled": disabled.value ? ("" as const) : undefined,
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
    optionBindings: (index: number) => {
      const item = options.options()[index];
      const base = core.option(index, isChosenItem(item));
      return {
        ...base,
        onPointermove: (event: PointerEvent) => {
          if (pointerMoved(event)) base.onPointermove();
        },
        onClick: () => {
          if (item === undefined || item.disabled || disabled.value) return;
          send({ type: "COMMIT", key: keyOf(item.value) });
        },
      };
    },
  };
}
