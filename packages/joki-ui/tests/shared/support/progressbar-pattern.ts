import { findWidget, type PatternRun } from "./pattern-run.ts";

function parseAriaNumber(el: Element, attr: string): number | undefined | "invalid" {
  const raw = el.getAttribute(attr);
  if (raw === null) return undefined;
  const trimmed = raw.trim();
  if (trimmed === "") return "invalid";
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : "invalid";
}

/**
 * Progressbar (WAI-ARIA): a `role="progressbar"` (or `<progress>`) with an accessible name, valid numeric bounds
 * (`aria-valuemin <= aria-valuemax`, defaulting to 0 and 100), and when determinate, a finite `aria-valuenow` within
 * `[min, max]`. Omitting `aria-valuenow` is valid for an indeterminate bar.
 */
export async function progressbar(run: PatternRun): Promise<void> {
  const source = "progressbar";
  const bar = findWidget(run, ["progressbar"]);
  if (bar === undefined) {
    run.problem(run.root, "has no element with role progressbar, so it isn't a progressbar (ARIA progressbar).");
    return;
  }
  run.requireName(bar, source);

  const rawMin = parseAriaNumber(bar, "aria-valuemin");
  const rawMax = parseAriaNumber(bar, "aria-valuemax");
  if (rawMin === "invalid") {
    run.problem(bar, `has invalid aria-valuemin "${bar.getAttribute("aria-valuemin")}" (ARIA progressbar).`);
  }
  if (rawMax === "invalid") {
    run.problem(bar, `has invalid aria-valuemax "${bar.getAttribute("aria-valuemax")}" (ARIA progressbar).`);
  }

  const min = typeof rawMin === "number" ? rawMin : 0;
  const max = typeof rawMax === "number" ? rawMax : 100;
  if (rawMin !== "invalid" && rawMax !== "invalid" && min > max) {
    run.problem(bar, `has aria-valuemin (${min}) greater than aria-valuemax (${max}) (ARIA progressbar).`);
  }

  const rawNow = parseAriaNumber(bar, "aria-valuenow");
  if (rawNow === "invalid") {
    run.problem(bar, `has invalid aria-valuenow "${bar.getAttribute("aria-valuenow")}" (ARIA progressbar).`);
  } else if (typeof rawNow === "number" && rawMin !== "invalid" && rawMax !== "invalid" && min <= max) {
    if (rawNow < min || rawNow > max) {
      run.problem(bar, `has aria-valuenow (${rawNow}) outside [${min}, ${max}] (ARIA progressbar).`);
    }
  }
}
