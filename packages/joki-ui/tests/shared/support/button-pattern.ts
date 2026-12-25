import { describe, isDisabled, isGone, isUnreachable, roleOf, tabStops } from "./pattern-dom.ts";
import type { PatternRun } from "./pattern-run.ts";

async function checkActivationKey(run: PatternRun, button: Element, key: "Space" | "Enter"): Promise<void> {
  let activated = false;
  const onClick = (event: Event) => {
    if (!event.defaultPrevented) activated = true;
  };
  button.addEventListener("click", onClick);
  try {
    await run.press(key);
  } finally {
    button.removeEventListener("click", onClick);
  }
  if (!activated) {
    run.problem(button, `${key} did not activate the button (APG button).`);
  }
  if (run.active !== button) {
    run.problem(button, `focus moved to ${describe(run.active)} after ${key} (APG button).`);
  }
}

export async function buttonPattern(run: PatternRun): Promise<void> {
  const source = "button";
  const buttons = [run.root, ...run.root.querySelectorAll("*")].filter(
    (el, index, all) => roleOf(el) === "button" && !isGone(el) && !isUnreachable(el) && all.indexOf(el) === index,
  );
  if (buttons.length === 0) {
    run.problem(run.root, "has no button element, so it isn't a button (APG button).");
    return;
  }

  for (const button of buttons) {
    run.requireName(button, source);
    if (isDisabled(button)) {
      if (button.matches(":disabled")) continue;
      if (!tabStops(button).includes(button)) continue;
      await run.focus(button);
      for (const key of ["Space", "Enter"] as const) {
        let activated = false;
        const onClick = (event: Event) => {
          if (!event.defaultPrevented) activated = true;
        };
        button.addEventListener("click", onClick);
        try {
          await run.press(key);
        } finally {
          button.removeEventListener("click", onClick);
        }
        if (activated) {
          run.problem(button, `${key} activated an aria-disabled button (APG button).`);
        }
      }
      continue;
    }

    if (!tabStops(button).includes(button)) {
      run.problem(button, "isn't a tab stop; an enabled button takes Tab (APG button).");
      continue;
    }
    await run.focus(button);
    await checkActivationKey(run, button, "Space");
    await checkActivationKey(run, button, "Enter");
  }
}
