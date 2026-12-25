// Checks rendered checkbox controls against the WAI-ARIA APG checkbox pattern: role checkbox, accessible name,
// aria-checked ("true", "false", or "mixed"), tab stop, and Space toggling (or staying unchanged when
// aria-readonly="true") while keeping focus on the checkbox.
//
// The design follows ui-sdk's checkbox pattern check (https://github.com/vercel-labs/ui, packages/core/src/testing/
// pattern-controls.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed
// under the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own,
// written for a real browser.
import { describe, isDisabled, isGone, isUnreachable, roleOf, tabStops, withRole } from "./pattern-dom.ts";
import type { PatternRun } from "./pattern-run.ts";

function checkedOf(control: Element): string {
  const attr = control.getAttribute("aria-checked");
  if (attr !== null) return attr;
  if (control instanceof HTMLInputElement && control.type === "checkbox") {
    return control.indeterminate ? "mixed" : String(control.checked);
  }
  return "";
}

export async function checkboxPattern(run: PatternRun): Promise<void> {
  const source = "checkbox";
  const boxes = [run.root, ...withRole(run.root, ["checkbox"])].filter(
    (el, index, all) => roleOf(el) === "checkbox" && !isGone(el) && !isUnreachable(el) && all.indexOf(el) === index,
  );
  if (boxes.length === 0) {
    run.problem(run.root, "has no element with role checkbox, so it isn't a checkbox (APG checkbox).");
    return;
  }

  for (const box of boxes) {
    run.requireName(box, source);
    const checked = () => checkedOf(box);
    if (!["true", "false", "mixed"].includes(checked())) {
      run.problem(box, `has no aria-checked; a checkbox is "true", "false" or "mixed" (APG ${source}).`);
      continue;
    }
    if (isDisabled(box)) continue;
    if (!tabStops(box).includes(box)) {
      run.problem(box, `isn't a tab stop; a checkbox takes Tab (APG ${source}).`);
      continue;
    }
    await run.focus(box);
    const before = checked();
    await run.press("Space");
    if (run.active !== box) {
      run.problem(box, `focus should stay here after Space, but went to ${describe(run.active)} (APG ${source}).`);
    }
    if (box.getAttribute("aria-readonly") === "true") {
      if (checked() !== before) {
        run.problem(
          box,
          `Space changed aria-checked from "${before}", but aria-readonly="true" says it can't change (ARIA: aria-readonly).`,
        );
      }
      continue;
    }
    if (checked() === before) {
      run.problem(box, `Space should change aria-checked from "${before}" (APG ${source}).`);
      continue;
    }
    for (let press = 1; press < 3 && checked() !== before; press++) {
      await run.press("Space");
      if (run.active !== box) {
        run.problem(box, `focus should stay here after Space, but went to ${describe(run.active)} (APG ${source}).`);
      }
    }
    if (checked() !== before && before !== "mixed") {
      run.problem(box, `Space again should change aria-checked back to "${before}" (APG ${source}).`);
    }
  }
}
