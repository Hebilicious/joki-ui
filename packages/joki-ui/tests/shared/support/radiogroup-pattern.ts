// WAI-ARIA Authoring Practices check for the radio group pattern: roles, names, aria-checked,
// single tab stop on the checked (or first enabled) radio, Space selecting when unchecked,
// both vertical and RTL-aware horizontal arrow keys wrapping and selecting (unless readonly).
//
// The design follows ui-sdk's radioGroup pattern check (https://github.com/vercel-labs/ui,
// packages/core/src/testing/pattern-lists.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for a real
// browser.
import { describe, isDisabled, isRtl, tabStops, withRole } from "./pattern-dom.ts";
import { checkTabStop, enter, expectStep, findWidget, returnTo, type Composite, type PatternRun } from "./pattern-run.ts";

function isChecked(el: Element): boolean {
  if (el instanceof HTMLInputElement && el.type === "radio") return el.checked;
  return el.getAttribute("aria-checked") === "true";
}

function hasCheckedState(el: Element): boolean {
  if (el instanceof HTMLInputElement && el.type === "radio") return true;
  return ["true", "false"].includes(el.getAttribute("aria-checked") ?? "");
}

export async function radiogroup(run: PatternRun): Promise<void> {
  const source = "radio group";
  const group = findWidget(run, ["radiogroup"]);
  if (group === undefined) {
    run.problem(run.root, "has no element with role radiogroup, so it isn't a radio group.");
    return;
  }
  run.watch(group);
  run.requireName(group, source);
  run.checkOwned(group, ["radio"], source);

  const radios = withRole(group, ["radio"]);
  if (radios.length === 0) {
    run.problem(group, "owns no radio; a radiogroup's items have role radio (APG radio group).");
    return;
  }
  for (const radio of radios) {
    run.requireName(radio, source);
    if (!hasCheckedState(radio)) {
      run.problem(radio, 'has no aria-checked; a radio says whether it\'s checked, "true" or "false" (APG radio group).');
    }
  }

  const checked = radios.filter(isChecked);
  if (checked.length > 1) {
    run.problem(group, `has ${checked.length} checked radios; one is checked at most (APG radio group).`);
  }

  const composite: Composite = {
    container: group,
    items: () => withRole(group, ["radio"]),
    noun: "radio",
    source,
  };

  if (isDisabled(group)) return;

  checkTabStop(run, composite, true);
  const stop = tabStops(group)[0];
  const checkedStop = checked[0] !== undefined && !isDisabled(checked[0]) ? checked[0] : undefined;
  const expectedStop = checkedStop ?? radios.find((radio) => !isDisabled(radio));
  if (stop !== undefined && expectedStop !== undefined && stop !== expectedStop) {
    const reason =
      checkedStop !== undefined
        ? `the checked radio, ${describe(expectedStop)}`
        : `the first enabled radio, ${describe(expectedStop)}`;
    run.problem(stop, `takes Tab, but ${reason}, should (APG radio group).`);
  }

  const enabledCount = radios.filter((radio) => !isDisabled(radio)).length;
  if (enabledCount < 2) return;

  const start = await enter(run, composite);
  const readOnly = group.getAttribute("aria-readonly") === "true";
  let held = checked[0];

  const checkReadOnly = (key: string, radio: Element) => {
    if (isChecked(radio) && radio !== checked[0]) {
      run.problem(
        radio,
        `${key} checked it, but the group's aria-readonly="true" says it can't change (ARIA: aria-readonly).`,
      );
    } else if (held !== undefined && !isChecked(held)) {
      run.problem(
        held,
        `${key} unchecked it, but the group's aria-readonly="true" says it can't change (ARIA: aria-readonly).`,
      );
      held = undefined;
    }
  };

  if (start !== undefined && !isChecked(start) && !isDisabled(start)) {
    await run.press("Space");
    if (readOnly) {
      checkReadOnly("Space", start);
    } else if (!isChecked(start)) {
      run.problem(start, "Space should check the focused radio (APG radio group).");
    }
  }

  const rtl = isRtl(group);
  const forwardKeys = ["ArrowDown", rtl ? "ArrowLeft" : "ArrowRight"] as const;
  const backwardKeys = ["ArrowUp", rtl ? "ArrowRight" : "ArrowLeft"] as const;

  const stepAndCheck = async (key: string, forward: boolean) => {
    const landed = await expectStep(run, composite, key, forward, true);
    if (readOnly) {
      checkReadOnly(key, landed);
    } else if (!isChecked(landed) && !isDisabled(landed)) {
      run.problem(landed, `${key} should check the radio it moves to (APG radio group).`);
    }
  };

  for (let step = 0; step < enabledCount; step++) {
    await stepAndCheck(forwardKeys[step % 2]!, true);
  }
  for (let step = 0; step < enabledCount; step++) {
    await stepAndCheck(backwardKeys[step % 2]!, false);
  }

  await returnTo(run, composite, start, { next: "ArrowDown", previous: "ArrowUp" });
}
