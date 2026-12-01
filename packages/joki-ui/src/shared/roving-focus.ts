/* Arrow keys, Home and End between the items of a group, as the WAI-ARIA practices ask of menus,
   listboxes, tabs, toolbars and radio groups.

   The key mapping (`rovingStep`), the index arithmetic (`moveIndex`) and the tab stop rule
   (`tabStopIndex`) follow the design of ui-sdk's roving focus and collection helpers
   (https://github.com/vercel-labs/ui, packages/core/src/foundation/focus, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

/** Which arrows move between items: Up and Down, Left and Right, or all four like native radios. */
export type RovingOrientation = "horizontal" | "vertical" | "both";

/** How far a key moves: one item forward or back, or to the first or the last item. */
export type RovingStep = 1 | -1 | "first" | "last";

/**
 * The step a key asks for, or `undefined` for a key the group leaves alone, such as an arrow along
 * the other axis. Right to left, Left and Right swap, so ArrowLeft moves forward. With `"both"`,
 * Down and the inline end move forward.
 */
export function rovingStep(key: string, orientation: RovingOrientation, rtl: boolean): RovingStep | undefined {
  if (key === "Home") return "first";
  if (key === "End") return "last";
  const inlineForward = rtl ? "ArrowLeft" : "ArrowRight";
  const inlineBackward = rtl ? "ArrowRight" : "ArrowLeft";
  const vertical = orientation !== "horizontal";
  const horizontal = orientation !== "vertical";
  if ((vertical && key === "ArrowDown") || (horizontal && key === inlineForward)) return 1;
  if ((vertical && key === "ArrowUp") || (horizontal && key === inlineBackward)) return -1;
  return undefined;
}

/**
 * The index a step lands on among `count` items. From no item (`index` -1), a step forward lands on
 * the first item and a step back on the last. Past either end, the step wraps with `loop` and stops
 * at the end without it. Returns -1 when there are no items.
 */
export function moveIndex(index: number, step: RovingStep, count: number, loop: boolean): number {
  if (count === 0) return -1;
  if (step === "first") return 0;
  if (step === "last") return count - 1;
  if (index < 0) return step === 1 ? 0 : count - 1;
  const next = index + step;
  return loop ? (next + count) % count : Math.min(Math.max(next, 0), count - 1);
}

/** The item a step moves to from `current` among `items`, which holds only the items that can take it. */
export function rovingTarget<Item>(
  items: readonly Item[],
  current: Item | undefined,
  step: RovingStep,
  loop: boolean,
): Item | undefined {
  const index = current === undefined ? -1 : items.indexOf(current);
  return items[moveIndex(index, step, items.length, loop)];
}

/** An item of a group, as the tab stop rule sees it. */
export interface RovingCandidate {
  readonly disabled: boolean;
  /** Whether it is selected, checked or pressed, so Tab lands on it first. */
  readonly preferred?: boolean;
}

/**
 * The index of the item that holds the group's one tab stop: the item focused last (`remembered`)
 * when it is enabled, else the first preferred enabled item, else the first enabled item. -1 when
 * every item is disabled.
 */
export function tabStopIndex(items: readonly RovingCandidate[], remembered = -1): number {
  if (items[remembered]?.disabled === false) return remembered;
  const preferred = items.findIndex((item) => !item.disabled && item.preferred === true);
  return preferred !== -1 ? preferred : items.findIndex((item) => !item.disabled);
}

/** Whether an element is laid out right to left, from its computed `direction`. */
export function isRightToLeft(element: Element | null | undefined): boolean {
  return element instanceof Element && getComputedStyle(element).direction === "rtl";
}

export interface RovingFocusOptions {
  /** The group's items, in document order. */
  readonly items: () => readonly HTMLElement[];
  /** Whether an item is skipped. Defaults to items with `aria-disabled="true"` or a `disabled` attribute. */
  readonly disabled?: (item: HTMLElement) => boolean;
  /** Defaults to `"vertical"`. */
  readonly orientation?: () => RovingOrientation;
  /** Whether a step past either end wraps around. Defaults to `false`. */
  readonly loop?: () => boolean;
}

const isDisabledItem = (item: HTMLElement) =>
  item.getAttribute("aria-disabled") === "true" || item.hasAttribute("disabled");

/** Moves DOM focus between the enabled items of a group for arrow keys, Home and End. */
export function createRovingFocus(options: RovingFocusOptions) {
  const isDisabled = options.disabled ?? isDisabledItem;

  function enabled(): HTMLElement[] {
    return options.items().filter((item) => !isDisabled(item));
  }

  function focus(item: HTMLElement | undefined): void {
    item?.focus({ preventScroll: true });
  }

  return {
    enabled,
    focus,
    focusFirst: () => focus(enabled()[0]),
    focusLast: () => focus(enabled().at(-1)),
    /**
     * Handles a key pressed while focus is on `from` (an item, or the group's container), and says
     * whether the key was the group's. Right to left is read from `from`.
     */
    keydown(event: KeyboardEvent, from: Element | null): boolean {
      const step = rovingStep(event.key, options.orientation?.() ?? "vertical", isRightToLeft(from));
      if (step === undefined) return false;
      event.preventDefault();
      const items = enabled();
      const current = items.find((item) => item === from);
      focus(rovingTarget(items, current, step, options.loop?.() ?? false));
      return true;
    },
  };
}

export type RovingFocus = ReturnType<typeof createRovingFocus>;
