// WAI-ARIA Authoring Practices check for the toolbar pattern: role="toolbar", accessible name
// when more than one toolbar is on the page, single tab stop across its controls, and roving
// arrow + Home/End navigation along its orientation (swapped right to left).
//
// The design follows ui-sdk's pattern checker (https://github.com/vercel-labs/ui,
// packages/core/src/testing/pattern-lists.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for a real browser.
import { focusables, isEditable, isRtl, withRole } from "./pattern-dom.ts";
import {
  arrowsFor,
  checkNavigation,
  checkTabStop,
  enter,
  findWidget,
  orientationOf,
  returnTo,
  type Composite,
  type PatternRun,
} from "./pattern-run.ts";

const NESTED_POPUP_SELECTOR = '[role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"]';

function toolbarControls(bar: Element): Element[] {
  return focusables(bar).filter((el) => {
    const popup = el.closest(NESTED_POPUP_SELECTOR);
    return popup === null || !bar.contains(popup);
  });
}

export async function toolbarPattern(run: PatternRun): Promise<void> {
  const bar = findWidget(run, ["toolbar"]);
  if (bar === undefined) {
    run.problem(run.root, "has no element with role toolbar, so it isn't a toolbar.");
    return;
  }
  run.watch(bar);

  if (withRole(run.doc.body, ["toolbar"]).length > 1) {
    run.requireName(bar, "toolbar");
  }

  const composite: Composite = {
    container: bar,
    items: () => toolbarControls(bar),
    noun: "control",
    source: "toolbar",
  };
  const items = composite.items();
  checkTabStop(run, composite, items.length > 0);

  if (items.length < 2 || items.some(isEditable)) {
    return;
  }

  const arrows = arrowsFor(orientationOf(bar), isRtl(bar));
  const start = await enter(run, composite);
  await checkNavigation(run, composite, arrows);
  await returnTo(run, composite, start, arrows);
}
