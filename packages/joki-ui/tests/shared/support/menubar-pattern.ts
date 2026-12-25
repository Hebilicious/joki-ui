/* WAI-ARIA APG menubar pattern check: owns menuitems, aria-expanded on menu openers, one tab stop,
   orientation/RTL-aware arrows with Home/End and wrapping, typeahead, across-arrow opening a menu
   with focus inside, and Escape closing back to the trigger.

   Follows the design of ui-sdk's menubar check (https://github.com/vercel-labs/ui,
   packages/core/src/testing/pattern-lists.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { describe, isDisabled, isRtl, withRole } from "./pattern-dom.ts";
import {
  arrowsFor,
  checkNavigation,
  checkTabStop,
  checkTypeahead,
  enter,
  findWidget,
  isShown,
  orientationOf,
  popupOf,
  returnTo,
  type Composite,
  type PatternRun,
} from "./pattern-run.ts";

const MENU_ITEM_ROLES = ["menuitem", "menuitemcheckbox", "menuitemradio"] as const;

function ownItems(bar: Element): Element[] {
  return withRole(bar, MENU_ITEM_ROLES).filter((el) => el.closest('[role="menubar"], [role="menu"]') === bar);
}

async function checkSubmenu(run: PatternRun, item: Element, key: string): Promise<void> {
  if (run.active !== item) return;
  await run.press(key);
  const popup = popupOf(item, ["menu"]);
  if (!isShown(popup) || item.getAttribute("aria-expanded") !== "true") {
    run.problem(item, `${key} should open its menu, with aria-expanded="true" (APG menubar).`);
    return;
  }
  run.watch(popup);
  if (!popup.contains(run.active)) {
    run.problem(
      popup,
      `opened, but focus stayed on ${describe(run.active)}; it moves into the menu (APG menubar).`,
    );
  }
  await run.press("Escape");
  const now = (popup.id && run.doc.getElementById(popup.id)) || popup;
  if (isShown(now)) {
    run.problem(popup, "Escape should close it (APG menubar).");
  } else if (item.getAttribute("aria-expanded") === "true") {
    run.problem(item, `still has aria-expanded="true" after Escape closed its menu (APG menubar).`);
  } else if (run.active !== item) {
    run.problem(
      item,
      `Escape closed its menu, but focus went to ${describe(run.active)}, not back to it (APG menubar).`,
    );
  }
}

export async function menubar(run: PatternRun): Promise<void> {
  const source = "menubar";
  const bar = findWidget(run, ["menubar"]);
  if (bar === undefined) {
    run.problem(run.root, "has no element with role menubar, so it isn't a menubar.");
    return;
  }
  run.watch(bar);
  run.checkOwned(bar, MENU_ITEM_ROLES, source);
  const items = ownItems(bar);
  if (items.length === 0) {
    run.problem(bar, "owns no menuitem; a menubar's items have role menuitem (APG menubar).");
  }
  for (const item of items) {
    if (item.hasAttribute("aria-haspopup") && !["true", "false"].includes(item.getAttribute("aria-expanded") ?? "")) {
      run.problem(item, `opens a menu but has no aria-expanded, "true" or "false" (APG menubar).`);
    }
  }
  const composite: Composite = { container: bar, items: () => ownItems(bar), noun: "item", source };
  const orientation = orientationOf(bar);
  const arrows = arrowsFor(orientation, isRtl(bar));
  checkTabStop(run, composite, true);
  if (items.length < 2) return;
  const start = await enter(run, composite);
  await checkNavigation(run, composite, arrows, true);
  await checkTypeahead(run, composite);
  const opener = composite.items().find((item) => item.hasAttribute("aria-haspopup") && !isDisabled(item));
  if (opener !== undefined) {
    await returnTo(run, composite, opener, arrows);
    const openKey = orientation === "vertical" ? arrowsFor("horizontal", isRtl(bar)).next : "ArrowDown";
    await checkSubmenu(run, opener, openKey);
  }
  await returnTo(run, composite, start, arrows);
}
