/* Standalone always-visible listbox: roving tabindex, single or multiple selection with Shift ranges
   and Ctrl/Cmd+A, arrow/Home/End/PageUp/PageDown navigation, typeahead, groups, disabled/readonly,
   form submission/reset/validation, and SSR hydration.

   The behavior, tab stop claim, keyboard/pointer selection rules, and form integration follow the
   design of ui-sdk's listbox (https://github.com/vercel-labs/ui, packages/core/src/components/listbox,
   commit c4d98a8). ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import { computed, nextTick, onMounted, onScopeDispose, shallowRef, watch, type ShallowRef } from "vue";
import {
  HIDDEN_INPUT_STYLE,
  dispatchNativeChange,
  watchFieldsetDisabled,
  watchFormReset,
  type FormResetWatcher,
} from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { LISTBOX_PAGE_SIZE, stepListboxIndex, type ListboxStep } from "../shared/listbox-core.js";
import { isRightToLeft, rovingStep } from "../shared/roving-focus.js";
import { createTypeahead, isTypeaheadKey } from "../shared/typeahead.js";
import type {
  ListboxActivation,
  ListboxFamily,
  ListboxOrientation,
  ListboxValue,
  ListboxValueChangeDetails,
  ListboxValueChangeReason,
  RegisteredListboxOption,
} from "./listbox-context.js";
import { standaloneListboxMachine } from "./listbox-machine.js";
import { allToggled, isSameKeys, rangeSelection, toggledKeys, type RangeAnchor } from "./listbox-range.js";

export interface UseJokiListboxOptions {
  readonly id: string;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly formProxy: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly modelValue: () => ListboxValue | undefined;
  readonly defaultValue: () => ListboxValue | undefined;
  readonly multiple: () => boolean;
  readonly activation: () => ListboxActivation | undefined;
  readonly deselectable: () => boolean;
  readonly orientation: () => ListboxOrientation;
  readonly loop: () => boolean;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly onUpdate: (value: ListboxValue) => void;
  readonly onValueChange: (value: ListboxValue, details: ListboxValueChangeDetails) => void;
  readonly onValidityChange?: (() => void) | undefined;
}

interface ChangeMeta {
  readonly reason: ListboxValueChangeReason;
  readonly event?: Event | undefined;
}

function normalizeValue(value: ListboxValue | undefined, multiple: boolean): string[] {
  if (value === undefined || value === null) return [];
  if (typeof value === "string") return [value];
  const unique: string[] = [];
  for (const item of value) {
    if (!unique.includes(item)) unique.push(item);
  }
  return multiple ? unique : unique.slice(0, 1);
}

function formatValue(keys: readonly string[], multiple: boolean): ListboxValue {
  return multiple ? [...keys] : (keys[0] ?? null);
}

function optionTextLabel(el: HTMLElement | null): string {
  if (el === null) return "";
  let text = "";
  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent ?? "";
      return;
    }
    if (node instanceof Element) {
      if (node.getAttribute("aria-hidden") === "true" || node.hasAttribute("hidden")) return;
      for (const child of node.childNodes) walk(child);
    }
  };
  walk(el);
  return text.trim().replace(/\s+/g, " ");
}

const withModifier = (event: KeyboardEvent | MouseEvent) => event.ctrlKey || event.metaKey;

export function useJokiListbox(options: UseJokiListboxOptions) {
  const actor = useActorRef(standaloneListboxMachine);
  const highlighted = useSelector(actor, (snapshot) => snapshot.context.highlighted);
  const remembered = useSelector(actor, (snapshot) => snapshot.context.remembered);
  const anchor = useSelector(actor, (snapshot) => snapshot.context.anchor);

  const mounted = shallowRef(false);
  const formDisabled = shallowRef(false);
  const entries = shallowRef<readonly RegisteredListboxOption[]>([]);
  const typeahead = createTypeahead();

  let disposed = false;
  let resetWatcher: FormResetWatcher | undefined;
  let requestedKeys: readonly string[] | null = null;
  let ssrClaimed: string | null = null;
  let lastPointerType = "";

  onScopeDispose(() => {
    disposed = true;
  });

  const initialKeys = shallowRef<readonly string[]>(
    normalizeValue(
      options.modelValue() !== undefined ? options.modelValue() : options.defaultValue(),
      options.multiple(),
    ),
  );
  const internalKeys = shallowRef<readonly string[]>([...initialKeys.value]);

  watch(options.defaultValue, (next) => {
    if (next !== undefined) initialKeys.value = normalizeValue(next, options.multiple());
  });

  watch(
    () => [options.modelValue(), options.multiple()] as const,
    ([next, multiple]) => {
      if (next === undefined) return;
      const normalized = normalizeValue(next, multiple);
      const own = requestedKeys !== null && isSameKeys(requestedKeys, normalized);
      requestedKeys = null;
      internalKeys.value = normalized;
      if (!own) {
        resetWatcher?.invalidate();
        actor.send({ type: "EXTERNAL_VALUE_CHANGE" });
      } else if (normalized.length === 0) {
        actor.send({ type: "SET_ANCHOR", anchor: null });
      }
    },
    { flush: "sync" },
  );

  const selectedKeys = computed<readonly string[]>(() => {
    const controlled = options.modelValue();
    return controlled !== undefined ? normalizeValue(controlled, options.multiple()) : internalKeys.value;
  });

  const value = computed<ListboxValue>(() => formatValue(selectedKeys.value, options.multiple()));
  const activation = computed<ListboxActivation>(
    () => options.activation() ?? (options.multiple() ? "manual" : "automatic"),
  );
  const listboxDisabled = computed(() => options.disabled() || formDisabled.value);
  const isEntryDisabled = (entry: RegisteredListboxOption) => listboxDisabled.value || entry.disabled();
  const isSelected = (val: string) => selectedKeys.value.includes(val);
  const isHighlighted = (val: string) => highlighted.value === val;

  function orderedEntries(): RegisteredListboxOption[] {
    const root = options.root.value;
    const all = entries.value;
    if (root === null || !mounted.value) return [...all];
    const byEl = new Map<HTMLElement, RegisteredListboxOption>();
    for (const entry of all) {
      const el = entry.el.value;
      if (el !== null) byEl.set(el, entry);
    }
    const domOrdered: RegisteredListboxOption[] = [];
    for (const el of root.querySelectorAll<HTMLElement>('[role="option"]')) {
      if (el.closest('[role="listbox"]') !== root) continue;
      const found = byEl.get(el);
      if (found !== undefined) domOrdered.push(found);
    }
    return domOrdered.length > 0 ? domOrdered : [...all];
  }

  const tabStopKey = computed<string | null>(() => {
    if (listboxDisabled.value) return null;
    const ordered = orderedEntries();
    if (ordered.length === 0) return null;
    if (remembered.value !== null) {
      const held = ordered.find((entry) => entry.value() === remembered.value && !isEntryDisabled(entry));
      if (held !== undefined) return held.key;
    }
    const enabled = ordered.filter((entry) => !isEntryDisabled(entry));
    const selected = enabled.find((entry) => isSelected(entry.value()));
    return (selected ?? enabled[0])?.key ?? null;
  });

  function isOptionTabStop(entry: RegisteredListboxOption): boolean {
    if (listboxDisabled.value) return false;
    if (!mounted.value) {
      const eligible =
        !entry.disabled() && (selectedKeys.value.length > 0 ? isSelected(entry.value()) : true);
      if (ssrClaimed === null && eligible) ssrClaimed = entry.key;
      return ssrClaimed === entry.key;
    }
    return tabStopKey.value === entry.key;
  }

  function findEntryByValue(val: string): RegisteredListboxOption | undefined {
    return orderedEntries().find((entry) => entry.value() === val);
  }

  function focusEntry(entry: RegisteredListboxOption | undefined): void {
    const el = entry?.el.value;
    if (el === null || el === undefined || !el.isConnected) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest" });
  }

  function focusStop(): void {
    if (listboxDisabled.value) return;
    const ordered = orderedEntries();
    const stop = tabStopKey.value;
    const target =
      (stop !== null ? ordered.find((entry) => entry.key === stop) : undefined) ??
      ordered.find((entry) => !isEntryDisabled(entry));
    focusEntry(target);
  }

  function formElement(): HTMLFormElement | null {
    return options.formProxy.value?.form ?? options.root.value?.closest("form") ?? null;
  }

  function commitKeys(nextKeys: readonly string[], meta: ChangeMeta): boolean {
    if (meta.reason !== "reset" && (listboxDisabled.value || options.readonly())) return false;
    if (isSameKeys(selectedKeys.value, nextKeys)) return false;

    const formatted = formatValue(nextKeys, options.multiple());
    let canceled = false;
    const details: ListboxValueChangeDetails = {
      reason: meta.reason,
      event: meta.event,
      get canceled() {
        return canceled;
      },
      cancel() {
        canceled = true;
      },
    };
    options.onValueChange(formatted, details);
    if (canceled) return false;

    if (meta.reason !== "reset") resetWatcher?.invalidate();
    requestedKeys = nextKeys;
    if (options.modelValue() === undefined) {
      internalKeys.value = [...nextKeys];
      requestedKeys = null;
      if (nextKeys.length === 0) actor.send({ type: "SET_ANCHOR", anchor: null });
    }
    options.onUpdate(formatted);
    if (requestedKeys === nextKeys) {
      void nextTick(() => {
        if (requestedKeys === nextKeys) requestedKeys = null;
      });
    }
    options.onValidityChange?.();
    if (meta.reason !== "reset") {
      dispatchNativeChange(
        () => options.formProxy.value,
        () => !disposed && isSameKeys(selectedKeys.value, nextKeys),
      );
    }
    return true;
  }

  function selectable(val: string): boolean {
    const entry = findEntryByValue(val);
    return entry !== undefined && !isEntryDisabled(entry);
  }

  function orderValues(): string[] {
    return orderedEntries().map((entry) => entry.value());
  }

  function choose(val: string, meta: ChangeMeta): boolean {
    if (!selectable(val)) return false;
    if (isSelected(val)) {
      if (options.deselectable() && meta.reason === "item-press") {
        return commitKeys([], meta);
      }
      return false;
    }
    return commitKeys([val], meta);
  }

  function toggle(val: string, meta: ChangeMeta): boolean {
    if (!selectable(val)) return false;
    const next = toggledKeys(selectedKeys.value, val);
    if (!commitKeys(next, meta)) return false;
    actor.send({ type: "SET_ANCHOR", anchor: next.length > 0 ? { key: val, base: next } : null });
    return true;
  }

  function replace(val: string, meta: ChangeMeta): boolean {
    if (!selectable(val)) return false;
    if (!isSameKeys(selectedKeys.value, [val]) && !commitKeys([val], meta)) return false;
    actor.send({ type: "SET_ANCHOR", anchor: { key: val, base: [val] } });
    return true;
  }

  function extend(
    to: string,
    range: { readonly from: string | null; readonly additive: boolean },
    meta: ChangeMeta,
  ): boolean {
    const order = orderValues();
    let currentAnchor: RangeAnchor | null = anchor.value;
    if (currentAnchor === null || !order.includes(currentAnchor.key)) {
      const startKey = range.from !== null && order.includes(range.from) ? range.from : to;
      currentAnchor = { key: startKey, base: [...selectedKeys.value] };
      actor.send({ type: "SET_ANCHOR", anchor: currentAnchor });
    }
    const next = rangeSelection(order, currentAnchor, to, {
      additive: range.additive,
      selectable,
    });
    return commitKeys(next, meta);
  }

  function toggleAll(meta: ChangeMeta): boolean {
    if (!options.multiple()) return false;
    const next = allToggled(selectedKeys.value, orderValues().filter(selectable));
    return commitKeys(next, meta);
  }

  function clear(): boolean {
    const done = commitKeys([], { reason: "imperative" });
    if (done) actor.send({ type: "SET_ANCHOR", anchor: null });
    return done;
  }

  function selectAll(): boolean {
    if (!options.multiple()) return false;
    const missing = orderValues().filter((val) => selectable(val) && !isSelected(val));
    if (missing.length === 0) return false;
    return commitKeys([...selectedKeys.value, ...missing], { reason: "imperative" });
  }

  function reset(): void {
    const target = initialKeys.value;
    const changed = commitKeys(target, { reason: "reset" });
    if (!changed && options.modelValue() === undefined) internalKeys.value = [...target];
    actor.send({ type: "EXTERNAL_VALUE_CHANGE" });
  }

  const isAdditive = (event: KeyboardEvent | MouseEvent) =>
    activation.value === "manual" || withModifier(event);

  function labelOf(entry: RegisteredListboxOption): string {
    return entry.label() ?? optionTextLabel(entry.el.value);
  }

  function navigate(event: KeyboardEvent, step: ListboxStep): void {
    const ordered = orderedEntries();
    if (ordered.length === 0) return;
    const currentVal = highlighted.value ?? ordered.find((entry) => entry.key === tabStopKey.value)?.value() ?? null;
    const currentIndex = currentVal === null ? -1 : ordered.findIndex((entry) => entry.value() === currentVal);
    const extending = event.shiftKey && options.multiple();
    const listOptions = ordered.map((entry) => ({
      label: labelOf(entry),
      disabled: isEntryDisabled(entry),
    }));
    const nextIndex = stepListboxIndex(listOptions, currentIndex, step, extending ? false : options.loop());
    if (nextIndex < 0) return;
    const nextEntry = ordered[nextIndex];
    if (nextEntry === undefined) return;
    event.preventDefault();
    const nextVal = nextEntry.value();
    if (nextIndex !== currentIndex) focusEntry(nextEntry);
    const meta: ChangeMeta = { reason: "list-navigation", event };
    if (extending) {
      extend(nextVal, { from: currentVal, additive: isAdditive(event) }, meta);
      return;
    }
    if (activation.value !== "automatic" || withModifier(event)) return;
    if (options.multiple()) replace(nextVal, meta);
    else choose(nextVal, meta);
  }

  function searchTyped(event: KeyboardEvent): boolean {
    const ordered = orderedEntries();
    if (ordered.length === 0) return false;
    const currentVal = highlighted.value ?? ordered.find((entry) => entry.key === tabStopKey.value)?.value() ?? null;
    const currentIndex = currentVal === null ? -1 : ordered.findIndex((entry) => entry.value() === currentVal);
    const labels = ordered.map((entry) => (isEntryDisabled(entry) ? null : labelOf(entry)));
    const match = typeahead.find(event.key, labels, currentIndex);
    if (match === undefined) return false;
    const matched = ordered[match];
    if (matched === undefined) return false;
    event.preventDefault();
    focusEntry(matched);
    if (activation.value === "automatic") {
      const meta: ChangeMeta = { reason: "list-navigation", event };
      if (options.multiple()) replace(matched.value(), meta);
      else choose(matched.value(), meta);
    }
    return true;
  }

  function activateFocused(event: KeyboardEvent): void {
    const currentVal = highlighted.value;
    if (currentVal === null) return;
    const entry = findEntryByValue(currentVal);
    if (entry === undefined) return;
    event.preventDefault();
    if (event.key === "Enter" && entry.el.value?.matches("a[href]")) {
      entry.el.value.click();
      return;
    }
    const meta: ChangeMeta = { reason: "item-press", event };
    if (!options.multiple()) {
      choose(currentVal, meta);
      return;
    }
    if (event.shiftKey) {
      extend(currentVal, { from: anchor.value?.key ?? null, additive: isAdditive(event) }, meta);
      return;
    }
    if (activation.value === "manual" || withModifier(event)) {
      toggle(currentVal, meta);
      return;
    }
    replace(currentVal, meta);
  }

  function handleKeydown(event: KeyboardEvent): void {
    const root = options.root.value;
    if (root === null || listboxDisabled.value || event.defaultPrevented || isInputMethodKeydown(event)) return;
    if (event.target instanceof Element && event.target.closest('[role="listbox"]') !== root) return;
    if (event.altKey) return;

    if (withModifier(event) && event.key.toLowerCase() === "a" && !event.shiftKey) {
      if (!options.multiple()) return;
      event.preventDefault();
      toggleAll({ reason: "list-navigation", event });
      return;
    }

    const step = rovingStep(event.key, options.orientation(), isRightToLeft(root));
    if (step !== undefined) {
      navigate(event, step);
      return;
    }

    if (event.key === "PageDown" || event.key === "PageUp") {
      navigate(event, event.key === "PageDown" ? LISTBOX_PAGE_SIZE : -LISTBOX_PAGE_SIZE);
      return;
    }

    if (event.key === " " && typeahead.isTyping()) {
      if (searchTyped(event)) return;
      typeahead.reset();
    }

    if (event.key === " " || event.key === "Enter") {
      activateFocused(event);
      return;
    }

    if (isTypeaheadKey(event) && !withModifier(event)) {
      searchTyped(event);
    }
  }

  function handleOptionClick(entry: RegisteredListboxOption, event: MouseEvent): void {
    const pointerType = lastPointerType;
    lastPointerType = "";
    if (listboxDisabled.value) return;
    const el = entry.el.value;
    if (el !== null && el.ownerDocument.activeElement !== el) {
      el.focus({ preventScroll: true });
    }
    if (entry.disabled()) return;
    const val = entry.value();
    const meta: ChangeMeta = { reason: "item-press", event };
    if (!options.multiple()) {
      choose(val, meta);
      return;
    }
    const touchOrVirtual = pointerType === "touch" || event.detail === 0;
    if (!touchOrVirtual && event.shiftKey) {
      extend(val, { from: null, additive: isAdditive(event) }, meta);
      return;
    }
    if (activation.value === "manual" || touchOrVirtual || withModifier(event)) {
      toggle(val, meta);
      return;
    }
    replace(val, meta);
  }

  function handleRootFocusin(event: FocusEvent): void {
    if (event.target === options.root.value) focusStop();
  }

  function handleRootFocusout(event: FocusEvent): void {
    const root = options.root.value;
    if (root === null) return;
    const related = event.relatedTarget as Node | null;
    if (related !== null && root.contains(related)) return;
    const target = event.target as Node | null;
    if (related !== null && target?.isConnected) {
      actor.send({ type: "BLUR" });
      return;
    }
    queueMicrotask(() => {
      if (disposed) return;
      if (target !== null && !target.isConnected) return;
      if (root.contains(root.ownerDocument.activeElement)) return;
      actor.send({ type: "BLUR" });
    });
  }

  watch(
    () =>
      orderedEntries()
        .map((entry) => `${entry.value()}:${isEntryDisabled(entry) ? "1" : "0"}`)
        .join("\0"),
    () => {
      if (!mounted.value) return;
      const ordered = orderedEntries();
      const keys = ordered.map((entry) => entry.value());
      const enabled = ordered.filter((entry) => !isEntryDisabled(entry)).map((entry) => entry.value());
      const wasFocused = actor.getSnapshot().matches("focused");
      const prevHighlighted = actor.getSnapshot().context.highlighted;
      actor.send({ type: "OPTIONS_CHANGED", keys, enabled });
      const nextHighlighted = actor.getSnapshot().context.highlighted;
      if (wasFocused && prevHighlighted !== nextHighlighted && nextHighlighted !== null) {
        void nextTick(() => {
          const root = options.root.value;
          if (disposed || root === null) return;
          if (!root.contains(root.ownerDocument.activeElement)) {
            focusEntry(findEntryByValue(nextHighlighted));
          }
        });
      }
    },
  );

  onMounted(() => {
    mounted.value = true;
    const root = options.root.value;
    if (root === null) return;
    const stopFieldset = watchFieldsetDisabled(root, (disabled) => {
      formDisabled.value = disabled;
    });
    resetWatcher = watchFormReset(root, formElement, reset);
    onScopeDispose(() => {
      stopFieldset();
      resetWatcher?.stop();
      resetWatcher = undefined;
    });
  });

  const submittedValues = computed<readonly string[]>(() => {
    if (listboxDisabled.value || options.name() === undefined) return [];
    return selectedKeys.value;
  });

  const formProxyAttrs = computed(() => {
    const disabled = listboxDisabled.value;
    const required = options.required() && !disabled;
    return {
      type: "checkbox" as const,
      checked: selectedKeys.value.length > 0,
      required: required || undefined,
      disabled: disabled || undefined,
      form: options.form(),
      "aria-hidden": "true" as const,
      tabindex: -1,
      style: HIDDEN_INPUT_STYLE,
      onFocus: () => focusStop(),
    };
  });

  const rootAttrs = computed(() => {
    const disabled = listboxDisabled.value;
    const readonly = options.readonly();
    const required = options.required();
    const orientation = options.orientation();
    const multiple = options.multiple();
    return {
      id: options.id,
      role: "listbox",
      tabindex: -1,
      "aria-multiselectable": multiple ? ("true" as const) : undefined,
      "aria-orientation": orientation,
      "aria-disabled": disabled ? ("true" as const) : undefined,
      "aria-readonly": readonly ? ("true" as const) : undefined,
      "aria-required": required ? ("true" as const) : undefined,
      "data-orientation": orientation,
      "data-disabled": disabled ? ("" as const) : undefined,
      "data-readonly": readonly ? ("" as const) : undefined,
      "data-required": required ? ("" as const) : undefined,
      onKeydown: handleKeydown,
      onFocusin: handleRootFocusin,
      onFocusout: handleRootFocusout,
    };
  });

  function optionAttrs(entry: RegisteredListboxOption): Record<string, unknown> {
    const val = entry.value();
    const selected = isSelected(val);
    const disabled = isEntryDisabled(entry);
    const active = isHighlighted(val);
    return {
      role: "option",
      tabindex: listboxDisabled.value ? undefined : isOptionTabStop(entry) ? 0 : -1,
      "aria-selected": selected ? "true" : "false",
      "aria-disabled": disabled ? "true" : undefined,
      "data-state": selected ? "checked" : "unchecked",
      "data-highlighted": active ? "" : undefined,
      "data-disabled": disabled ? "" : undefined,
      "data-readonly": options.readonly() ? "" : undefined,
      onFocusin: () => {
        if (!listboxDisabled.value) {
          actor.send({ type: "FOCUS_OPTION", key: entry.value(), enabled: !entry.disabled() });
        }
      },
      onPointerdown: (event: PointerEvent) => {
        if (!listboxDisabled.value && !entry.disabled()) lastPointerType = event.pointerType;
      },
      onMousedown: (event: MouseEvent) => {
        if (event.shiftKey && options.multiple()) event.preventDefault();
      },
      onClick: (event: MouseEvent) => handleOptionClick(entry, event),
    };
  }

  const context: ListboxFamily = {
    id: options.id,
    value: () => value.value,
    multiple: options.multiple,
    orientation: options.orientation,
    disabled: () => listboxDisabled.value,
    readonly: options.readonly,
    required: options.required,
    isSelected,
    isHighlighted,
    registerOption(entry: RegisteredListboxOption): void {
      entries.value = [...entries.value, entry];
      onScopeDispose(() => {
        entries.value = entries.value.filter((other) => other !== entry);
      });
    },
    optionAttrs,
  };

  return {
    context,
    rootAttrs,
    formProxyAttrs,
    submittedValues,
    submittedName: options.name,
    focus: focusStop,
    clear,
    selectAll,
  };
}
