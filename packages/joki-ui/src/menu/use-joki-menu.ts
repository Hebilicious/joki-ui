/* Menu behavior built on `useJokiPopover`, roving focus, and typeahead, including checkable
   checkbox and radio items.

   The checkbox and radio item semantics follow the design of ui-sdk's menu
   (https://github.com/vercel-labs/ui, packages/core/src/components/menu/menu-parts.ts,
   commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under
   the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's
   code is its own, written for Vue Vapor. */

import { shallowRef, toValue, watch, type ShallowRef } from "vue";
import { useJokiPopover, type JokiPopoverOptions } from "../popover/use-joki-popover.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { createRovingFocus } from "../shared/roving-focus.js";
import { createTypeahead, isTypeaheadKey } from "../shared/typeahead.js";

const MENU_ITEM_SELECTOR = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';

export type MenuItemRole = "menuitem" | "menuitemcheckbox" | "menuitemradio";

export interface JokiMenuItemOptions {
  readonly role?: MenuItemRole;
  readonly checked?: boolean;
  readonly disabled?: boolean;
  readonly closeOnSelect?: boolean;
  readonly onSelect?: () => void;
}

export function useJokiMenu(options: Omit<JokiPopoverOptions, "role" | "focusPanel">) {
  const highlighted = shallowRef<string | null>(null);
  const roving = createRovingFocus({
    items: () =>
      [...(toValue(options.panel)?.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR) ?? [])].filter(
        (el) => !el.closest("[hidden], [inert]"),
      ),
    loop: () => true,
  });
  const popover = useJokiPopover({
    ...options,
    role: "menu",
    focusPanel: () => {
      const first = roving.enabled()[0];
      if (first !== undefined) roving.focus(first);
      else toValue(options.panel)?.focus({ preventScroll: true });
    },
  });
  const typeahead = createTypeahead();

  const checkboxStates = new Map<string, ShallowRef<boolean>>();
  const radioStates = new Map<string, ShallowRef<string | null>>();
  let checkboxOrdinal = 0;
  let radioGroupOrdinal = 0;

  watch(
    () => options.open.value,
    (open) => {
      if (!open) {
        checkboxOrdinal = 0;
        radioGroupOrdinal = 0;
      }
    },
    { flush: "sync" },
  );

  function checkboxState(value: string | undefined, defaultChecked: boolean): ShallowRef<boolean> {
    const stateKey = value !== undefined ? `v:${value}` : `i:${checkboxOrdinal++}`;
    let state = checkboxStates.get(stateKey);
    if (state === undefined) {
      state = shallowRef(defaultChecked);
      checkboxStates.set(stateKey, state);
    }
    return state;
  }

  function radioState(name: string | undefined, defaultValue: string | null): ShallowRef<string | null> {
    const stateKey = name !== undefined ? `n:${name}` : `i:${radioGroupOrdinal++}`;
    let state = radioStates.get(stateKey);
    if (state === undefined) {
      state = shallowRef(defaultValue);
      radioStates.set(stateKey, state);
    }
    return state;
  }

  function findTyped(key: string): void {
    const choices = roving.enabled();
    const focused = document.activeElement;
    const start = focused instanceof HTMLElement ? Math.max(0, choices.indexOf(focused)) : 0;
    const labels = choices.map((item) => item.textContent?.trim() ?? null);
    const match = typeahead.find(key, labels, start);
    roving.focus(match === undefined ? undefined : choices[match]);
  }

  function handlePanelKeydown(event: KeyboardEvent): void {
    if (isInputMethodKeydown(event)) return;
    if (roving.keydown(event, document.activeElement)) return;
    if (event.key === "Tab") {
      options.open.value = false;
      return;
    }
    if (event.key !== " " && isTypeaheadKey(event)) findTyped(event.key);
  }

  function handleTriggerKeydown(event: KeyboardEvent): void {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    popover.openByArrow(event.key === "ArrowUp" ? roving.focusLast : roving.focusFirst);
  }

  return {
    panelId: popover.panelId,
    checkboxState,
    radioState,
    get trigger() {
      return { ...popover.trigger, onKeydown: handleTriggerKeydown };
    },
    get panel() {
      return {
        ...popover.panel,
        onKeydown: handlePanelKeydown,
        onFocusin: (event: FocusEvent) => {
          const item = event.target instanceof HTMLElement ? event.target.closest(MENU_ITEM_SELECTOR) : null;
          highlighted.value = item instanceof HTMLElement ? (item.dataset.jokiItem ?? null) : null;
        },
        onFocusout: () => {
          highlighted.value = null;
        },
      };
    },
    item(key: string, item: JokiMenuItemOptions = {}) {
      function activate(): void {
        if (item.disabled) return;
        item.onSelect?.();
        if (item.closeOnSelect ?? true) options.open.value = false;
      }

      return {
        role: item.role ?? "menuitem",
        tabindex: -1,
        "data-joki-item": key,
        "data-highlighted": highlighted.value === key ? "" : undefined,
        "data-disabled": item.disabled ? "" : undefined,
        "aria-disabled": item.disabled ? ("true" as const) : undefined,
        ...(item.checked !== undefined
          ? {
              "aria-checked": item.checked ? ("true" as const) : ("false" as const),
              "data-state": item.checked ? ("checked" as const) : ("unchecked" as const),
            }
          : {}),
        onPointermove: (event: PointerEvent) => {
          if (!item.disabled && event.currentTarget instanceof HTMLElement) roving.focus(event.currentTarget);
        },
        onClick: (event: MouseEvent) => {
          if (event.defaultPrevented) return;
          activate();
        },
        onKeydown: (event: KeyboardEvent) => {
          if (event.defaultPrevented || isInputMethodKeydown(event)) return;
          const target = event.currentTarget;
          if (event.key === "Enter") {
            if (target instanceof HTMLButtonElement || target instanceof HTMLAnchorElement) {
              if (event.repeat) event.preventDefault();
              return;
            }
            event.preventDefault();
            if (!event.repeat) activate();
          } else if (event.key === " ") {
            if (target instanceof HTMLButtonElement) return;
            event.preventDefault();
          }
        },
        onKeyup: (event: KeyboardEvent) => {
          if (event.defaultPrevented || isInputMethodKeydown(event)) return;
          if (event.key === " " && !(event.currentTarget instanceof HTMLButtonElement)) {
            activate();
          }
        },
      };
    },
  };
}
