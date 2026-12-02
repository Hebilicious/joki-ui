import { nextTick, shallowRef, toValue } from "vue";
import { useJokiPopover, type JokiPopoverOptions } from "../popover/use-joki-popover.js";
import { createRovingFocus } from "../shared/roving-focus.js";
import { createTypeahead, isTypeaheadKey } from "../shared/typeahead.js";

export interface JokiMenuItemOptions {
  readonly onSelect?: () => void;
  readonly disabled?: boolean;
}

export function useJokiMenu(options: Omit<JokiPopoverOptions, "role">) {
  // An arrow key that opens the menu focuses the first or last item itself, once; the popover must not focus too.
  let openedByArrow = false;
  const popover = useJokiPopover({
    ...options,
    role: "menu",
    focusOnOpen: () => !openedByArrow && options.focusOnOpen?.() !== false,
  });
  const highlighted = shallowRef<string | null>(null);
  const roving = createRovingFocus({
    items: () => [...(toValue(options.panel)?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])],
    loop: () => true,
  });
  const typeahead = createTypeahead();

  function findTyped(key: string): void {
    const choices = roving.enabled();
    const focused = document.activeElement;
    const start = focused instanceof HTMLElement ? Math.max(0, choices.indexOf(focused)) : 0;
    const labels = choices.map((item) => item.textContent?.trim() ?? null);
    const match = typeahead.find(key, labels, start);
    roving.focus(match === undefined ? undefined : choices[match]);
  }

  function handlePanelKeydown(event: KeyboardEvent): void {
    if (roving.keydown(event, document.activeElement)) return;
    if (event.key === "Tab") {
      options.open.value = false;
      return;
    }
    if (isTypeaheadKey(event)) findTyped(event.key);
  }

  function handleTriggerKeydown(event: KeyboardEvent): void {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const fromEnd = event.key === "ArrowUp";
    openedByArrow = true;
    options.open.value = true;
    void nextTick(() => {
      openedByArrow = false;
      if (fromEnd) roving.focusLast();
      else roving.focusFirst();
    });
  }

  return {
    panelId: popover.panelId,
    get trigger() {
      return { ...popover.trigger, onKeydown: handleTriggerKeydown };
    },
    get panel() {
      return {
        ...popover.panel,
        onKeydown: handlePanelKeydown,
        onFocusin: (event: FocusEvent) => {
          const item = event.target instanceof HTMLElement ? event.target.closest('[role="menuitem"]') : null;
          highlighted.value = item instanceof HTMLElement ? (item.dataset.jokiItem ?? null) : null;
        },
        onFocusout: () => {
          highlighted.value = null;
        },
      };
    },
    item(key: string, item: JokiMenuItemOptions = {}) {
      return {
        role: "menuitem",
        tabindex: -1,
        "data-joki-item": key,
        "data-highlighted": highlighted.value === key ? "" : undefined,
        "data-disabled": item.disabled ? "" : undefined,
        "aria-disabled": item.disabled ? ("true" as const) : undefined,
        onPointermove: (event: PointerEvent) => {
          if (!item.disabled && event.currentTarget instanceof HTMLElement) roving.focus(event.currentTarget);
        },
        onClick: () => {
          if (item.disabled) return;
          item.onSelect?.();
          options.open.value = false;
        },
      };
    },
  };
}
