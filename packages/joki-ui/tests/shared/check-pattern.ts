// Checks a rendered widget against its WAI-ARIA pattern, the way a keyboard and screen reader user meets it: roles,
// states, names and id references first, then the pattern's keys pressed from the focused element. Every problem is
// collected and thrown in one error.
//
// The design follows ui-sdk's checkPattern (https://github.com/vercel-labs/ui, packages/core/src/testing/
// check-pattern.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under
// the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for
// a real browser: keys go through Playwright, so Tab and focus are the browser's own.
import { cleanup } from "@joki-ui/vapor-testing";

import { accordion, combobox, dialog, disclosure, listbox, menu, tabs } from "./support/pattern-checks.ts";
import { alertdialog } from "./support/alertdialog-pattern.ts";
import { buttonPattern } from "./support/button-pattern.ts";
import { calendarPattern } from "./support/calendar-pattern.ts";
import { carouselPattern } from "./support/carousel-pattern.ts";
import { checkboxPattern } from "./support/checkbox-pattern.ts";
import { feedPattern } from "./support/feed-pattern.ts";
import { hoverCard } from "./support/hover-card-pattern.ts";
import { menubar } from "./support/menubar-pattern.ts";
import { meter } from "./support/meter-pattern.ts";
import { progressbar } from "./support/progressbar-pattern.ts";
import { radiogroup } from "./support/radiogroup-pattern.ts";
import { slider } from "./support/slider-pattern.ts";
import { spinbutton } from "./support/spinbutton-pattern.ts";
import { stepperPattern } from "./support/stepper-pattern.ts";
import { switchPattern } from "./support/switch-pattern.ts";
import { toggleGroupPattern, togglePattern } from "./support/toggle-pattern.ts";
import { toolbarPattern } from "./support/toolbar-pattern.ts";
import { tooltipPattern } from "./support/tooltip-pattern.ts";
import { tree } from "./support/tree-pattern.ts";
import { triggerMenu } from "./support/trigger-menu-pattern.ts";
import { windowSplitter } from "./support/window-splitter-pattern.ts";
import { PatternRun, settle, StopPressing } from "./support/pattern-run.ts";

/** The WAI-ARIA Authoring Practices patterns joki-ui has today, by their APG names. */
export type Pattern =
  | "accordion"
  | "alertdialog"
  | "button"
  | "calendar"
  | "carousel"
  | "checkbox"
  | "dialog"
  | "menu"
  | "menubar"
  | "meter"
  | "listbox"
  | "combobox"
  | "disclosure"
  | "feed"
  | "hover-card"
  | "progressbar"
  | "radiogroup"
  | "slider"
  | "spinbutton"
  | "stepper"
  | "switch"
  | "tabs"
  | "toggle"
  | "toggle-group"
  | "toolbar"
  | "tooltip"
  | "tree"
  | "trigger-menu"
  | "window-splitter";

const CHECKS: Readonly<Record<Pattern, (run: PatternRun, options: CheckPatternOptions) => Promise<void>>> = {
  accordion,
  alertdialog,
  button: buttonPattern,
  calendar: calendarPattern,
  carousel: carouselPattern,
  checkbox: checkboxPattern,
  dialog,
  menu,
  menubar,
  meter,
  listbox,
  combobox,
  disclosure,
  feed: feedPattern,
  "hover-card": hoverCard,
  progressbar,
  radiogroup,
  slider,
  spinbutton,
  stepper: stepperPattern,
  switch: switchPattern,
  tabs,
  toggle: togglePattern,
  "toggle-group": toggleGroupPattern,
  toolbar: toolbarPattern,
  tooltip: tooltipPattern,
  tree,
  "trigger-menu": triggerMenu,
  "window-splitter": windowSplitter,
};

/**
 * A problem the checker reports today because of a known bug in a component, named by its Quadratique issue. The
 * check passes while the problem is there, and fails once it is gone, so the issue's fix also removes the entry.
 */
export interface ExpectedProblem {
  readonly issue: `JOKI-${number}`;
  readonly problem: RegExp;
}

export interface CheckPatternOptions {
  readonly expectedProblems?: readonly ExpectedProblem[];
  /**
   * The combobox's listbox is always shown under it, like a command palette's: it has `aria-expanded="true"` from
   * the start, and Escape leaves it shown, with focus on the combobox.
   */
  readonly alwaysExpanded?: boolean;
  readonly collapsible?: boolean;
}

/** The problems a check found, before expected problems are taken out. */
async function findProblems(root: Element, pattern: Pattern, options: CheckPatternOptions): Promise<string[]> {
  const run = new PatternRun(root);
  await settle();
  run.checkReferences();
  try {
    await CHECKS[pattern](run, options);
  } catch (error) {
    if (!(error instanceof StopPressing)) throw error;
  }
  return [...run.problems];
}

/** Takes out the expected problems, and adds one for each expected problem that didn't happen. */
function unexpected(problems: readonly string[], expected: readonly ExpectedProblem[]): string[] {
  const left = problems.filter((problem) => !expected.some((entry) => entry.problem.test(problem)));
  for (const entry of expected) {
    if (!problems.some((problem) => entry.problem.test(problem))) {
      const { issue, problem } = entry;
      left.push(`expected ${problem} (${issue}) didn't happen; if ${issue} is fixed, remove the entry.`);
    }
  }
  return left;
}

function report(pattern: Pattern, where: string, problems: readonly string[]): string {
  const count = `${problems.length} problem${problems.length === 1 ? "" : "s"}`;
  const list = problems.map((problem) => `- ${problem}`).join("\n");
  return `checkPattern found ${count} with the ${pattern} pattern${where}:\n${list}`;
}

/**
 * Checks a rendered widget against its WAI-ARIA pattern, and throws one error that lists every problem with its
 * element and rule, or returns when there is none. `root` is the widget's element or one around it; a popup's trigger
 * finds a popup rendered elsewhere. Open a menu, a dialog or a listbox popup before checking it.
 *
 * It checks roles, required states, accessible names, id references and one tab stop per composite, then presses the
 * pattern's keys from the focused element: arrows by `aria-orientation`, swapped right to left; Home and End;
 * typeahead; Escape; Enter and Space. After every key, focus must not fall to the body or land in `aria-hidden` or
 * `inert` content. A menu check presses Enter on an item, which runs its action. A tabs check also wants the selected
 * tab's panel shown and the others hidden, and presses Enter and Space on tabs, which selects them.
 */
export async function checkPattern(root: Element, pattern: Pattern, options: CheckPatternOptions = {}): Promise<void> {
  const problems = unexpected(await findProblems(root, pattern, options), options.expectedProblems ?? []);
  if (problems.length > 0) throw new Error(report(pattern, "", problems));
}

/**
 * Renders a widget left to right, then right to left, with `dir` on the container `mount` renders into, and checks it
 * each time. `mount` renders into the container and opens what the check needs open; it returns the root to check, or
 * nothing to check the container. Every render is unmounted after its check. Throws one error for both directions.
 */
export async function checkPatternInBothDirections(
  pattern: Pattern,
  mount: (container: HTMLElement) => Promise<Element | void>,
  options: CheckPatternOptions = {},
): Promise<void> {
  const reports: string[] = [];
  for (const dir of ["ltr", "rtl"] as const) {
    const container = document.body.appendChild(document.createElement("div"));
    container.dir = dir;
    try {
      const root = (await mount(container)) ?? container;
      const problems = unexpected(await findProblems(root, pattern, options), options.expectedProblems ?? []);
      const where = dir === "ltr" ? ", left to right" : ", right to left";
      if (problems.length > 0) reports.push(report(pattern, where, problems));
    } finally {
      cleanup();
      container.remove();
    }
  }
  if (reports.length > 0) throw new Error(reports.join("\n"));
}
