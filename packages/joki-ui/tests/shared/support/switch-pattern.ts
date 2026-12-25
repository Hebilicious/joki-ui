// Checks rendered switch controls against the WAI-ARIA APG switch pattern: role switch, accessible name,
// aria-checked ("true" or "false"), tab stop, and Space toggling (or staying unchanged when aria-readonly="true")
// while keeping focus on the switch.
//
// The design follows ui-sdk's switchPattern (https://github.com/vercel-labs/ui, packages/core/src/testing/
// pattern-controls.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed
// under the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own,
// written for a real browser.
import { describe, isDisabled, isGone, isUnreachable, roleOf, tabStops, withRole } from "./pattern-dom.ts";
import type { PatternRun } from "./pattern-run.ts";

export async function switchPattern(run: PatternRun): Promise<void> {
  const source = "switch";
  const switches = [run.root, ...withRole(run.root, ["switch"])].filter(
    (el, index, all) => roleOf(el) === "switch" && !isGone(el) && !isUnreachable(el) && all.indexOf(el) === index,
  );
  if (switches.length === 0) {
    run.problem(run.root, "has no element with role switch, so it isn't a switch (APG switch).");
    return;
  }

  for (const control of switches) {
    run.requireName(control, source);
    const checked = () => control.getAttribute("aria-checked") ?? "";
    if (!["true", "false"].includes(checked())) {
      run.problem(control, `has no aria-checked; a switch is on, "true", or off, "false" (APG ${source}).`);
      continue;
    }
    if (isDisabled(control)) continue;
    if (!tabStops(control).includes(control)) {
      run.problem(control, `isn't a tab stop; a switch takes Tab (APG ${source}).`);
      continue;
    }
    await run.focus(control);
    const before = checked();
    await run.press("Space");
    if (run.active !== control) {
      run.problem(control, `focus should stay here after Space, but went to ${describe(run.active)} (APG ${source}).`);
    }
    if (control.getAttribute("aria-readonly") === "true") {
      if (checked() !== before) {
        run.problem(
          control,
          `Space changed aria-checked from "${before}", but aria-readonly="true" says it can't change (ARIA: aria-readonly).`,
        );
      }
      continue;
    }
    if (checked() === before) {
      run.problem(control, `Space should change aria-checked from "${before}" (APG ${source}).`);
      continue;
    }
    await run.press("Space");
    if (run.active !== control) {
      run.problem(control, `focus should stay here after Space, but went to ${describe(run.active)} (APG ${source}).`);
    }
    if (checked() !== before) {
      run.problem(control, `Space again should change aria-checked back to "${before}" (APG ${source}).`);
    }
  }
}
