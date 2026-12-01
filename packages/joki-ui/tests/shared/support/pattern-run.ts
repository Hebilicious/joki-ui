// What every pattern check shares: the problems found so far, keys pressed the way a person presses them and checked
// after each one, and moving through a composite widget's items: one tab stop, arrows, Home and End, and typeahead.
//
// The design follows ui-sdk's pattern checker (https://github.com/vercel-labs/ui, packages/core/src/testing, at
// commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the Apache License,
// Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for a real browser.
import { userEvent } from "vite-plus/test/browser";

import {
  accessibleName,
  byId,
  danglingReferences,
  describe,
  ids,
  isDisabled,
  isGone,
  isUnreachable,
  roleOf,
  tabStops,
  withRole,
} from "./pattern-dom.ts";

/** Thrown to stop pressing keys once the rest would mean nothing, like after focus falls to the body. */
export class StopPressing extends Error {
  constructor() {
    super("checkPattern stopped pressing keys.");
  }
}

/** A key as the checks name it: a key name, a letter, `Space`, or `Shift+Tab`. */
export type Key = string;

/** Userevent's keyboard syntax for a key name. */
function keyboardText(key: Key): string {
  if (key === "Shift+Tab") return "{Shift>}{Tab}{/Shift}";
  if (key === "Space") return " ";
  return key.length === 1 ? key : `{${key}}`;
}

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Waits for what a component schedules after an event: Vue's microtask flush, a macrotask, then two frames, the
 * latest a component here waits before it moves focus. It waits for the event loop, not for a length of time.
 */
export async function settle(): Promise<void> {
  await Promise.resolve();
  await new Promise<void>((resolve) => setTimeout(resolve));
  await frame();
  await frame();
}

export class PatternRun {
  readonly problems = new Set<string>();
  /** Where id references are checked after every key: the root, and popups that render elsewhere. */
  private readonly watched = new Set<Element>();
  readonly doc: Document;

  constructor(readonly root: Element) {
    this.doc = root.ownerDocument;
    this.watched.add(root);
  }

  /** Records a problem with an element, once. */
  problem(el: Element | null | undefined, rule: string): void {
    this.problems.add(`${describe(el)}: ${rule}`);
  }

  /** Checks id references in a popup that renders outside the root too. */
  watch(el: Element): void {
    this.watched.add(el);
  }

  get active(): Element | null {
    return this.doc.activeElement;
  }

  checkReferences(): void {
    for (const scope of this.watched) {
      for (const { el, attribute, id } of danglingReferences(scope)) {
        this.problem(
          el,
          `${attribute} names "${id}", which isn't in the page; an id reference names an element (ARIA).`,
        );
      }
    }
  }

  /** Presses a key on the focused element, then checks focus didn't fall to the body or into hidden content. */
  async press(key: Key): Promise<void> {
    const before = this.active;
    await userEvent.keyboard(keyboardText(key));
    await settle();
    const after = this.active;
    if (after === null || after === this.doc.body || after === this.doc.documentElement) {
      this.problem(before, `after ${key}, focus fell to the body; a key never loses focus (APG: keyboard interface).`);
      throw new StopPressing();
    }
    if (isUnreachable(after)) {
      this.problem(
        after,
        `after ${key}, focus is in aria-hidden or inert content, where a screen reader can't follow.`,
      );
    }
    this.checkReferences();
  }

  /** Focuses an element, as Tab or a script would, and waits for what that schedules. */
  async focus(el: Element): Promise<void> {
    if (el instanceof HTMLElement) el.focus();
    await settle();
    if (this.active !== el) {
      this.problem(el, "can't take focus.");
      throw new StopPressing();
    }
  }

  requireName(el: Element, source: string): void {
    if (accessibleName(el) === "") {
      this.problem(el, `has no accessible name; give it aria-label or aria-labelledby (APG ${source}).`);
    }
  }

  /** Flags widgets inside a composite that it can't own, like a button in a listbox. */
  checkOwned(container: Element, allowed: readonly string[], source: string): void {
    for (const el of container.querySelectorAll("*")) {
      const role = roleOf(el);
      if (!WIDGET_ROLES.has(role) || allowed.includes(role) || isGone(el) || isUnreachable(el)) continue;
      this.problem(
        el,
        `is a ${role} inside a ${roleOf(container)}, which owns only ${allowed.join(" and ")} elements (APG ${source}).`,
      );
    }
  }
}

// Widget roles a composite may not hold besides its own items.
const WIDGET_ROLES = new Set([
  "button",
  "checkbox",
  "combobox",
  "gridcell",
  "link",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
  "radio",
  "searchbox",
  "slider",
  "switch",
  "tab",
  "textbox",
  "treeitem",
]);

/** The orientation assistive technology reads, from `aria-orientation` or the role's default. */
export function orientationOf(el: Element): "horizontal" | "vertical" {
  const aria = el.getAttribute("aria-orientation");
  if (aria === "horizontal" || aria === "vertical") return aria;
  return ["menubar", "tablist", "toolbar", "slider"].includes(roleOf(el)) ? "horizontal" : "vertical";
}

export interface Arrows {
  readonly next: Key;
  readonly previous: Key;
}

/** The arrows that move forward and back along an orientation. Horizontal ones swap right to left. */
export function arrowsFor(orientation: "horizontal" | "vertical", rtl: boolean): Arrows {
  if (orientation === "vertical") return { next: "ArrowDown", previous: "ArrowUp" };
  return rtl ? { next: "ArrowLeft", previous: "ArrowRight" } : { next: "ArrowRight", previous: "ArrowLeft" };
}

/** The element outside a popup whose `aria-controls` names it. */
export function controlsOf(popup: Element): Element[] {
  if (!popup.id) return [];
  const root = popup.getRootNode();
  if (!(root instanceof Document || root instanceof ShadowRoot)) return [];
  return [...root.querySelectorAll("[aria-controls]")].filter(
    (el) => !popup.contains(el) && ids(el, "aria-controls").includes(popup.id),
  );
}

/** The popup with one of `roles` that an element's `aria-controls` names. */
export function popupOf(el: Element, roles: readonly string[]): Element | undefined {
  return ids(el, "aria-controls")
    .map((id) => byId(el, id))
    .find((popup): popup is Element => popup !== null && roles.includes(roleOf(popup)));
}

/** Whether a popup is open: rendered and shown. */
export function isShown(el: Element | null | undefined): el is Element {
  return el !== null && el !== undefined && !isGone(el);
}

/** The pattern's element: the root, one inside it, or a popup the root or a part of it controls. */
export function findWidget(run: PatternRun, roles: readonly string[]): Element | undefined {
  const { root } = run;
  if (roles.includes(roleOf(root))) return root;
  const inside = withRole(root, roles)[0];
  if (inside !== undefined) return inside;
  for (const el of [root, ...root.querySelectorAll("[aria-controls]")]) {
    const popup = popupOf(el, roles);
    if (popup !== undefined) return popup;
  }
  return undefined;
}

/** A composite widget: its container, its items as they are now, and how problems name them. */
export interface Composite {
  readonly container: Element;
  readonly items: () => Element[];
  /** What an item is called in a problem, like "option". */
  readonly noun: string;
  /** The APG pattern a problem cites, like "listbox". */
  readonly source: string;
}

/** The item that has focus: the focused one, or the one `aria-activedescendant` names. */
export function currentItem(run: PatternRun, composite: Composite): Element | undefined {
  const active = run.active;
  const items = composite.items();
  const descendant = active?.getAttribute("aria-activedescendant");
  if (descendant) return items.find((item) => item.id === descendant);
  if (active === null) return undefined;
  return items.find((item) => item === active) ?? items.filter((item) => item.contains(active)).at(-1);
}

// The items from `start` one way up to the first enabled one; disabled items on the way count too, since some
// patterns keep them focusable.
function scan(items: readonly Element[], start: number, step: 1 | -1): { passed: Element[]; reached: boolean } {
  const passed: Element[] = [];
  for (let index = start; index >= 0 && index < items.length; index += step) {
    const item = items[index]!;
    passed.push(item);
    if (!isDisabled(item)) return { passed, reached: true };
  }
  return { passed, reached: false };
}

/**
 * Where a key may move focus from `index`: the next enabled item one way, and past the end, the first item from the
 * other end when it wraps, the same item when it doesn't, or either when the pattern leaves it open.
 */
function stepTargets(items: readonly Element[], index: number, forward: boolean, wraps: boolean | undefined) {
  const step = forward ? 1 : -1;
  const ahead = scan(items, index + step, step);
  if (ahead.reached) return ahead.passed;
  const around = scan(items, forward ? 0 : items.length - 1, step).passed;
  const stays = [items[index]!, ...ahead.passed];
  if (wraps === true) return [...ahead.passed, ...around];
  if (wraps === false) return stays;
  return [...stays, ...around];
}

/** A composite has one tab stop, or none when Tab never reaches it, like a popup's list. */
export function checkTabStop(run: PatternRun, composite: Composite, required: boolean): void {
  const { container, noun, source } = composite;
  const stops = tabStops(container);
  if (stops.length > 1) {
    run.problem(
      container,
      `has ${stops.length} tab stops (${stops.map(describe).join(", ")}); a composite has one, and arrows move within it (APG ${source}).`,
    );
  } else if (stops.length === 0 && required) {
    run.problem(
      container,
      `has no tab stop; one ${noun} takes Tab, or the ${roleOf(container)} itself with aria-activedescendant (APG ${source}).`,
    );
  }
}

/** Focuses the composite's tab stop, as Tab would, unless focus is in it already, and returns the focused item. */
export async function enter(run: PatternRun, composite: Composite): Promise<Element | undefined> {
  const current = currentItem(run, composite);
  if (current !== undefined) return current;
  const stop = tabStops(composite.container)[0] ?? composite.items().find((item) => !isDisabled(item));
  if (stop === undefined) throw new StopPressing();
  await run.focus(stop);
  return currentItem(run, composite);
}

/** Presses a key and checks focus moved to one of `allowed`, which `expected` describes. */
async function expectMove(
  run: PatternRun,
  composite: Composite,
  key: Key,
  allowed: readonly Element[],
  expected: string,
): Promise<Element> {
  const from = currentItem(run, composite);
  await run.press(key);
  const to = currentItem(run, composite);
  if (to !== undefined && allowed.includes(to)) return to;
  const outcome =
    to === undefined
      ? `focus went to ${describe(run.active)}, outside the ${composite.noun}s`
      : to === from
        ? "focus stayed"
        : `focus went to ${describe(to)}`;
  run.problem(
    from ?? composite.container,
    `${key} should move focus to ${expected}, ${describe(allowed[0])}, but ${outcome} (APG ${composite.source}).`,
  );
  // Every later key would start from outside the composite.
  if (to === undefined) throw new StopPressing();
  return to;
}

/** Presses a key that moves one item forward or back, and checks it did. */
export async function expectStep(
  run: PatternRun,
  composite: Composite,
  key: Key,
  forward: boolean,
  wraps?: boolean,
): Promise<Element> {
  const items = composite.items();
  const from = currentItem(run, composite);
  const index = from === undefined ? -1 : items.indexOf(from);
  const allowed = index < 0 ? scan(items, 0, 1).passed : stepTargets(items, index, forward, wraps);
  const expected =
    index < 0 ? `the first ${composite.noun}` : `the ${forward ? "next" : "previous"} ${composite.noun}`;
  return expectMove(run, composite, key, allowed, expected);
}

/**
 * Checks the arrows and Home and End: from the item that has focus one forward, so Home has somewhere to go, to the
 * first, forward and back, to the last, then past the end and back. Returns the item focus started on, for `returnTo`.
 */
export async function checkNavigation(
  run: PatternRun,
  composite: Composite,
  arrows: Arrows,
  wraps?: boolean,
): Promise<Element | undefined> {
  const start = currentItem(run, composite);
  if (composite.items().length < 2) return start;
  const jump = (key: "Home" | "End") => {
    const all = composite.items();
    const allowed = key === "Home" ? scan(all, 0, 1).passed : scan(all, all.length - 1, -1).passed;
    return expectMove(run, composite, key, allowed, `the ${key === "Home" ? "first" : "last"} ${composite.noun}`);
  };
  await expectStep(run, composite, arrows.next, true, wraps);
  await jump("Home");
  await expectStep(run, composite, arrows.next, true, wraps);
  await expectStep(run, composite, arrows.previous, false, wraps);
  await jump("End");
  await expectStep(run, composite, arrows.next, true, wraps);
  await expectStep(run, composite, arrows.previous, false, wraps);
  return start;
}

/** Moves focus back to `target` with the arrows, which also puts back a selection that follows focus. */
export async function returnTo(
  run: PatternRun,
  composite: Composite,
  target: Element | undefined,
  arrows: Arrows,
): Promise<void> {
  if (target === undefined) return;
  for (let guard = composite.items().length * 2; guard > 0; guard--) {
    const items = composite.items();
    const current = currentItem(run, composite);
    if (current === undefined || current === target || !items.includes(target)) return;
    await run.press(items.indexOf(target) > items.indexOf(current) ? arrows.next : arrows.previous);
  }
}

const initialOf = (el: Element) => accessibleName(el).charAt(0).toLowerCase();

/** Types the first letter of an item's name that only that item starts with, and checks focus moved to it. */
export async function checkTypeahead(run: PatternRun, composite: Composite): Promise<void> {
  const items = composite.items();
  const initials = new Map(items.map((item) => [item, initialOf(item)]));
  const from = currentItem(run, composite);
  const target = items.find((item) => {
    const initial = initials.get(item)!;
    return (
      item !== from &&
      !isDisabled(item) &&
      /^[a-z0-9]$/.test(initial) &&
      [...initials.values()].filter((other) => other === initial).length === 1
    );
  });
  if (target === undefined) return;
  const letter = initials.get(target)!;
  await run.press(letter);
  if (currentItem(run, composite) === target) return;
  run.problem(
    from ?? composite.container,
    `typing "${letter}" should move focus to ${describe(target)}, the ${composite.noun} whose name starts with it (APG ${composite.source}: type-ahead).`,
  );
}
