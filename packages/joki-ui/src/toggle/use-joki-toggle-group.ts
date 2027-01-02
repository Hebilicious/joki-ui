/* Toggle group: roving focus over toggle buttons in a `role="group"` container, supporting
   single or multiple selection, optional deselection, and toolbar-like tab stop memory.

   Follows the design of ui-sdk's toggle group (https://github.com/vercel-labs/ui,
   packages/core/src/components/toggle/toggle-group.ts, commit c4d98a8). ui-sdk is
   Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, onMounted, onScopeDispose, shallowRef, type ShallowRef } from "vue";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import { watchFieldsetDisabled } from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { createRovingFocus, tabStopIndex } from "../shared/roving-focus.js";
import type { RovingScope } from "../shared/roving-scope.js";
import type { ToggleGroupOrientation } from "./toggle-context.js";

export interface JokiToggleGroupOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly modelValue: () => readonly string[] | undefined;
  readonly defaultValue: () => readonly string[] | undefined;
  readonly onBeforeChange?: ((value: string[], details: CancelableChangeDetails) => void) | undefined;
  readonly onChange: (value: string[]) => void;
  readonly multiple: () => boolean;
  readonly deselectable: () => boolean;
  readonly disabled: () => boolean;
  readonly orientation: () => ToggleGroupOrientation;
  readonly loop: () => boolean;
  readonly rovingScope?: RovingScope | null;
}

export interface RegisteredToggle {
  readonly key: () => string;
  readonly rovingKey: string;
  readonly disabled: () => boolean;
  readonly focusableWhenDisabled: () => boolean;
  readonly control: Readonly<ShallowRef<HTMLElement | null>>;
}

function orderValues(values: readonly string[], order: readonly string[]): string[] {
  const unique = new Set(values);
  const ordered = order.filter((item) => unique.has(item));
  for (const item of unique) {
    if (!ordered.includes(item)) ordered.push(item);
  }
  return ordered;
}

export function useJokiToggleGroup(options: JokiToggleGroupOptions) {
  const parentScope = options.rovingScope ?? null;
  const mounted = shallowRef(false);
  const formDisabled = shallowRef(false);
  const controllable = useControllable<readonly string[]>({
    value: () => options.modelValue(),
    defaultValue: () => [...(options.defaultValue() ?? [])],
    onBeforeChange: options.onBeforeChange
      ? (next, details) => options.onBeforeChange?.([...next], details)
      : undefined,
    onUpdate: (next) => options.onChange([...next]),
  });
  const remembered = shallowRef<string | undefined>(undefined);
  const items = shallowRef<readonly RegisteredToggle[]>([]);

  const value = computed<readonly string[]>(() => {
    const raw = controllable.value.value;
    return options.multiple() ? raw : raw.length > 0 ? [raw[0]!] : [];
  });
  const orientation = (): ToggleGroupOrientation =>
    parentScope !== null ? parentScope.orientation() : options.orientation();
  const groupDisabled = computed(() => options.disabled() || formDisabled.value || (parentScope?.disabled() ?? false));
  const isPressed = (key: string) =>
    options.multiple() ? controllable.value.value.includes(key) : controllable.value.value[0] === key;
  const isItemDisabled = (entry: RegisteredToggle) => groupDisabled.value || entry.disabled();

  const tabStop = computed<string | undefined>(() => {
    const all = items.value;
    if (all.length === 0) return undefined;
    if (remembered.value !== undefined && all.some((entry) => entry.rovingKey === remembered.value)) {
      return remembered.value;
    }
    if (groupDisabled.value) return all[0]?.rovingKey;
    if (!mounted.value && value.value.length > 0) {
      const pressedEnabled = all.find((entry) => !isItemDisabled(entry) && isPressed(entry.key()));
      return pressedEnabled?.rovingKey;
    }
    const candidates = all.map((entry) => ({
      disabled: isItemDisabled(entry),
      preferred: isPressed(entry.key()),
    }));
    const index = tabStopIndex(candidates);
    if (index !== -1) return all[index]?.rovingKey;
    return mounted.value ? all[0]?.rovingKey : undefined;
  });

  function groupItems(): HTMLElement[] {
    const root = options.root.value;
    if (root === null) return [];
    const controls = new Set<HTMLElement>();
    for (const entry of items.value) {
      const el = entry.control.value;
      if (el !== null) controls.add(el);
    }
    return [...root.querySelectorAll<HTMLElement>("[aria-pressed]")].filter((el) => controls.has(el));
  }

  function itemOrder(): string[] {
    const elements = groupItems();
    if (elements.length === 0) return items.value.map((entry) => entry.key());
    const byEl = new Map<HTMLElement, string>();
    for (const entry of items.value) {
      const el = entry.control.value;
      if (el !== null) byEl.set(el, entry.key());
    }
    return elements.map((el) => byEl.get(el)).filter((key): key is string => key !== undefined);
  }

  const roving = createRovingFocus({
    items: groupItems,
    disabled: (el) => el.hasAttribute("disabled"),
    orientation,
    loop: options.loop,
  });

  function press(key: string, nextPressed: boolean): boolean {
    if (groupDisabled.value) return false;
    if (nextPressed === isPressed(key)) return false;
    if (!nextPressed && !options.multiple() && !options.deselectable()) return false;
    const next = options.multiple()
      ? orderValues(
          nextPressed
            ? [...value.value.filter((item) => item !== key), key]
            : value.value.filter((item) => item !== key),
          itemOrder(),
        )
      : nextPressed
        ? [key]
        : [];
    return controllable.set(next);
  }

  function focus(key?: string): void {
    if (key !== undefined) {
      items.value.find((entry) => entry.key() === key)?.control.value?.focus();
      return;
    }
    if (parentScope !== null) {
      const target =
        items.value.find((entry) => parentScope.isTabStop(entry.rovingKey))?.control.value ?? roving.enabled()[0];
      target?.focus();
      return;
    }
    const stop = tabStop.value;
    const target =
      (stop !== undefined ? items.value.find((entry) => entry.rovingKey === stop)?.control.value : undefined) ??
      roving.enabled()[0];
    target?.focus();
  }

  function keydown(event: KeyboardEvent, from: HTMLElement | null): void {
    if (parentScope !== null) return;
    if (event.defaultPrevented || isInputMethodKeydown(event)) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (from === null) return;
    roving.keydown(event, from);
  }

  onMounted(() => {
    mounted.value = true;
    const root = options.root.value;
    if (root === null) return;
    const stopFieldset = watchFieldsetDisabled(root, (disabled) => {
      formDisabled.value = disabled;
    });
    onScopeDispose(stopFieldset);
  });

  return {
    value: () => value.value,
    disabled: () => groupDisabled.value,
    orientation,
    isPressed,
    isTabStop: (rovingKey: string) =>
      parentScope !== null ? parentScope.isTabStop(rovingKey) : tabStop.value === rovingKey,
    remember(rovingKey: string): void {
      if (parentScope !== null) {
        parentScope.remember(rovingKey);
        return;
      }
      remembered.value = rovingKey;
    },
    press,
    keydown,
    focus,
    register(entry: RegisteredToggle): void {
      items.value = [...items.value, entry];
      if (parentScope !== null) {
        parentScope.register({
          key: entry.rovingKey,
          control: entry.control,
          disabled: () => isItemDisabled(entry),
          focusable: () => !isItemDisabled(entry) || entry.focusableWhenDisabled(),
        });
      }
      onScopeDispose(() => {
        items.value = items.value.filter((other) => other !== entry);
        if (remembered.value === entry.rovingKey) remembered.value = undefined;
      });
    },
    get root() {
      return {
        role: "group",
        "data-orientation": orientation(),
        "data-disabled": groupDisabled.value ? "" : undefined,
      };
    },
  };
}

export type JokiToggleGroup = ReturnType<typeof useJokiToggleGroup>;
