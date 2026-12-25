import { isDisabled, isGone, isRtl, isUnreachable, roleOf, withRole } from "./pattern-dom.ts";
import {
  arrowsFor,
  checkNavigation,
  checkTabStop,
  enter,
  findWidget,
  type Composite,
  type PatternRun,
} from "./pattern-run.ts";

function stepItems(list: Element): Element[] {
  return [...list.querySelectorAll('li, [role="listitem"]')].filter(
    (el) => !isGone(el) && !isUnreachable(el),
  );
}

function stepTriggers(list: Element): HTMLElement[] {
  return stepItems(list)
    .map((item) =>
      [...item.querySelectorAll<HTMLElement>("*")].find(
        (el) => roleOf(el) === "button" && !isGone(el) && !isUnreachable(el),
      ),
    )
    .filter((el): el is HTMLElement => el !== undefined);
}

export async function stepperPattern(run: PatternRun): Promise<void> {
  const root = findWidget(run, ["group"]);
  if (root === undefined) {
    run.problem(run.root, "has no element with role group, so it isn't a stepper.");
    return;
  }
  run.watch(root);
  run.requireName(root, "stepper");

  const list = withRole(root, ["list"])[0];
  if (list === undefined) {
    run.problem(root, "has no element with role list for its steps.");
    return;
  }

  const items = stepItems(list);
  if (items.length === 0) {
    run.problem(list, "contains no step listitem elements.");
    return;
  }

  const triggers = stepTriggers(list);
  if (triggers.length !== items.length) {
    run.problem(
      list,
      `has ${items.length} step items but ${triggers.length} trigger buttons; each step needs a button trigger.`,
    );
    return;
  }

  for (const trigger of triggers) {
    run.requireName(trigger, "stepper");
  }

  const currentTriggers = triggers.filter((trigger) => trigger.getAttribute("aria-current") === "step");
  if (currentTriggers.length !== 1) {
    run.problem(
      list,
      `has ${currentTriggers.length} triggers with aria-current="step"; expected exactly 1.`,
    );
  }

  const panels = [...root.querySelectorAll<HTMLElement>('[role="group"]')].filter(
    (el) => el !== root && !isGone(el) && !isUnreachable(el),
  );
  if (panels.length !== 1) {
    run.problem(root, `has ${panels.length} visible step panels; expected 1 active panel.`);
  } else {
    run.requireName(panels[0]!, "stepper");
  }

  const composite: Composite = {
    container: list,
    items: () => stepTriggers(list),
    noun: "step",
    source: "stepper",
  };
  checkTabStop(run, composite, true);
  if (triggers.length < 2) return;

  const orientation =
    root.getAttribute("data-orientation") === "vertical" ? "vertical" : "horizontal";
  const arrows = arrowsFor(orientation, isRtl(list));
  await enter(run, composite);
  await checkNavigation(run, composite, arrows, true);

  const disabledTrigger = triggers.find((trigger) => isDisabled(trigger));
  if (disabledTrigger !== undefined) {
    await run.focus(disabledTrigger);
    const beforeCurrent = triggers.find((trigger) => trigger.getAttribute("aria-current") === "step");
    await run.press("Enter");
    const afterCurrent = triggers.find((trigger) => trigger.getAttribute("aria-current") === "step");
    if (afterCurrent !== beforeCurrent) {
      run.problem(disabledTrigger, "Enter activated a disabled/unreachable step trigger.");
    }
  }
}
