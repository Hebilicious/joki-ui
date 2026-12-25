// Checks a rendered alert dialog against the WAI-ARIA APG Alert and Message Dialog pattern.
//
// The design follows ui-sdk's pattern checker (https://github.com/vercel-labs/ui,
// packages/core/src/testing/pattern-popups.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026
// Vercel, Inc., licensed under the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0).
// joki-ui's code is its own, written for a real browser.
import { describe, ids, tabStops } from "./pattern-dom.ts";
import { controlsOf, findWidget, isShown, popupOf, type PatternRun } from "./pattern-run.ts";

export async function alertdialog(run: PatternRun): Promise<void> {
  const source = "alert dialog";
  const popup = findWidget(run, ["alertdialog"]);
  if (!isShown(popup)) {
    run.problem(run.root, "has no open alertdialog; open it before checking the alertdialog pattern.");
    return;
  }
  run.watch(popup);
  run.requireName(popup, source);
  if (ids(popup, "aria-describedby").length === 0) {
    run.problem(popup, "has no aria-describedby; an alert dialog points it at its message (APG alert dialog).");
  }
  if (popup.getAttribute("aria-modal") !== "true") {
    run.problem(popup, 'has no aria-modal="true"; an alert dialog is modal (APG alert dialog).');
  }
  const inside = () => popup.contains(run.active);
  if (!inside()) {
    run.problem(
      popup,
      `is open, but focus is on ${describe(run.active)}; opening an alert dialog moves focus into it (APG ${source}).`,
    );
    return;
  }
  const stops = tabStops(popup).length;
  for (const key of ["Tab", "Shift+Tab"]) {
    const from = run.active;
    let moved = false;
    for (let press = 0; press <= stops; press++) {
      await run.press(key);
      if (!inside()) {
        run.problem(
          popup,
          `is modal, but ${key} moved focus out of it, to ${describe(run.active)}; it wraps inside (APG ${source}).`,
        );
        return;
      }
      if (run.active !== from) moved = true;
    }
    if (!moved && stops > 1) {
      run.problem(
        popup,
        `${key} keeps focus on ${describe(from)}; it moves through the alert dialog's ${stops} tab stops, wrapping at the ends (APG ${source}).`,
      );
    }
  }
  const trigger = controlsOf(popup)[0];
  await run.press("Escape");
  const now = (popup.id && run.doc.getElementById(popup.id)) || popup;
  if (isShown(now)) {
    run.problem(popup, `Escape should close it (APG ${source}).`);
    return;
  }
  if (trigger !== undefined && run.active !== trigger) {
    run.problem(
      trigger,
      `focus should return here when Escape closes ${describe(popup)}, but went to ${describe(run.active)} (APG ${source}).`,
    );
    return;
  }
  if (trigger !== undefined && run.active === trigger) {
    await run.press("Enter");
    const reopened = popupOf(trigger, ["alertdialog"]);
    if (!isShown(reopened)) {
      run.problem(trigger, `Enter should open its alertdialog (APG ${source}).`);
      return;
    }
    run.watch(reopened);
    if (!reopened.contains(run.active)) {
      run.problem(
        reopened,
        `opened with Enter, but focus stayed on ${describe(run.active)}; it moves into the alertdialog (APG ${source}).`,
      );
    }
  }
}
