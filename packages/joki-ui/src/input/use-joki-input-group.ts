// Input group behavior composable for JokiInputGroup and JokiInputClear:
// tracks the inner control's filled/disabled/readonly state, forwards non-interactive clicks to focus,
// clears on Escape when a clear button is present, and restores focus on clear.
//
// Designed from Vercel's ui-sdk inputGroup (https://github.com/vercel-labs/ui,
// packages/core/src/components/input/input.ts and packages/core/src/foundation/forms/text-field.ts,
// commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under
// the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code
// is its own, written for Vue Vapor.
import { computed, onBeforeUnmount, onMounted, shallowRef, type ComputedRef, type ShallowRef } from "vue";
import { watchControlValue } from "../field/field-dom.js";
import { watchFieldsetDisabled, watchFormReset } from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import {
  textFieldClearTargets,
  writeTextValue,
  type InputGroupContext,
  type InputGroupDataAttrs,
  type TextControl,
} from "./input-context.js";

const CONTROL_SELECTOR = 'input:not([type="hidden"]), textarea';
const INTERACTIVE_SELECTOR = "button, a[href], input, textarea, select, label, [tabindex], [contenteditable]";

export interface JokiInputGroupOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
}

export interface JokiInputGroupApi {
  readonly context: InputGroupContext;
  readonly root: ComputedRef<Record<string, unknown>>;
  readonly filled: ComputedRef<boolean>;
  readonly disabled: ComputedRef<boolean>;
  readonly readonly: ComputedRef<boolean>;
  readonly focus: () => void;
  readonly clear: (event?: Event) => void;
}

export function useJokiInputGroup(options: JokiInputGroupOptions): JokiInputGroupApi {
  const filled = shallowRef(false);
  const disabled = shallowRef(false);
  const readonly = shallowRef(false);
  const clearCount = shallowRef(0);

  const canClear = computed(() => filled.value && !disabled.value && !readonly.value);
  const dataAttrs = computed<InputGroupDataAttrs>(() => ({
    "data-filled": filled.value ? "" : undefined,
    "data-disabled": disabled.value ? "" : undefined,
    "data-readonly": readonly.value ? "" : undefined,
  }));

  function control(): TextControl | null {
    return options.root.value?.querySelector<TextControl>(CONTROL_SELECTOR) ?? null;
  }

  function clear(event?: Event): void {
    const el = control();
    if (el === null || disabled.value || readonly.value) return;
    const clearTarget = textFieldClearTargets.get(el);
    if (clearTarget !== undefined) {
      clearTarget(event);
    } else {
      writeTextValue(el, "", { asUser: true });
    }
    el.focus();
  }

  function focus(): void {
    control()?.focus();
  }

  function registerClear(): () => void {
    clearCount.value += 1;
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      clearCount.value -= 1;
    };
  }

  function handleClick(event: MouseEvent): void {
    if (event.defaultPrevented || disabled.value) return;
    const container = options.root.value;
    const el = control();
    if (container === null || el === null) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const interactive = target.closest(INTERACTIVE_SELECTOR);
    if (interactive !== null && interactive !== container && container.contains(interactive)) return;
    el.focus();
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || event.defaultPrevented || isInputMethodKeydown(event)) return;
    if (clearCount.value === 0 || !canClear.value || event.target !== control()) return;
    event.preventDefault();
    clear(event);
  }

  let stopObserving: (() => void) | undefined;
  let syncControl: () => void = () => {};

  onMounted(() => {
    const container = options.root.value;
    if (container === null) return;

    let current: TextControl | null = null;
    let fieldsetDisabled = false;
    let controlCleanups: (() => void)[] = [];

    const syncState = () => {
      if (current === null) {
        filled.value = false;
        disabled.value = false;
        readonly.value = false;
        return;
      }
      filled.value = current.value !== "";
      disabled.value = current.disabled || fieldsetDisabled;
      readonly.value = current.readOnly;
    };
    syncControl = syncState;

    const releaseControl = () => {
      for (const cleanup of controlCleanups) cleanup();
      controlCleanups = [];
      fieldsetDisabled = false;
    };

    const bindControl = () => {
      const next = control();
      if (next === current) return;
      releaseControl();
      current = next;
      if (next === null) {
        syncState();
        return;
      }
      const attrObserver =
        typeof MutationObserver === "undefined" ? undefined : new MutationObserver(syncState);
      attrObserver?.observe(next, { attributeFilter: ["disabled", "readonly", "value"] });
      const stopValueWatch = watchControlValue(next, syncState);
      const stopFieldset = watchFieldsetDisabled(next, (nextDisabled) => {
        fieldsetDisabled = nextDisabled;
        syncState();
      });
      const resetWatcher = watchFormReset(next, () => next.form, syncState);
      next.addEventListener("input", syncState);
      next.addEventListener("change", syncState);

      controlCleanups = [
        () => attrObserver?.disconnect(),
        stopValueWatch,
        stopFieldset,
        () => resetWatcher.stop(),
        () => next.removeEventListener("input", syncState),
        () => next.removeEventListener("change", syncState),
      ];
      syncState();
    };

    bindControl();
    const treeObserver =
      typeof MutationObserver === "undefined" ? undefined : new MutationObserver(bindControl);
    treeObserver?.observe(container, { childList: true, subtree: true });

    stopObserving = () => {
      syncControl = () => {};
      treeObserver?.disconnect();
      releaseControl();
      current = null;
    };
  });

  onBeforeUnmount(() => {
    stopObserving?.();
    stopObserving = undefined;
  });

  const root = computed<Record<string, unknown>>(() => ({
    ...dataAttrs.value,
    onClick: handleClick,
    onKeydown: handleKeydown,
  }));

  const context: InputGroupContext = {
    canClear: () => canClear.value,
    dataAttrs: () => dataAttrs.value,
    clear,
    registerClear,
    sync: () => syncControl(),
  };

  return {
    context,
    root,
    filled: computed(() => filled.value),
    disabled: computed(() => disabled.value),
    readonly: computed(() => readonly.value),
    focus,
    clear,
  };
}
