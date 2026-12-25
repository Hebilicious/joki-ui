import {
  byId,
  describe,
  ids,
  isDisabled,
  roleOf,
  tabStops,
} from "./pattern-dom.ts";
import { isShown, type PatternRun } from "./pattern-run.ts";

function tooltipText(el: Element): string {
  const ariaLabel = el.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  return (el.textContent ?? "").replace(/\s+/g, " ").trim();
}

function findTooltips(root: Element): Element[] {
  const found = new Set<Element>();
  for (const el of [root, ...root.querySelectorAll("*")]) {
    if (roleOf(el) === "tooltip") found.add(el);
    for (const attr of ["aria-describedby", "aria-labelledby"] as const) {
      for (const id of ids(el, attr)) {
        const target = byId(el, id);
        if (target !== null && roleOf(target) === "tooltip") found.add(target);
      }
    }
  }
  return [...found];
}

function findTrigger(root: Element, tooltip: Element): Element | undefined {
  if (!tooltip.id) return undefined;
  const searchRoot = root.getRootNode();
  const candidates =
    searchRoot instanceof Document || searchRoot instanceof ShadowRoot
      ? [root, ...root.querySelectorAll("[aria-describedby], [aria-labelledby]")]
      : [];
  return candidates.find(
    (el) =>
      el !== tooltip &&
      !tooltip.contains(el) &&
      (ids(el, "aria-describedby").includes(tooltip.id) || ids(el, "aria-labelledby").includes(tooltip.id)),
  );
}

export async function tooltipPattern(run: PatternRun): Promise<void> {
  const source = "tooltip";
  const tooltips = findTooltips(run.root);
  if (tooltips.length === 0) {
    run.problem(run.root, "has no element with role tooltip, so it isn't a tooltip (APG tooltip).");
    return;
  }

  for (const tip of tooltips) {
    run.watch(tip);
    if (tooltipText(tip) === "") {
      run.problem(tip, `has no text content; a tooltip provides a short label or description (APG ${source}).`);
    }

    const trigger = findTrigger(run.root, tip);
    if (trigger === undefined) {
      run.problem(tip, `is not referenced by a trigger's aria-describedby or aria-labelledby (APG ${source}).`);
      continue;
    }

    run.requireName(trigger, source);
    if (isDisabled(trigger)) continue;

    if (!tabStops(trigger).includes(trigger)) {
      run.problem(trigger, `isn't a tab stop; a tooltip's trigger takes Tab (APG ${source}).`);
      continue;
    }

    await run.focus(trigger);
    if (!isShown(tip)) {
      run.problem(trigger, `focusing it should show its tooltip ${describe(tip)} (APG ${source}).`);
      continue;
    }
    if (run.active !== trigger) {
      run.problem(
        tip,
        `showing it moved focus to ${describe(run.active)}; a tooltip never takes focus (APG ${source}).`,
      );
    }

    const stops = tabStops(tip);
    if (stops.length > 0) {
      run.problem(
        tip,
        `has ${stops.length} tab stop${stops.length === 1 ? "" : "s"} (${stops.map(describe).join(", ")}); a tooltip never takes focus (APG ${source}).`,
      );
    }

    await run.press("Escape");
    if (isShown(tip)) {
      run.problem(tip, `Escape should close it (APG ${source}).`);
    }
    if (run.active !== trigger) {
      run.problem(
        trigger,
        `focus should stay here when Escape closes ${describe(tip)}, but went to ${describe(run.active)} (APG ${source}).`,
      );
    }
  }
}
