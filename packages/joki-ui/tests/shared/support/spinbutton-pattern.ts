import { ids, isDisabled, isGone, roleOf, tabStops, withRole } from "./pattern-dom.ts";
import type { PatternRun } from "./pattern-run.ts";

function parseAriaNumber(el: Element, attr: string): number | undefined | "invalid" {
  const raw = el.getAttribute(attr);
  if (raw === null) return undefined;
  const trimmed = raw.trim();
  if (trimmed === "") return "invalid";
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : "invalid";
}

function isReadOnly(el: Element): boolean {
  return el.getAttribute("aria-readonly") === "true" || el.hasAttribute("readonly");
}

function spinbuttonsIn(root: Element): Element[] {
  const list = roleOf(root) === "spinbutton" ? [root, ...withRole(root, ["spinbutton"])] : withRole(root, ["spinbutton"]);
  return list.filter((el) => roleOf(el) === "spinbutton" && !isGone(el));
}

export async function spinbutton(run: PatternRun): Promise<void> {
  const source = "spinbutton";
  const controls = spinbuttonsIn(run.root);
  if (controls.length === 0) {
    run.problem(run.root, "has no element with role spinbutton, so it isn't a spinbutton (APG spinbutton).");
    return;
  }

  for (const control of controls) {
    run.requireName(control, source);

    const rawMin = parseAriaNumber(control, "aria-valuemin");
    const rawMax = parseAriaNumber(control, "aria-valuemax");
    const rawNow = parseAriaNumber(control, "aria-valuenow");

    if (rawMin === "invalid") {
      run.problem(control, `has invalid aria-valuemin "${control.getAttribute("aria-valuemin")}" (APG spinbutton).`);
    }
    if (rawMax === "invalid") {
      run.problem(control, `has invalid aria-valuemax "${control.getAttribute("aria-valuemax")}" (APG spinbutton).`);
    }
    if (typeof rawMin === "number" && typeof rawMax === "number" && rawMin > rawMax) {
      run.problem(control, `has aria-valuemin (${rawMin}) greater than aria-valuemax (${rawMax}) (APG spinbutton).`);
    }
    if (rawNow === "invalid") {
      run.problem(control, `has invalid aria-valuenow "${control.getAttribute("aria-valuenow")}" (APG spinbutton).`);
    } else if (typeof rawNow === "number") {
      if (typeof rawMin === "number" && rawNow < rawMin) {
        run.problem(control, `has aria-valuenow (${rawNow}) below aria-valuemin (${rawMin}) (APG spinbutton).`);
      }
      if (typeof rawMax === "number" && rawNow > rawMax) {
        run.problem(control, `has aria-valuenow (${rawNow}) above aria-valuemax (${rawMax}) (APG spinbutton).`);
      }
    }

    if (control.id) {
      const stopSet = new Set(tabStops(run.root));
      for (const button of withRole(run.root, ["button"])) {
        if (ids(button, "aria-controls").includes(control.id) && stopSet.has(button)) {
          run.problem(
            button,
            "is a stepper button in the tab order; stepper buttons should have tabindex=-1 (APG spinbutton).",
          );
        }
      }
    }
  }

  for (const control of controls.filter((el) => !isDisabled(el))) {
    await checkSpinbuttonKeys(run, control);
  }
}

async function checkSpinbuttonKeys(run: PatternRun, control: Element): Promise<void> {
  const readNow = (): number | undefined => {
    const parsed = parseAriaNumber(control, "aria-valuenow");
    return typeof parsed === "number" ? parsed : undefined;
  };
  const readBound = (attr: "aria-valuemin" | "aria-valuemax"): number | undefined => {
    const parsed = parseAriaNumber(control, attr);
    return typeof parsed === "number" ? parsed : undefined;
  };

  await run.focus(control);
  const start = readNow();
  const min = readBound("aria-valuemin");
  const max = readBound("aria-valuemax");

  if (isReadOnly(control)) {
    const key = start !== undefined && max !== undefined && start >= max ? "ArrowDown" : "ArrowUp";
    await run.press(key);
    if (readNow() !== start) {
      run.problem(
        control,
        `${key} changed aria-valuenow from ${start} to ${readNow()}, but aria-readonly="true" says it can't change (ARIA: aria-readonly).`,
      );
    }
    return;
  }

  if (min !== undefined && max !== undefined && min === max) return;

  const expectStep = async (key: "ArrowUp" | "ArrowDown", up: boolean): Promise<void> => {
    const before = readNow();
    await run.press(key);
    const after = readNow();
    const ok =
      before === undefined
        ? after !== undefined
        : after !== undefined && (up ? after > before : after < before);
    if (!ok) {
      run.problem(
        control,
        `${key} should ${up ? "raise" : "lower"} aria-valuenow from ${before}, but it's ${after} (APG spinbutton).`,
      );
    }
  };

  const atMax = start !== undefined && max !== undefined && start >= max;
  await expectStep(atMax ? "ArrowDown" : "ArrowUp", !atMax);
  if (start === undefined && min !== undefined && readNow() === min) {
    await expectStep("ArrowUp", true);
  }
  await expectStep(atMax ? "ArrowUp" : "ArrowDown", atMax);

  if (max !== undefined) {
    const beforeEnd = readNow();
    await run.press("End");
    const afterEnd = readNow();
    if (
      afterEnd === undefined ||
      afterEnd > max ||
      (beforeEnd !== undefined && beforeEnd < max && afterEnd <= beforeEnd)
    ) {
      run.problem(
        control,
        `End should set aria-valuenow to the maximum (${max}), but it's ${afterEnd} (APG spinbutton).`,
      );
    }
  }

  if (min !== undefined) {
    await run.press("Home");
    const afterHome = readNow();
    if (afterHome !== min) {
      run.problem(
        control,
        `Home should set aria-valuenow to the minimum (${min}), but it's ${afterHome} (APG spinbutton).`,
      );
    }
  }
}
