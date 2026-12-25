// WAI-ARIA Authoring Practices checks for standalone toggle buttons (APG button) and toggle groups
// (role="group" with toolbar-like roving focus, single tab stop, arrow + Home/End navigation
// without changing pressed state, and Space/Enter activation).
//
// The design follows ui-sdk's pattern checker (https://github.com/vercel-labs/ui,
// packages/core/src/testing/pattern-controls.ts and pattern-lists.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for a real browser.
import { describe, isDisabled, isGone, isRtl, isUnreachable, roleOf, tabStops } from "./pattern-dom.ts";
import {
  arrowsFor,
  checkNavigation,
  checkTabStop,
  enter,
  findWidget,
  returnTo,
  type Composite,
  type PatternRun,
} from "./pattern-run.ts";

function pressedValue(el: Element): string {
  return el.getAttribute("aria-pressed") ?? "";
}

function hasPressedState(el: Element): boolean {
  return ["true", "false"].includes(pressedValue(el));
}

async function checkToggleKey(run: PatternRun, button: Element, key: "Space" | "Enter", source: string): Promise<void> {
  const before = pressedValue(button);
  await run.press(key);
  if (run.active !== button) {
    run.problem(button, `focus should stay here after ${key}, but went to ${describe(run.active)} (APG ${source}).`);
  }
  if (pressedValue(button) === before) {
    run.problem(button, `${key} should change aria-pressed from "${before}" (APG ${source}).`);
    return;
  }
  await run.press(key);
  if (run.active !== button) {
    run.problem(button, `focus should stay here after ${key}, but went to ${describe(run.active)} (APG ${source}).`);
  }
  if (pressedValue(button) !== before) {
    run.problem(button, `${key} again should change aria-pressed back to "${before}" (APG ${source}).`);
  }
}

export async function togglePattern(run: PatternRun): Promise<void> {
  const source = "toggle button";
  const toggles = [run.root, ...run.root.querySelectorAll("[aria-pressed]")].filter(
    (el, index, all) => el.hasAttribute("aria-pressed") && !isGone(el) && !isUnreachable(el) && all.indexOf(el) === index,
  );
  if (toggles.length === 0) {
    run.problem(run.root, "has no button with aria-pressed, so it isn't a toggle button (APG button).");
    return;
  }

  for (const button of toggles) {
    if (roleOf(button) !== "button") {
      run.problem(button, "has aria-pressed, so it should be a button (APG button).");
    }
    run.requireName(button, source);
    if (!hasPressedState(button)) {
      run.problem(button, `has aria-pressed "${pressedValue(button)}"; it's "true" or "false" (APG button).`);
      continue;
    }
    if (isDisabled(button)) continue;
    if (!tabStops(button).includes(button)) {
      run.problem(button, "isn't a tab stop; a toggle button takes Tab (APG button).");
      continue;
    }
    await run.focus(button);
    await checkToggleKey(run, button, "Space", source);
    await checkToggleKey(run, button, "Enter", source);
  }
}

function groupOrientation(group: Element): "horizontal" | "vertical" {
  const attr = group.getAttribute("data-orientation") ?? group.getAttribute("aria-orientation");
  return attr === "vertical" ? "vertical" : "horizontal";
}

function groupToggles(group: Element): Element[] {
  return [...group.querySelectorAll("[aria-pressed]")].filter(
    (el) => !isGone(el) && !isUnreachable(el) && el.closest('[role="group"]') === group,
  );
}

export async function toggleGroupPattern(run: PatternRun): Promise<void> {
  const source = "toggle group";
  const group = findWidget(run, ["group"]);
  if (group === undefined) {
    run.problem(run.root, "has no element with role group, so it isn't a toggle group.");
    return;
  }
  run.watch(group);
  run.requireName(group, source);

  if (group.hasAttribute("tabindex") && group instanceof HTMLElement && group.tabIndex >= 0) {
    run.problem(group, "is a tab stop; only one toggle button inside the group takes Tab (APG toolbar).");
  }

  const toggles = groupToggles(group);
  if (toggles.length === 0) {
    run.problem(group, "owns no toggle button with aria-pressed (APG toolbar).");
    return;
  }

  for (const toggle of toggles) {
    if (roleOf(toggle) !== "button") {
      run.problem(toggle, "has aria-pressed, so it should be a button (APG button).");
    }
    run.requireName(toggle, source);
    if (!hasPressedState(toggle)) {
      run.problem(toggle, `has aria-pressed "${pressedValue(toggle)}"; it's "true" or "false" (APG button).`);
    }
  }

  const composite: Composite = {
    container: group,
    items: () => groupToggles(group),
    noun: "toggle",
    source,
  };

  checkTabStop(run, composite, true);
  const start = await enter(run, composite);
  const arrows = arrowsFor(groupOrientation(group), isRtl(group));

  if (toggles.length >= 2) {
    const beforeNav = toggles.map(pressedValue);
    await checkNavigation(run, composite, arrows);
    const afterNav = toggles.map(pressedValue);
    for (let i = 0; i < toggles.length; i++) {
      if (afterNav[i] !== beforeNav[i]) {
        run.problem(
          toggles[i],
          `navigation keys changed aria-pressed from "${beforeNav[i]}" to "${afterNav[i]}"; arrows only move focus (APG toolbar).`,
        );
      }
    }
    await returnTo(run, composite, start, arrows);
  }

  if (isDisabled(group)) return;

  const enabled = toggles.filter((el) => !isDisabled(el));
  if (enabled.length === 0) return;

  const unpressed = enabled.find((el) => pressedValue(el) === "false");
  const target = unpressed ?? enabled[0]!;
  const previouslyPressed = enabled.find((el) => el !== target && pressedValue(el) === "true");

  await run.focus(target);
  const before = pressedValue(target);
  await run.press("Space");
  if (run.active !== target) {
    run.problem(target, `focus should stay here after Space, but went to ${describe(run.active)} (APG ${source}).`);
  }
  if (pressedValue(target) === before) {
    run.problem(target, `Space should change aria-pressed from "${before}" (APG ${source}).`);
    return;
  }
  await run.press("Space");
  if (pressedValue(target) === before) {
    await checkToggleKey(run, target, "Enter", source);
  } else if (previouslyPressed !== undefined && pressedValue(previouslyPressed) === "false") {
    await run.focus(previouslyPressed);
    await run.press("Enter");
    if (run.active !== previouslyPressed) {
      run.problem(
        previouslyPressed,
        `focus should stay here after Enter, but went to ${describe(run.active)} (APG ${source}).`,
      );
    }
    if (pressedValue(previouslyPressed) !== "true") {
      run.problem(previouslyPressed, 'Enter should change aria-pressed from "false" (APG toggle group).');
    }
  }
}
