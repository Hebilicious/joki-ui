import { describe, isDisabled, isGone, isRtl, isUnreachable, roleOf, tabStops, withRole } from "./pattern-dom.ts";
import { arrowsFor, currentItem, findWidget, type Composite, type PatternRun } from "./pattern-run.ts";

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

  const stops = tabStops(list);
  if (stops.length !== 1) {
    run.problem(
      list,
      `has ${stops.length} tab stops (${stops.map(describe).join(", ")}); stepper triggers share one tab stop.`,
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

  if (triggers.length < 2) return;

  const orientation =
    root.getAttribute("data-orientation") === "vertical" ? "vertical" : "horizontal";
  const arrows = arrowsFor(orientation, isRtl(list));
  const composite: Composite = {
    container: list,
    items: () => stepTriggers(list),
    noun: "step",
    source: "stepper",
  };

  const firstStop = stops[0] ?? triggers[0]!;
  await run.focus(firstStop);

  const checkIndex = (actual: Element | undefined, expected: Element, key: string) => {
    if (actual !== expected) {
      run.problem(
        actual ?? list,
        `${key} should move focus to ${describe(expected)}, got ${describe(actual)}.`,
      );
    }
  };

  const start = currentItem(run, composite);
  const startIndex = start ? triggers.indexOf(start as HTMLElement) : 0;

  await run.press(arrows.next);
  checkIndex(
    currentItem(run, composite),
    triggers[(startIndex + 1) % triggers.length]!,
    arrows.next,
  );

  await run.press(arrows.previous);
  checkIndex(currentItem(run, composite), triggers[startIndex]!, arrows.previous);

  await run.press("End");
  checkIndex(currentItem(run, composite), triggers[triggers.length - 1]!, "End");

  const lastTrigger = triggers[triggers.length - 1]!;
  if (isDisabled(lastTrigger)) {
    const beforeCurrent = triggers.find((trigger) => trigger.getAttribute("aria-current") === "step");
    await run.press("Enter");
    const afterCurrent = triggers.find((trigger) => trigger.getAttribute("aria-current") === "step");
    if (afterCurrent !== beforeCurrent) {
      run.problem(lastTrigger, "Enter activated a disabled/unreachable step trigger.");
    }
  }

  await run.press("Home");
  checkIndex(currentItem(run, composite), triggers[0]!, "Home");
}
