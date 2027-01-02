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
import { isRightToLeft, moveIndex, rovingStep, tabStopIndex, type RovingStep } from "../shared/roving-focus.js";
import { createTypeahead, isTypeaheadKey } from "../shared/typeahead.js";
import {
  attachListboxController,
  type ListboxActivation,
  type ListboxController,
  type ListboxFamily,
  type ListboxModelInput,
  type ListboxOrientation,
  type ListboxPublicApi,
  type ListboxValue,
  type ListboxValueChangeDetails,
  type ListboxValueChangeReason,
  type RegisteredListboxOption,
} from "./listbox-context.js";
import { standaloneListboxMachine } from "./listbox-machine.js";
import { allToggled, isSameKeys, rangeSelection, toggledKeys, type RangeAnchor } from "./listbox-range.js";

const PAGE_SIZE = 10;

type ListboxStep = RovingStep | number;

export interface UseJokiListboxOptions {
  readonly id: string;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly formProxy: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly modelValue: () => ListboxModelInput | undefined;
  readonly defaultValue: () => ListboxModelInput | undefined;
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
  readonly controller?: (() => ListboxController | undefined) | undefined;
  readonly onUpdate: (value: ListboxValue) => void;
  readonly onValueChange: (value: ListboxValue, details: ListboxValueChangeDetails) => void;
  readonly onValidityChange?: (() => void) | undefined;
}

interface ChangeMeta {
  readonly reason: ListboxValueChangeReason;
  readonly event?: Event | undefined;
}

function stepEnabledIndex(disabledFlags: readonly boolean[], current: number, step: ListboxStep, loop: boolean): number {
  const enabled = disabledFlags.flatMap((disabled, index) => (disabled ? [] : [index]));
  if (enabled.length === 0) return -1;
  if (step === "first") return enabled[0]!;
  if (step === "last") return enabled[enabled.length - 1]!;

  const pos = enabled.indexOf(current);
  if (pos !== -1) {
    if (step === 1 || step === -1) return enabled[moveIndex(pos, step, enabled.length, loop)]!;
    return enabled[Math.min(Math.max(pos + step, 0), enabled.length - 1)]!;
  }

  if (current >= 0 && current < disabledFlags.length) {
    if (step > 0) {
      const firstAfter = enabled.findIndex((index) => index > current);
      if (firstAfter !== -1) return enabled[Math.min(firstAfter + step - 1, enabled.length - 1)]!;
      return step === 1 && loop ? enabled[0]! : -1;
    }
    for (let i = enabled.length - 1; i >= 0; i--) {
      if (enabled[i]! < current) return enabled[Math.max(i + step + 1, 0)]!;
    }
    return step === -1 && loop ? enabled[enabled.length - 1]! : -1;
  }

  return step > 0 ? enabled[0]! : enabled[enabled.length - 1]!;
}

function normalizeValue(value: ListboxModelInput | undefined, multiple: boolean): string[] {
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

  const initialControlled = options.modelValue();
  const initialKeys = shallowRef<readonly string[]>(
    normalizeValue(
      options.defaultValue() !== undefined ? options.defaultValue() : initialControlled,
      options.multiple(),
    ),
  );
  const internalKeys = shallowRef<readonly string[]>(
    normalizeValue(
      initialControlled !== undefined ? initialControlled : options.defaultValue(),
      options.multiple(),
    ),
  );

  watch(options.defaultValue, (next) => {
    initialKeys.value = normalizeValue(
      next !== undefined ? next : initialControlled,
      options.multiple(),
    );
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

  function snapshotOrder() {
    const ordered = orderedEntries();
    const order = ordered.map((entry) => entry.value());
    const enabled = new Set<string>();
    for (const entry of ordered) {
      if (!isEntryDisabled(entry)) enabled.add(entry.value());
    }
    return { ordered, order, enabled };
  }

  const tabStopKey = computed<string | null>(() => {
    if (listboxDisabled.value) return null;
    const ordered = orderedEntries();
    const candidates = ordered.map((entry) => ({
      disabled: isEntryDisabled(entry),
      preferred: isSelected(entry.value()),
    }));
    const rememberedIndex =
      remembered.value === null ? -1 : ordered.findIndex((entry) => entry.value() === remembered.value);
    return ordered[tabStopIndex(candidates, rememberedIndex)]?.key ?? null;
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

  function isSelectableValue(val: string): boolean {
    const entry = orderedEntries().find((item) => item.value() === val);
    return entry !== undefined && !isEntryDisabled(entry);
  }

  function choose(val: string, meta: ChangeMeta): boolean {
    if (!isSelectableValue(val)) return false;
    if (isSelected(val)) {
      if (options.deselectable() && meta.reason === "item-press") return commitKeys([], meta);
      return false;
    }
    return commitKeys([val], meta);
  }

  function toggle(val: string, meta: ChangeMeta): boolean {
    if (!isSelectableValue(val)) return false;
    const next = toggledKeys(selectedKeys.value, val);
    if (!commitKeys(next, meta)) return false;
    actor.send({ type: "SET_ANCHOR", anchor: next.length > 0 ? { key: val, base: next } : null });
    return true;
  }

  function replace(val: string, meta: ChangeMeta): boolean {
    if (!isSelectableValue(val)) return false;
    if (!isSameKeys(selectedKeys.value, [val]) && !commitKeys([val], meta)) return false;
    actor.send({ type: "SET_ANCHOR", anchor: { key: val, base: [val] } });
    return true;
  }

  function extend(
    to: string,
    range: { readonly from: string | null; readonly additive: boolean },
    meta: ChangeMeta,
  ): boolean {
    const { order, enabled } = snapshotOrder();
    let currentAnchor: RangeAnchor | null = anchor.value;
    if (currentAnchor === null || !order.includes(currentAnchor.key)) {
      const startKey = range.from !== null && order.includes(range.from) ? range.from : to;
      currentAnchor = { key: startKey, base: [...selectedKeys.value] };
      actor.send({ type: "SET_ANCHOR", anchor: currentAnchor });
    }
    const next = rangeSelection(order, currentAnchor, to, {
      additive: range.additive,
      selectable: (key) => enabled.has(key),
    });
    return commitKeys(next, meta);
  }

  function toggleAll(meta: ChangeMeta): boolean {
    if (!options.multiple()) return false;
    const { order, enabled } = snapshotOrder();
    const next = allToggled(
      selectedKeys.value,
      order.filter((key) => enabled.has(key)),
    );
    return commitKeys(next, meta);
  }

  function clear(): boolean {
    return commitKeys([], { reason: "imperative" });
  }

  function selectAll(): boolean {
    if (!options.multiple()) return false;
    const { order, enabled } = snapshotOrder();
    const missing = order.filter((val) => enabled.has(val) && !isSelected(val));
    if (missing.length === 0) return false;
    return commitKeys([...selectedKeys.value, ...missing], { reason: "imperative" });
  }

  function reset(): void {
    commitKeys(initialKeys.value, { reason: "reset" });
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
    const nextIndex = stepEnabledIndex(
      ordered.map((entry) => isEntryDisabled(entry)),
      currentIndex,
      step,
      extending ? false : options.loop(),
    );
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
    event.preventDefault();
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
      navigate(event, event.key === "PageDown" ? PAGE_SIZE : -PAGE_SIZE);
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
            focusEntry(orderedEntries().find((entry) => entry.value() === nextHighlighted));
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
    disabled: () => listboxDisabled.value,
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

  const publicApi: ListboxPublicApi = {
    focus: focusStop,
    clear,
    selectAll,
  };

  if (options.controller !== undefined) {
    watch(
      options.controller,
      (controller, _prev, onCleanup) => {
        if (controller === undefined) return;
        onCleanup(attachListboxController(controller, publicApi));
      },
      { immediate: true, flush: "sync" },
    );
  }

  return {
    context,
    value: () => value.value,
    disabled: () => listboxDisabled.value,
    rootAttrs,
    formProxyAttrs,
    submittedValues,
    submittedName: options.name,
    ...publicApi,
  };
}
