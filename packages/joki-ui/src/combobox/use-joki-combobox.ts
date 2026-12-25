// Composable for JokiCombobox: wires comboboxMachine, shared listbox core, anchored top-layer
// placement, remembered labels for unrendered chosen values, loadMore on end-of-list highlight
// and scroll, field/form integration, and keyboard/pointer interaction.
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
import {
  comboboxValueKey,
  type ComboboxAutoHighlight,
  type ComboboxElements,
  type ComboboxQueryChangeDetails,
  type ComboboxQueryChangeReason,
  type ComboboxStatus,
  type JokiComboboxItem,
} from "./combobox-context.js";
import { comboboxMachine, type HighlightSource, type RestorableChoice } from "./combobox-machine.js";

export interface JokiComboboxOptions<Item extends JokiComboboxItem = JokiComboboxItem> {
  readonly modelValue: () => Item["value"] | null | undefined;
  readonly query: () => string | undefined;
  readonly options: () => readonly Item[];
  readonly status: () => ComboboxStatus;
  readonly selectedLabel: () => string | undefined;
  readonly itemToValue: () => ((value: Item["value"]) => string) | undefined;
  readonly itemToLabel: () => ((value: Item["value"]) => string) | undefined;
  readonly autoHighlight: () => ComboboxAutoHighlight;
  readonly loop: () => boolean;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly placement: MaybeRefOrGetter<PlacementOptions>;
  readonly field: FieldControlBinding | null;
  readonly hiddenInput: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly onUpdateModelValue: (value: Item["value"] | null) => void;
  readonly onUpdateQuery: (query: string) => void;
  readonly onQueryChange: (query: string, details: ComboboxQueryChangeDetails) => void;
  readonly onOpenChange: (open: boolean) => void;
  readonly onLoadMore: () => void;
}

const SCROLL_LOAD_MORE_THRESHOLD_PX = 40;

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

export function useJokiCombobox<Item extends JokiComboboxItem>(options: JokiComboboxOptions<Item>) {
  const id = useId();
  const elements: ComboboxElements = {
    inputId: options.field?.id ?? `joki-combobox-input-${id}`,
    panelId: `joki-combobox-panel-${id}`,
    listId: `joki-combobox-list-${id}`,
    input: shallowRef<HTMLInputElement | null>(null),
    trigger: shallowRef<HTMLElement | null>(null),
    clear: shallowRef<HTMLElement | null>(null),
    panel: shallowRef<HTMLElement | null>(null),
  };

  const rememberedLabels = new Map<string, string>();
  const fieldsetDisabled = shallowRef(false);
  const pointerMoved = createPointerMoveGuard();
  const initialValue = options.modelValue() ?? null;

  const keyOf = (value: Item["value"]) => comboboxValueKey(value, options.itemToValue());

  function hasValue(value: Item["value"] | null | undefined): value is Item["value"] {
    return value !== null && value !== undefined;
  }

  function rememberCurrentOptions(): void {
    const current = options.modelValue();
    const currentKey = hasValue(current) ? keyOf(current) : null;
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
    const remembered = rememberedLabels.get(key);
    if (remembered !== undefined) return remembered;
    const fromCallback = options.itemToLabel()?.(value);
    if (fromCallback !== undefined) return fromCallback;
    const explicit = options.selectedLabel();
    if (explicit !== undefined) return explicit;
    return typeof value === "string" ? value : key;
  }

  rememberCurrentOptions();

  const localQuery = shallowRef(options.query() ?? resolveLabel(options.modelValue()));
  const currentQuery = computed(() => options.query() ?? localQuery.value);
  const disabled = computed(
    () => options.disabled() || (options.field?.disabled() ?? false) || fieldsetDisabled.value,
  );
  const readonly = computed(() => options.readonly());
  const required = computed(() => options.required() || (options.field?.required() ?? false));
  const fieldName = computed(() => options.name() ?? options.field?.name());
  const editable = () => !disabled.value && !readonly.value;
  const serializedValue = computed(() => {
    const current = options.modelValue();
    return hasValue(current) ? keyOf(current) : "";
  });

  function writeQuery(next: string, reason: ComboboxQueryChangeReason, moveCaret = false): void {
    const changed = next !== currentQuery.value;
    localQuery.value = next;
    const inputEl = elements.input.value;
    if (inputEl !== null && inputEl.value !== next) {
      inputEl.value = next;
      if (moveCaret) placeCaretAtEnd(inputEl);
    } else if (moveCaret && inputEl !== null) {
      placeCaretAtEnd(inputEl);
    }
    if (changed) {
      options.onUpdateQuery(next);
      options.onQueryChange(next, { reason });
    }
  }

  function isChosenItem(item: Item | undefined): boolean {
    const current = options.modelValue();
    if (item === undefined || !hasValue(current)) return false;
    return keyOf(item.value) === keyOf(current);
  }

  function enabledOptions(): { readonly item: Item; readonly key: string; readonly index: number }[] {
    const enabled: { readonly item: Item; readonly key: string; readonly index: number }[] = [];
    const list = options.options();
    for (let index = 0; index < list.length; index++) {
      const item = list[index];
      if (item !== undefined && !item.disabled) {
        enabled.push({ item, key: keyOf(item.value), index });
      }
    }
    return enabled;
  }

  function lastEnabledKey(): string | null {
    const enabled = enabledOptions();
    return enabled.at(-1)?.key ?? null;
  }

  function optionsSignature(): string | null {
    const list = options.options();
    if (list.length === 0) return null;
    const last = list.at(-1)!;
    return `${list.length}:${keyOf(last.value)}`;
  }

  function autoHighlightTarget(isTyping: boolean, queryText: string): {
    readonly key: string | null;
    readonly source: HighlightSource;
  } {
    const mode = options.autoHighlight();
    const enabled = enabledOptions();
    if (isTyping && queryText.length > 0) {
      if (mode !== false) {
        return { key: enabled[0]?.key ?? null, source: "auto" };
      }
      return { key: null, source: "none" };
    }
    if (mode === "selected" || mode === "always") {
      const selected = enabled.find((entry) => isChosenItem(entry.item));
      if (selected !== undefined) return { key: selected.key, source: "auto" };
      if (mode === "always") return { key: enabled[0]?.key ?? null, source: "auto" };
    }
    return { key: null, source: "none" };
  }

  function commitValue(next: Item["value"] | null): void {
    options.onUpdateModelValue(next);
    dispatchNativeChange(() => options.hiddenInput.value);
    options.field?.checkValidity();
  }

  let committing = false;
  let disposed = false;
  let suppressProgrammaticScroll = false;

  const actor = useActorRef(comboboxMachine, {
    input: {
      commit: (key) => {
        const picked = options.options().find((item) => !item.disabled && keyOf(item.value) === key);
        if (picked === undefined) return;
        rememberedLabels.set(key, picked.label);
        committing = true;
        try {
          commitValue(picked.value);
          writeQuery(picked.label, "item-press", true);
        } finally {
          committing = false;
        }
      },
      revertQuery: (reason) => {
        writeQuery(resolveLabel(options.modelValue()), reason, true);
      },
      restoreCleared: (choice: RestorableChoice) => {
        const restoredValue = choice.value as Item["value"];
        rememberedLabels.set(keyOf(restoredValue), choice.label);
        committing = true;
        try {
          commitValue(restoredValue);
          writeQuery(choice.label, "escape-key", true);
        } finally {
          committing = false;
        }
      },
      clear: () => {
        committing = true;
        try {
          commitValue(null);
          writeQuery("", "clear-press", true);
        } finally {
          committing = false;
        }
      },
      loadMore: () => {
        options.onLoadMore();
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

  watch([activeIndex, isOpen], ([index, open]) => {
    if (!open || index < 0) return;
    suppressProgrammaticScroll = true;
    void nextTick(() => {
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => {
          suppressProgrammaticScroll = false;
        });
      } else {
        suppressProgrammaticScroll = false;
      }
    });
  });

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
    () => isOpen.value,
    () => toValue(options.placement),
    `--joki-combobox-${id.replace(/[^\w-]/g, "-")}-anchor`,
  );

  function ownsTarget(target: Node): boolean {
    return Boolean(
      elements.input.value?.contains(target) ||
        elements.trigger.value?.contains(target) ||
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
    options.onOpenChange(open);
  });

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
        if (!isEditing.value && options.query() === undefined && hasValue(options.modelValue())) {
          const nextLabel = resolveLabel(options.modelValue());
          if (nextLabel !== currentQuery.value) writeQuery(nextLabel, "sync");
        }
        return;
      }

      const currentKey = snapshot.context.highlightedKey;
      const source = snapshot.context.highlightSource;
      const enabled = enabledOptions();
      const currentStillEnabled = currentKey !== null && enabled.some((entry) => entry.key === currentKey);
      const auto = autoHighlightTarget(isEditing.value, currentQuery.value);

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
    () => options.modelValue(),
    (next) => {
      rememberCurrentOptions();
      if (committing || isEditing.value || options.query() !== undefined) return;
      const label = resolveLabel(next);
      if (label !== currentQuery.value) {
        writeQuery(label, "sync");
      }
    },
  );

  watch(
    () => options.selectedLabel(),
    () => {
      if (committing || isEditing.value || options.query() !== undefined) return;
      if (!hasValue(options.modelValue())) return;
      const label = resolveLabel(options.modelValue());
      if (label !== currentQuery.value) {
        writeQuery(label, "sync");
      }
    },
  );

  watch(
    () => options.query(),
    (next) => {
      if (next === undefined) return;
      localQuery.value = next;
      const inputEl = elements.input.value;
      if (inputEl !== null && inputEl.value !== next) {
        inputEl.value = next;
      }
    },
  );

  let stopFieldset: (() => void) | undefined;
  let resetWatcher: FormResetWatcher | undefined;

  onMounted(() => {
    const inputEl = elements.input.value;
    if (inputEl === null) return;
    if (inputEl.value !== currentQuery.value) {
      if (inputEl.value !== inputEl.defaultValue && editable()) {
        handleTyped(inputEl.value);
      } else {
        inputEl.value = currentQuery.value;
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
        committing = true;
        try {
          commitValue(initialValue);
          writeQuery(resolveLabel(initialValue), "reset");
        } finally {
          committing = false;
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

  function openWithTarget(target: "auto" | "first" | "last" | "none"): void {
    if (!editable()) return;
    const enabled = enabledOptions();
    let initialHighlight: { readonly key: string | null; readonly source: HighlightSource };
    if (target === "first") {
      initialHighlight = { key: enabled[0]?.key ?? null, source: enabled[0] ? "user" : "none" };
    } else if (target === "last") {
      const last = enabled.at(-1);
      initialHighlight = { key: last?.key ?? null, source: last ? "user" : "none" };
    } else if (target === "none") {
      initialHighlight = { key: null, source: "none" };
    } else {
      initialHighlight = autoHighlightTarget(false, currentQuery.value);
    }
    send({
      type: "OPEN",
      highlightedKey: initialHighlight.key,
      highlightSource: initialHighlight.source,
      lastOptionKey: lastEnabledKey(),
      optionsSignature: optionsSignature(),
      status: options.status(),
    });
  }

  function handleTyped(text: string): void {
    if (!editable()) return;
    let clearedChoice: RestorableChoice | null = null;
    const current = options.modelValue();
    if (text === "" && hasValue(current)) {
      clearedChoice = { value: current, label: resolveLabel(current) };
      committing = true;
      try {
        commitValue(null);
      } finally {
        committing = false;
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
    if (!editable()) {
      event.target.value = currentQuery.value;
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
    if (!isOpen.value && editable()) {
      openWithTarget("auto");
    }
  }

  function handleTriggerClick(): void {
    elements.input.value?.focus({ preventScroll: true });
    if (isOpen.value) {
      send({ type: "DISMISS" });
    } else {
      openWithTarget("auto");
    }
  }

  function handleTriggerKeydown(event: KeyboardEvent): void {
    if (isOpen.value || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    event.preventDefault();
    elements.input.value?.focus({ preventScroll: true });
    openWithTarget(event.key === "ArrowUp" ? "last" : "first");
  }

  function handleClearClick(): void {
    if (!editable()) return;
    send({ type: "CLEAR" });
    void nextTick(() => elements.input.value?.focus({ preventScroll: true }));
  }

  function bindScrollLoadMore(panel: HTMLElement | null): () => void {
    if (panel === null) return () => {};
    let lastScrollTop = 0;
    const onScroll = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const top = target.scrollTop;
      const scrollingDown = top > lastScrollTop;
      lastScrollTop = top;
      if (suppressProgrammaticScroll || !scrollingDown || target.scrollHeight <= target.clientHeight) {
        return;
      }
      if (top + target.clientHeight >= target.scrollHeight - SCROLL_LOAD_MORE_THRESHOLD_PX) {
        send({
          type: "SCROLL_NEAR_END",
          optionsSignature: optionsSignature(),
          status: options.status(),
        });
      }
    };
    panel.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => panel.removeEventListener("scroll", onScroll, { capture: true });
  }

  const hasClearableContent = computed(() => hasValue(options.modelValue()) || currentQuery.value !== "");

  const hasFormInput = computed(() => fieldName.value !== undefined || required.value);

  const hiddenInputAttrs = computed(() => {
    if (required.value) {
      return {
        type: "text" as const,
        name: fieldName.value,
        form: options.form(),
        value: serializedValue.value,
        required: true,
        disabled: disabled.value ? true : undefined,
        tabindex: -1,
        "aria-hidden": "true" as const,
        style: HIDDEN_INPUT_STYLE,
        onFocus: () => {
          elements.input.value?.focus();
        },
      };
    }
    return {
      type: "hidden" as const,
      name: fieldName.value,
      form: options.form(),
      value: serializedValue.value,
      disabled: disabled.value ? true : undefined,
    };
  });

  return {
    elements,
    isOpen: () => isOpen.value,
    status: options.status,
    count: () => options.options().length,
    query: () => currentQuery.value,
    selectedLabel: () => resolveLabel(options.modelValue()),
    disabled: () => disabled.value,
    readonly: () => readonly.value,
    required: () => required.value,
    hasClearableContent: () => hasClearableContent.value,
    hasFormInput: () => hasFormInput.value,
    hiddenInputAttrs: () => hiddenInputAttrs.value,
    dismiss: () => send({ type: "DISMISS" }),
    focus: () => elements.input.value?.focus(),
    bindScrollLoadMore,
    inputBindings: () => ({
      id: elements.inputId,
      type: "text" as const,
      role: "combobox" as const,
      autocomplete: "off",
      autocapitalize: "none",
      spellcheck: "false" as const,
      ...(typeof document === "undefined" ? { value: currentQuery.value } : {}),
      "aria-autocomplete": "list" as const,
      "aria-expanded": isOpen.value ? ("true" as const) : ("false" as const),
      "aria-controls": isOpen.value ? elements.listId : undefined,
      "aria-activedescendant": core.activeDescendant(),
      "aria-required": required.value ? ("true" as const) : undefined,
      disabled: disabled.value ? true : undefined,
      readonly: readonly.value ? true : undefined,
      "data-state": isOpen.value ? ("open" as const) : ("closed" as const),
      "data-disabled": disabled.value ? ("" as const) : undefined,
      "data-readonly": readonly.value ? ("" as const) : undefined,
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
      disabled: disabled.value ? true : undefined,
      "data-state": isOpen.value ? ("open" as const) : ("closed" as const),
      "data-disabled": disabled.value ? ("" as const) : undefined,
      "data-readonly": readonly.value ? ("" as const) : undefined,
      onPointerdown: keepFocusInPlace,
      onClick: handleTriggerClick,
      onKeydown: handleTriggerKeydown,
    }),
    clearBindings: () => ({
      type: "button" as const,
      tabindex: -1,
      disabled: !editable() ? true : undefined,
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
    optionBindings: (index: number) => {
      const item = options.options()[index];
      const base = core.option(index, isChosenItem(item));
      return {
        ...base,
        onPointermove: (event: PointerEvent) => {
          if (pointerMoved(event)) base.onPointermove();
        },
        onClick: () => {
          if (item === undefined || item.disabled || !editable()) return;
          send({ type: "COMMIT", key: keyOf(item.value) });
        },
      };
    },
  };
}
