import { findWidget, type PatternRun } from "./pattern-run.ts";

function parseAriaNumber(el: Element, attr: string): number | undefined | "invalid" {
  const raw = el.getAttribute(attr);
  if (raw === null) return undefined;
  const trimmed = raw.trim();
  if (trimmed === "") return "invalid";
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : "invalid";
}

export async function meter(run: PatternRun): Promise<void> {
  const source = "meter";
  const widget = findWidget(run, ["meter"]);
  if (widget === undefined) {
    run.problem(run.root, "has no element with role meter, so it isn't a meter (APG meter).");
    return;
  }
  run.requireName(widget, source);

  const rawMin = parseAriaNumber(widget, "aria-valuemin");
  const rawMax = parseAriaNumber(widget, "aria-valuemax");
  if (rawMin === "invalid") {
    run.problem(widget, `has invalid aria-valuemin "${widget.getAttribute("aria-valuemin")}" (APG meter).`);
  }
  if (rawMax === "invalid") {
    run.problem(widget, `has invalid aria-valuemax "${widget.getAttribute("aria-valuemax")}" (APG meter).`);
  }

  const min = typeof rawMin === "number" ? rawMin : 0;
  const max = typeof rawMax === "number" ? rawMax : 100;
  if (rawMin !== "invalid" && rawMax !== "invalid" && min > max) {
    run.problem(widget, `has aria-valuemin (${min}) greater than aria-valuemax (${max}) (APG meter).`);
  }

  const rawNow = parseAriaNumber(widget, "aria-valuenow");
  if (rawNow === undefined) {
    run.problem(widget, "has no aria-valuenow; a meter always has a numeric value (APG meter).");
  } else if (rawNow === "invalid") {
    run.problem(widget, `has invalid aria-valuenow "${widget.getAttribute("aria-valuenow")}" (APG meter).`);
  } else if (rawMin !== "invalid" && rawMax !== "invalid" && min <= max) {
    if (rawNow < min || rawNow > max) {
      run.problem(widget, `has aria-valuenow (${rawNow}) outside [${min}, ${max}] (APG meter).`);
    }
  }
}
