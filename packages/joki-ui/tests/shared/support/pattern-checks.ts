// The patterns joki-ui has today: dialog (Popover), menu with its menu button (Menu), listbox and combobox (Select),
// disclosure (Collapsible) and tabs (Tabs).
// Each checks roles, states and names, then drives the pattern's keys from the focused element.
//
// The design follows ui-sdk's pattern checker (https://github.com/vercel-labs/ui, packages/core/src/testing, at
// commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the Apache License,
// Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for a real browser.
import type { CheckPatternOptions } from "../check-pattern.ts";
import { byId, describe, ids, isDisabled, isEditable, isRtl, roleOf, tabStops, withRole } from "./pattern-dom.ts";
import {
  arrowsFor,
  checkNavigation,
  checkTabStop,
  checkTypeahead,
  controlsOf,
  currentItem,
  enter,
  expectStep,
  findWidget,
  isShown,
  orientationOf,
  popupOf,
  returnTo,
  type Arrows,
  type Composite,
  type PatternRun,
} from "./pattern-run.ts";

const MENU_ITEM_ROLES = ["menuitem", "menuitemcheckbox", "menuitemradio"] as const;

const isSelected = (el: Element) =>
  el.getAttribute("aria-selected") === "true" || el.getAttribute("aria-checked") === "true";

/** The popup's trigger: the first element outside it, in page order, whose `aria-controls` names it. */
function triggerOf(popup: Element): Element | undefined {
  return controlsOf(popup)[0];
}

/** Presses `key` on the focused trigger, and checks it opened the popup with focus inside. */
async function reopen(run: PatternRun, trigger: Element, key: string, role: string, source: string) {
  if (run.active !== trigger) return undefined;
  await run.press(key);
  const popup = popupOf(trigger, [role]);
  if (!isShown(popup)) {
    run.problem(trigger, `${key} should open its ${role} (APG ${source}).`);
    return undefined;
  }
  run.watch(popup);
  if (!popup.contains(run.active)) {
    run.problem(
      popup,
      `opened with ${key}, but focus stayed on ${describe(run.active)}; it moves into the ${role} (APG ${source}).`,
    );
  }
  return popup;
}

/** Escape closes the popup and returns focus to its trigger. Returns whether it closed. */
async function checkEscape(run: PatternRun, popup: Element, trigger: Element | undefined, source: string) {
  await run.press("Escape");
  const now = (popup.id && run.doc.getElementById(popup.id)) || popup;
  if (isShown(now)) {
    run.problem(popup, `Escape should close it (APG ${source}).`);
    return false;
  }
  if (trigger !== undefined && run.active !== trigger) {
    run.problem(
      trigger,
      `focus should return here when Escape closes ${describe(popup)}, but went to ${describe(run.active)} (APG ${source}).`,
    );
  }
  return true;
}

/**
 * Dialog: a name, focus inside once open, and Escape closing it back onto its trigger. A modal one, which has
 * `aria-modal="true"` or is a modal `<dialog>`, also keeps Tab and Shift+Tab inside. A non-modal one, like a popover
 * with role dialog, lets Tab move on, so Tab isn't pressed there.
 */
export async function dialog(run: PatternRun): Promise<void> {
  const source = "dialog";
  const popup = findWidget(run, ["dialog"]);
  if (!isShown(popup)) {
    run.problem(run.root, "has no open dialog; open it before checking the dialog pattern.");
    return;
  }
  run.watch(popup);
  run.requireName(popup, source);
  const inside = () => popup.contains(run.active);
  if (!inside()) {
    run.problem(
      popup,
      `is open, but focus is on ${describe(run.active)}; opening a dialog moves focus into it (APG ${source}).`,
    );
    return;
  }
  const modal =
    popup.getAttribute("aria-modal") === "true" || (popup instanceof HTMLDialogElement && popup.matches(":modal"));
  if (modal) {
    const stops = tabStops(popup).length;
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let press = 0; press <= stops; press++) {
        await run.press(key);
        if (!inside()) {
          run.problem(
            popup,
            `is modal, but ${key} moved focus out of it, to ${describe(run.active)}; it wraps inside (APG ${source}).`,
          );
          return;
        }
      }
    }
  }
  const trigger = triggerOf(popup);
  if ((await checkEscape(run, popup, trigger, source)) && trigger !== undefined) {
    await reopen(run, trigger, "Enter", "dialog", source);
  }
}

const menuItems = (popup: Element) => withRole(popup, MENU_ITEM_ROLES);

/**
 * Menu and menu button: the button's aria-haspopup and aria-expanded, items with their states, focus inside, arrows,
 * Home and End, typeahead, Escape back onto the button, Enter on the button opening it, and Enter on an item running
 * it and closing the menu. Enter runs the first enabled item's action.
 */
export async function menu(run: PatternRun): Promise<void> {
  const source = "menu";
  const popup = findWidget(run, ["menu"]);
  if (!isShown(popup)) {
    run.problem(run.root, "has no open menu; open it before checking the menu pattern.");
    return;
  }
  run.watch(popup);
  const trigger = triggerOf(popup);
  if (trigger !== undefined) {
    run.watch(trigger);
    if (!["menu", "true"].includes(trigger.getAttribute("aria-haspopup") ?? "")) {
      run.problem(trigger, `opens a menu, so it has aria-haspopup="menu" or "true" (APG menu button).`);
    }
    if (trigger.getAttribute("aria-expanded") !== "true") {
      run.problem(trigger, `has aria-expanded="true" while its menu is open (APG menu button).`);
    }
  }
  run.checkOwned(popup, MENU_ITEM_ROLES, source);
  const items = menuItems(popup);
  if (items.length === 0) run.problem(popup, "owns no menuitem; a menu's items have role menuitem (APG menu).");
  for (const item of items) {
    const role = roleOf(item);
    const states = role === "menuitemcheckbox" ? ["true", "false", "mixed"] : ["true", "false"];
    if (role !== "menuitem" && !states.includes(item.getAttribute("aria-checked") ?? "")) {
      run.problem(item, `has no aria-checked; a ${role} says whether it's checked (APG menu).`);
    }
  }
  checkMenuRadioGroups(run, popup);
  const composite: Composite = { container: popup, items: () => menuItems(popup), noun: "item", source };
  // Tab leaves a menu, so its items need no tab stop, but never more than one.
  checkTabStop(run, composite, false);
  if (!popup.contains(run.active)) {
    run.problem(
      popup,
      `is open, but focus is on ${describe(run.active)}; opening a menu moves focus into it (APG menu button).`,
    );
    return;
  }
  if (items.length === 0) return;
  const arrows = arrowsFor(orientationOf(popup), isRtl(popup));
  const start = currentItem(run, composite) ?? (await expectStep(run, composite, arrows.next, true));
  await checkNavigation(run, composite, arrows);
  await checkTypeahead(run, composite);
  await returnTo(run, composite, start, arrows);
  if (!(await checkEscape(run, popup, trigger, "menu button")) || trigger === undefined) return;
  if (trigger.getAttribute("aria-expanded") === "true") {
    run.problem(trigger, `still has aria-expanded="true" after its menu closed (APG menu button).`);
  }
  const reopened = await reopen(run, trigger, "Enter", "menu", "menu button");
  if (reopened === undefined) return;
  if (!(await checkMenuCheckboxSpace(run, reopened, trigger, arrows))) return;
  if (!(await checkMenuRadioSpace(run, reopened, trigger, arrows))) return;
  await checkEnterActivates(run, reopened, trigger, arrows);
}

function checkMenuRadioGroups(run: PatternRun, popup: Element) {
  const groups = new Map<Element, Element[]>();
  for (const item of withRole(popup, ["menuitemradio"])) {
    const owner = item.closest('[role="group"]');
    const group = owner !== null && popup.contains(owner) ? owner : popup;
    const list = groups.get(group);
    if (list === undefined) groups.set(group, [item]);
    else list.push(item);
  }
  for (const [group, radios] of groups) {
    const checked = radios.filter((radio) => radio.getAttribute("aria-checked") === "true");
    if (checked.length > 1) {
      run.problem(group, `has ${checked.length} checked menuitemradio items; one is checked at most (APG menu).`);
    }
  }
}

async function checkMenuCheckboxSpace(run: PatternRun, popup: Element, trigger: Element, arrows: Arrows) {
  const composite: Composite = { container: popup, items: () => menuItems(popup), noun: "item", source: "menu" };
  const item = composite.items().find((el) => roleOf(el) === "menuitemcheckbox" && !isDisabled(el));
  if (item === undefined) return true;
  await returnTo(run, composite, item, arrows);
  if (currentItem(run, composite) !== item) return isShown(popup);
  const before = item.getAttribute("aria-checked");
  await run.press("Space");
  if (!isShown(popup)) {
    if (run.active !== trigger) {
      run.problem(
        trigger,
        `focus should return here when Space closes the menu, but went to ${describe(run.active)} (APG menu button).`,
      );
    }
    return false;
  }
  if (item.getAttribute("aria-checked") === before) {
    run.problem(item, `Space should toggle aria-checked from "${before}" (APG menu).`);
  }
  return true;
}

async function checkMenuRadioSpace(run: PatternRun, popup: Element, trigger: Element, arrows: Arrows) {
  const composite: Composite = { container: popup, items: () => menuItems(popup), noun: "item", source: "menu" };
  const item = composite
    .items()
    .find((el) => roleOf(el) === "menuitemradio" && el.getAttribute("aria-checked") !== "true" && !isDisabled(el));
  if (item === undefined) return true;
  await returnTo(run, composite, item, arrows);
  if (currentItem(run, composite) !== item) return isShown(popup);
  await run.press("Space");
  if (!isShown(popup)) {
    if (run.active !== trigger) {
      run.problem(
        trigger,
        `focus should return here when Space closes the menu, but went to ${describe(run.active)} (APG menu button).`,
      );
    }
    return false;
  }
  if (item.getAttribute("aria-checked") !== "true") {
    run.problem(item, "Space should check the focused menuitemradio (APG menu).");
  }
  checkMenuRadioGroups(run, popup);
  return true;
}

// Enter on a plain item runs it and closes the menu with focus back on the button.
async function checkEnterActivates(run: PatternRun, popup: Element, trigger: Element, arrows: Arrows) {
  const composite: Composite = { container: popup, items: () => menuItems(popup), noun: "item", source: "menu" };
  const item = composite
    .items()
    .find((el) => roleOf(el) === "menuitem" && !el.hasAttribute("aria-haspopup") && !isDisabled(el));
  if (item === undefined) return;
  await returnTo(run, composite, item, arrows);
  if (currentItem(run, composite) !== item) return;
  await run.press("Enter");
  if (isShown(popup)) {
    run.problem(item, "Enter should run the item and close the menu (APG menu).");
    return;
  }
  if (run.active !== trigger) {
    run.problem(
      trigger,
      `focus should return here when an item's Enter closes the menu, but went to ${describe(run.active)} (APG menu button).`,
    );
  }
}

/**
 * Listbox: a name, options with aria-selected, one selected unless multiselectable, one tab stop, arrows, Home and
 * End, Space selecting, and typeahead. A combobox's listbox needs no tab stop of its own, and choosing there closes
 * it, so Space isn't pressed; typeahead isn't checked while focus is in a text field, which takes the letters.
 */
export async function listbox(run: PatternRun): Promise<void> {
  const source = "listbox";
  const box = findWidget(run, ["listbox"]);
  if (box === undefined) {
    run.problem(run.root, "has no element with role listbox, so it isn't a listbox.");
    return;
  }
  run.watch(box);
  run.requireName(box, source);
  run.checkOwned(box, ["option"], source);
  const multiple = box.getAttribute("aria-multiselectable") === "true";
  const options = withRole(box, ["option"]);
  if (options.length === 0) run.problem(box, "owns no option; a listbox's items have role option (APG listbox).");
  for (const option of options) {
    if (!option.hasAttribute("aria-selected") && !(multiple && option.hasAttribute("aria-checked"))) {
      run.problem(
        option,
        `has no aria-selected; a selectable option says whether it's selected, "true" or "false" (APG listbox).`,
      );
    }
  }
  const selected = options.filter(isSelected);
  if (!multiple && selected.length > 1) {
    run.problem(box, `has ${selected.length} selected options without aria-multiselectable="true" (APG listbox).`);
  }
  const composite: Composite = { container: box, items: () => withRole(box, ["option"]), noun: "option", source };
  const inPopup = controlsOf(box).some((el) => roleOf(el) === "combobox");
  checkTabStop(run, composite, !inPopup);
  if (options.length < 2) return;
  const arrows = arrowsFor(orientationOf(box), isRtl(box));
  await enter(run, composite);
  const start = await checkNavigation(run, composite, arrows);
  const readOnly = box.getAttribute("aria-readonly") === "true" || isDisabled(box);
  if (!readOnly && !inPopup) await checkSpaceSelects(run, composite, arrows);
  if (!isEditable(run.active)) await checkTypeahead(run, composite);
  await returnTo(run, composite, start, arrows);
}

// Space selects the focused option when selection doesn't follow focus already.
async function checkSpaceSelects(run: PatternRun, composite: Composite, arrows: Arrows) {
  let option = currentItem(run, composite);
  if (option !== undefined && (isSelected(option) || isDisabled(option))) {
    await run.press(arrows.next);
    option = currentItem(run, composite);
  }
  if (option === undefined || isSelected(option) || isDisabled(option)) return;
  await run.press("Space");
  if (!isSelected(option)) run.problem(option, "Space should select the focused option (APG listbox).");
}

/**
 * Combobox: a name, aria-expanded, a tab stop, ArrowDown opening its popup, and with a listbox popup DOM focus staying
 * on the combobox while ArrowDown and ArrowUp move the active option that aria-activedescendant names, then Escape
 * closing the popup. A combobox that sits inside the popup it filters closes with it, so focus then goes back to the
 * control that opened that popup. A combobox whose listbox is always shown (`alwaysExpanded`) is expanded from the
 * start, and stays so after Escape, with focus on it.
 */
export async function combobox(run: PatternRun, options: CheckPatternOptions): Promise<void> {
  const source = "combobox";
  const box = findWidget(run, ["combobox"]);
  if (box === undefined) {
    run.problem(run.root, "has no element with role combobox, so it isn't a combobox.");
    return;
  }
  run.requireName(box, source);
  const expanded = () => box.getAttribute("aria-expanded") === "true";
  if (!["true", "false"].includes(box.getAttribute("aria-expanded") ?? "")) {
    run.problem(
      box,
      `has no aria-expanded; a combobox says whether its popup is open, "true" or "false" (APG combobox).`,
    );
  }
  if (!tabStops(box).includes(box)) run.problem(box, "isn't a tab stop; a combobox takes Tab (APG combobox).");
  if (options.alwaysExpanded === true && !expanded()) {
    run.problem(box, 'shows its listbox always, so it has aria-expanded="true" from the start (APG combobox).');
  }
  if (run.active !== box) await run.focus(box);
  if (!expanded()) await run.press("ArrowDown");
  if (!expanded()) {
    run.problem(box, 'ArrowDown should open its popup, with aria-expanded="true" (APG combobox).');
    return;
  }
  const popup = popupOf(box, ["listbox", "grid", "tree", "dialog"]);
  if (!isShown(popup)) {
    run.problem(box, "is expanded, but its aria-controls names no open listbox, grid, tree or dialog (APG combobox).");
    return;
  }
  run.watch(popup);
  const kind = roleOf(popup);
  if (kind !== "listbox" && box.getAttribute("aria-haspopup") !== kind) {
    run.problem(
      box,
      `controls a ${kind}, so it has aria-haspopup="${kind}"; only a listbox popup goes without it (APG combobox).`,
    );
  }
  if (kind === "listbox") await checkActiveOption(run, box, popup);
  // The control that opened the popup the combobox sits in, if it sits in one.
  const opener = controlsOf(popup).find((el) => el !== box && !el.contains(box) && roleOf(el) !== "combobox");
  await run.press("Escape");
  if (options.alwaysExpanded === true) {
    if (!expanded() || !isShown(popup)) {
      run.problem(box, 'shows its listbox always, so Escape leaves it shown, with aria-expanded="true" (APG combobox).');
    }
  } else if (box.isConnected && expanded()) {
    run.problem(box, "Escape should close its popup (APG combobox).");
  }
  const expected = box.isConnected ? box : opener;
  if (expected !== undefined && run.active !== expected) {
    run.problem(
      expected,
      `focus should be here once Escape closes the popup, but went to ${describe(run.active)} (APG combobox).`,
    );
  }
}

// With a listbox popup, DOM focus stays on the combobox while ArrowDown and ArrowUp move the active option, which
// aria-activedescendant names.
async function checkActiveOption(run: PatternRun, box: Element, popup: Element) {
  const composite: Composite = {
    container: popup,
    items: () => withRole(popup, ["option"]),
    noun: "option",
    source: "combobox",
  };
  if (composite.items().length === 0) return;
  const stays = (key: string) => {
    if (run.active === box) return true;
    run.problem(
      box,
      `${key} moved DOM focus to ${describe(run.active)}; it stays on the combobox, with aria-activedescendant naming the option (APG combobox).`,
    );
    return false;
  };
  if (!stays("opening the popup")) return;
  if (currentItem(run, composite) === undefined) {
    await run.press("ArrowDown");
    if (!stays("ArrowDown")) return;
  }
  if (currentItem(run, composite) === undefined) {
    run.problem(box, "ArrowDown should make an option active, with aria-activedescendant (APG combobox).");
    return;
  }
  await expectStep(run, composite, "ArrowDown", true);
  if (!stays("ArrowDown")) return;
  await expectStep(run, composite, "ArrowUp", false);
  stays("ArrowUp");
}

/** A `<details>` element's control: its first `<summary>` child. */
function isDetailsSummary(el: Element): el is HTMLElement {
  const details = el.parentElement;
  return details instanceof HTMLDetailsElement && details.querySelector(":scope > summary") === el;
}

/** Whether a disclosure's content is shown: its `aria-expanded`, or for a `<summary>`, its `<details>`'s `open`. */
function expandedOf(button: Element): string | null {
  if (isDetailsSummary(button) && !button.hasAttribute("aria-expanded")) {
    return String((button.parentElement as HTMLDetailsElement).open);
  }
  return button.getAttribute("aria-expanded");
}

/** The content a disclosure shows and hides: what its `aria-controls` names, or the rest of its `<details>`. */
function disclosedBy(button: Element): Element[] {
  const named = ids(button, "aria-controls").flatMap((id) => byId(button, id) ?? []);
  if (named.length > 0 || !isDetailsSummary(button)) return named;
  return [...button.parentElement!.children].filter((el) => el !== button);
}

/**
 * Disclosure: a button with a name that says whether its content is shown, with `aria-expanded` or as the summary of
 * a `<details>`, whose browser state carries it; Enter and then Space each toggle the content, shown or hidden as the
 * state says, with focus staying on the button. A disabled button isn't pressed.
 */
export async function disclosure(run: PatternRun): Promise<void> {
  const source = "disclosure";
  const buttons = [run.root, ...withRole(run.root, ["button"])].filter(
    (el) => roleOf(el) === "button" && (el.hasAttribute("aria-expanded") || isDetailsSummary(el)),
  );
  if (buttons.length === 0) {
    run.problem(run.root, "has no disclosure button: a button with aria-expanded, or the summary of a details.");
    return;
  }
  for (const button of buttons) {
    run.requireName(button, source);
    if (!["true", "false"].includes(expandedOf(button) ?? "")) {
      run.problem(button, `has no aria-expanded; a disclosure button says whether its content is shown (APG ${source}).`);
      continue;
    }
    if (isDisabled(button)) continue;
    if (!tabStops(button).includes(button)) {
      run.problem(button, `isn't a tab stop; a disclosure button takes Tab (APG ${source}).`);
      continue;
    }
    await run.focus(button);
    for (const key of ["Enter", "Space"]) {
      const before = expandedOf(button);
      await run.press(key);
      const after = expandedOf(button);
      if (after === before) {
        run.problem(button, `${key} should show or hide its content and flip aria-expanded (APG ${source}).`);
        continue;
      }
      if (run.active !== button) {
        run.problem(button, `focus should stay here after ${key}, but went to ${describe(run.active)} (APG ${source}).`);
      }
      for (const content of disclosedBy(button)) {
        if (isShown(content) !== (after === "true")) {
          const now = after === "true" ? "expanded, but its content is hidden" : "collapsed, but its content shows";
          run.problem(content, `after ${key}, its button is ${now} (APG ${source}).`);
        }
      }
    }
  }
}

/**
 * Tabs: a tab list with tabs that say whether they're selected, one selected, each naming its panel with
 * aria-controls, the selected tab's panel shown and the others hidden, panels with a name, one tab stop on the
 * selected tab, arrows by `aria-orientation`, Home and End, then Enter and Space selecting the focused tab whether or
 * not selection follows focus.
 */
export async function tabs(run: PatternRun): Promise<void> {
  const source = "tabs";
  const list = findWidget(run, ["tablist"]);
  if (list === undefined) {
    run.problem(run.root, "has no element with role tablist, so it isn't a tab list.");
    return;
  }
  run.watch(list);
  run.checkOwned(list, ["tab"], source);
  const composite: Composite = { container: list, items: () => withRole(list, ["tab"]), noun: "tab", source };
  const items = composite.items();
  if (items.length === 0) run.problem(list, "owns no tab; a tab list's items have role tab (APG tabs).");
  for (const tab of items) {
    if (!["true", "false"].includes(tab.getAttribute("aria-selected") ?? "")) {
      run.problem(tab, `has no aria-selected; a tab says whether it's selected, "true" or "false" (APG tabs).`);
    }
    checkTabPanel(run, tab);
  }
  const selected = items.filter(isSelected);
  if (selected.length !== 1) {
    run.problem(list, `has ${selected.length} selected tabs; a tab list has one (APG tabs).`);
  }
  checkTabStop(run, composite, true);
  if (items.length < 2) return;
  const arrows = arrowsFor(orientationOf(list), isRtl(list));
  const start = await enter(run, composite);
  if (selected.length === 1 && start !== selected[0]) {
    run.problem(
      selected[0],
      `Tab into the tab list should land on the selected tab, but landed on ${describe(start)} (APG tabs).`,
    );
  }
  await checkNavigation(run, composite, arrows);
  for (const key of ["Enter", "Space"]) await checkTabActivates(run, composite, arrows, key);
  await returnTo(run, composite, start, arrows);
  if (start !== undefined && !isSelected(start)) await run.press("Enter");
}

// The panel a tab's aria-controls names: there, shown while the tab is selected and hidden otherwise. A shown panel
// has a name; a hidden one has none to compute, so its name is checked once its tab is selected.
function checkTabPanel(run: PatternRun, tab: Element) {
  const panel = popupOf(tab, ["tabpanel"]);
  if (panel === undefined) {
    run.problem(tab, "has no aria-controls naming a tabpanel; a tab names the panel it shows (APG tabs).");
    return;
  }
  if (isShown(panel)) run.requireName(panel, "tabs");
  if (isSelected(tab) && !isShown(panel)) {
    run.problem(panel, `is hidden, but its tab ${describe(tab)} is selected (APG tabs).`);
  }
  if (!isSelected(tab) && isShown(panel)) {
    run.problem(panel, `is shown, but its tab ${describe(tab)} isn't selected (APG tabs).`);
  }
}

// `key` on a focused tab that isn't selected selects it and shows its panel.
async function checkTabActivates(run: PatternRun, composite: Composite, arrows: Arrows, key: string) {
  const target = composite.items().find((tab) => !isSelected(tab) && !isDisabled(tab));
  await returnTo(run, composite, target, arrows);
  if (target === undefined || currentItem(run, composite) !== target || isSelected(target)) return;
  await run.press(key);
  if (!isSelected(target)) {
    run.problem(target, `${key} should select the focused tab (APG tabs).`);
    return;
  }
  checkTabPanel(run, target);
}

/** Native accordion headers are disclosures and keep the browser's normal Tab order. */
export async function accordion(run: PatternRun): Promise<void> {
  const headers = run.root.querySelectorAll("details > summary:first-child");
  if (headers.length < 2) run.problem(run.root, "expected grouped disclosures (APG accordion).");
  await disclosure(run);
}
