/* Menu behavior built on `useJokiPopover`, roving focus, and typeahead, including checkable
   checkbox/radio items and optional JokiMenubar registration and coordination.

   The checkbox/radio item semantics and menubar integration follow the design of ui-sdk's menu
   (https://github.com/vercel-labs/ui, packages/core/src/components/menu/{menu-parts,menu-api}.ts,
   commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under
   the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's
   code is its own, written for Vue Vapor. */

import { onScopeDispose, shallowRef, toValue, useId, watch, type ShallowRef } from "vue";
import type { MenubarFamily, MenubarOpenFocus } from "../menubar/menubar-context.js";
import { useJokiPopover, type JokiPopoverOptions } from "../popover/use-joki-popover.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { createRovingFocus, isRightToLeft, rovingStep } from "../shared/roving-focus.js";
import { createTypeahead, isTypeaheadKey } from "../shared/typeahead.js";

const MENU_ITEM_SELECTOR = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';

export type MenuItemRole = "menuitem" | "menuitemcheckbox" | "menuitemradio";

export interface JokiMenuItemOptions {
  readonly role?: MenuItemRole;
  readonly checked?: boolean;
  readonly disabled?: boolean;
  readonly pending?: boolean;
  readonly hasError?: boolean;
  readonly closeOnSelect?: boolean;
  readonly onSelect?: () => void;
}

export interface JokiMenuOptions extends Omit<JokiPopoverOptions, "role" | "focusPanel"> {
  readonly menubar?: MenubarFamily | null;
  readonly disabled?: () => boolean;
}

function createUncontrolledStore<T>() {
  const states = new Map<string, ShallowRef<T>>();
  const active = new Set<string>();
  return (key: string | undefined, initial: T): ShallowRef<T> => {
    let stateKey: string;
    if (key !== undefined) {
      stateKey = `k:${key}`;
    } else {
      let index = 0;
      while (active.has(`i:${index}`)) index += 1;
      stateKey = `i:${index}`;
    }
    active.add(stateKey);
    onScopeDispose(() => {
      active.delete(stateKey);
    });
    let state = states.get(stateKey);
    if (state === undefined) {
      state = shallowRef(initial);
      states.set(stateKey, state);
    }
    return state;
  };
}

export function useJokiMenu(options: JokiMenuOptions) {
  const menubar = options.menubar ?? null;
  const menuKey = useId();
  const isDisabled = () => (options.disabled?.() ?? false) || (menubar?.disabled() ?? false);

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
    triggerTogglesOpen: () => menubar === null && !isDisabled(),
    focusPanel: () => {
      const first = roving.enabled()[0];
      if (first !== undefined) roving.focus(first);
      else toValue(options.panel)?.focus({ preventScroll: true });
    },
    ...(menubar !== null
      ? {
          isInside: (target: Node) => menubar.onTrigger(target) || options.isInside?.(target) === true,
          restoreFocus: (trigger: HTMLElement) => {
            const currentOpen = menubar.openKey();
            if (currentOpen !== null && currentOpen !== menuKey) return;
            if (options.restoreFocus !== undefined) options.restoreFocus(trigger);
            else trigger.focus({ preventScroll: true });
          },
        }
      : {}),
  });
  const typeahead = createTypeahead();

  const checkboxState = createUncontrolledStore<boolean>();
  const radioState = createUncontrolledStore<string | null>();

  function focusPopup(): void {
    toValue(options.panel)?.focus({ preventScroll: true });
  }

  function openWith(focus: MenubarOpenFocus): void {
    const target = focus === "last" ? roving.focusLast : focus === "popup" ? focusPopup : roving.focusFirst;
    popover.openByArrow(target);
  }

  function closeWith(focus: boolean): void {
    if (!options.open.value) return;
    if (focus) toValue(options.trigger)?.focus({ preventScroll: true });
    options.open.value = false;
  }

  if (menubar !== null) {
    const unregister = menubar.register(menuKey, {
      trigger: () => toValue(options.trigger),
      panel: () => toValue(options.panel),
      isOpen: () => options.open.value,
      disabled: () => options.disabled?.() ?? false,
      open: openWith,
      close: closeWith,
    });
    onScopeDispose(unregister);
  }

  watch(
    () => options.open.value,
    (open) => {
      menubar?.onMenuOpenChange(menuKey, open);
    },
  );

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
      if (menubar !== null) toValue(options.trigger)?.focus({ preventScroll: true });
      options.open.value = false;
      return;
    }
    if (
      menubar !== null &&
      !event.defaultPrevented &&
      !event.shiftKey &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey
    ) {
      const panel = toValue(options.panel);
      const horizontalStep = rovingStep(event.key, "horizontal", isRightToLeft(panel ?? toValue(options.trigger)));
      if ((horizontalStep === 1 || horizontalStep === -1) && menubar.handleMenuArrow(menuKey, horizontalStep)) {
        event.preventDefault();
        return;
      }
    }
    if (event.key !== " " && isTypeaheadKey(event)) findTyped(event.key);
  }

  function handleStandaloneTriggerKeydown(event: KeyboardEvent): void {
    if (isDisabled()) return;
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    popover.openByArrow(event.key === "ArrowUp" ? roving.focusLast : roving.focusFirst);
  }

  return {
    get panelId() {
      return popover.panelId;
    },
    checkboxState,
    radioState,
    get trigger() {
      const disabled = isDisabled();
      const disabledAttrs = {
        "aria-disabled": disabled ? ("true" as const) : undefined,
        "data-disabled": disabled ? "" : undefined,
      };
      if (menubar === null) {
        return {
          ...popover.trigger,
          ...disabledAttrs,
          onKeydown: handleStandaloneTriggerKeydown,
          onFocus: undefined,
        };
      }
      return {
        ...popover.trigger,
        ...disabledAttrs,
        role: "menuitem" as const,
        tabindex: menubar.isTabStop(menuKey) ? 0 : -1,
        "data-orientation": menubar.orientation(),
        onClick: () => menubar.handleTriggerClick(menuKey),
        onKeydown: (event: KeyboardEvent) => menubar.handleTriggerKeydown(menuKey, event),
        onFocus: () => menubar.handleTriggerFocus(menuKey),
        onBlur: () => menubar.handleTriggerBlur(menuKey),
        onPointerenter: (event: PointerEvent) => menubar.handleTriggerPointerenter(menuKey, event),
        onPointermove: (event: PointerEvent) => menubar.handleTriggerPointermove(menuKey, event),
        onPointerleave: (event: PointerEvent) => menubar.handleTriggerPointerleave(menuKey, event),
      };
    },
    get panel() {
      return {
        ...popover.panel,
        onKeydown: handlePanelKeydown,
        onPointerenter: menubar === null ? undefined : () => menubar.handleMenuEnter(),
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
      const unavailable = Boolean(item.disabled || item.pending);

      function activate(): void {
        if (unavailable) return;
        item.onSelect?.();
        if (item.closeOnSelect ?? true) options.open.value = false;
      }

      return {
        role: item.role ?? "menuitem",
        tabindex: -1,
        "data-joki-item": key,
        "data-highlighted": highlighted.value === key ? "" : undefined,
        "data-disabled": item.disabled ? "" : undefined,
        "data-pending": item.pending ? "" : undefined,
        "data-error": item.hasError ? "" : undefined,
        "aria-disabled": unavailable ? ("true" as const) : undefined,
        "aria-busy": item.pending ? ("true" as const) : undefined,
        ...(item.checked !== undefined
          ? {
              "aria-checked": item.checked ? ("true" as const) : ("false" as const),
              "data-state": item.checked ? ("checked" as const) : ("unchecked" as const),
            }
          : {}),
        onPointermove: (event: PointerEvent) => {
          if (!unavailable && event.currentTarget instanceof HTMLElement) roving.focus(event.currentTarget);
        },
        onClick: (event: MouseEvent) => {
          if (event.defaultPrevented) return;
          if (unavailable) {
            event.preventDefault();
            return;
          }
          activate();
        },
        onKeydown: (event: KeyboardEvent) => {
          if (event.defaultPrevented || isInputMethodKeydown(event)) return;
          if (unavailable) {
            if (event.key === "Enter" || event.key === " ") event.preventDefault();
            return;
          }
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
          if (event.defaultPrevented || isInputMethodKeydown(event) || unavailable) return;
          if (event.key === " " && !(event.currentTarget instanceof HTMLButtonElement)) {
            activate();
          }
        },
      };
    },
  };
}
