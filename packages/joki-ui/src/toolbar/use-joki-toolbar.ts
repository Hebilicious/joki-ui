/* Toolbar roving focus, tab stop memory, ancestor fieldset disabled tracking, and text-field
   caret handoff.

   Follows the design of ui-sdk's toolbar (https://github.com/vercel-labs/ui,
   packages/core/src/components/toolbar/toolbar.ts, commit c4d98a8). ui-sdk is
   Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, onMounted, onScopeDispose, shallowRef, type ShallowRef } from "vue";
import { watchFieldsetDisabled } from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { createRovingFocus, isRightToLeft, rovingStep } from "../shared/roving-focus.js";
import type { RegisteredRovingItem, RovingScope } from "../shared/roving-scope.js";
import type { ToolbarOrientation } from "./toolbar-context.js";
import { placeCaret } from "./toolbar-fields.js";

export interface JokiToolbarOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly orientation: () => ToolbarOrientation;
  readonly loop: () => boolean;
  readonly disabled: () => boolean;
}

function compareByDocumentOrder(a: RegisteredRovingItem, b: RegisteredRovingItem): number {
  const elA = a.control.value;
  const elB = b.control.value;
  if (elA === elB) return 0;
  if (elA === null) return 1;
  if (elB === null) return -1;
  const pos = elA.compareDocumentPosition(elB);
  if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
  if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
  return 0;
}

export function useJokiToolbar(options: JokiToolbarOptions) {
  const mounted = shallowRef(false);
  const formDisabled = shallowRef(false);
  const items = shallowRef<readonly RegisteredRovingItem[]>([]);
  const remembered = shallowRef<string | undefined>(undefined);

  const orientation = (): ToolbarOrientation => (options.orientation() === "vertical" ? "vertical" : "horizontal");
  const toolbarDisabled = computed<boolean>(() => options.disabled() || formDisabled.value);

  const orderedItems = computed<readonly RegisteredRovingItem[]>(() => {
    const all = items.value;
    if (!mounted.value || all.length <= 1) return all;
    return [...all].sort(compareByDocumentOrder);
  });

  const tabStop = computed<string | undefined>(() => {
    const focusable = orderedItems.value.filter((entry) => entry.focusable());
    if (focusable.length === 0) return undefined;
    if (remembered.value !== undefined && focusable.some((entry) => entry.key === remembered.value)) {
      return remembered.value;
    }
    if (toolbarDisabled.value) return focusable[0]?.key;
    const firstEnabled = focusable.find((entry) => !entry.disabled());
    if (firstEnabled !== undefined) return firstEnabled.key;
    return mounted.value ? focusable[0]?.key : undefined;
  });

  function focusableElements(): HTMLElement[] {
    const result: HTMLElement[] = [];
    for (const entry of orderedItems.value) {
      if (!entry.focusable()) continue;
      const el = entry.control.value;
      if (el !== null && !el.hasAttribute("disabled")) result.push(el);
    }
    return result;
  }

  const roving = createRovingFocus({
    items: focusableElements,
    disabled: () => false,
    orientation,
    loop: options.loop,
  });

  function findEntry(el: Element | null): RegisteredRovingItem | undefined {
    if (el === null) return undefined;
    return items.value.find((entry) => entry.control.value === el);
  }

  function keydown(event: KeyboardEvent, from: HTMLElement | null): boolean {
    if (event.defaultPrevented || isInputMethodKeydown(event)) return false;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
    if (from === null) return false;
    const entry = findEntry(from);
    if (entry === undefined) return false;
    if (entry.keepsKey?.(event)) return false;

    const step = rovingStep(event.key, orientation(), isRightToLeft(from));
    if (step === undefined) return false;
    if (!roving.keydown(event, from)) return false;

    const next = document.activeElement;
    if (next instanceof HTMLElement && next !== from) {
      placeCaret(next, step === "last" || step === 1);
    }
    return true;
  }

  function focus(): void {
    const stop = tabStop.value;
    const target =
      (stop !== undefined ? orderedItems.value.find((entry) => entry.key === stop)?.control.value : undefined) ??
      focusableElements()[0];
    target?.focus();
  }

  function register(entry: RegisteredRovingItem): () => void {
    items.value = [...items.value, entry];
    let active = true;
    const unregister = () => {
      if (!active) return;
      active = false;
      items.value = items.value.filter((other) => other !== entry);
      if (remembered.value === entry.key) remembered.value = undefined;
    };
    onScopeDispose(unregister);
    return unregister;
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

  const scope: RovingScope = {
    register,
    isTabStop: (key: string) => tabStop.value === key,
    remember: (key: string) => {
      remembered.value = key;
    },
    keydown,
    orientation,
    disabled: () => toolbarDisabled.value,
  };

  return {
    orientation,
    disabled: () => toolbarDisabled.value,
    scope,
    focus,
    get root() {
      const currentOrientation = orientation();
      return {
        role: "toolbar",
        "aria-orientation": currentOrientation,
        "data-orientation": currentOrientation,
        "data-disabled": toolbarDisabled.value ? "" : undefined,
        onKeydown: (event: KeyboardEvent) => {
          const target = event.target instanceof HTMLElement ? event.target : null;
          keydown(event, target);
        },
      };
    },
  };
}

export type JokiToolbar = ReturnType<typeof useJokiToolbar>;
