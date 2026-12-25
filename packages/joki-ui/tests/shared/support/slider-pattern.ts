// WAI-ARIA Authoring Practices check for the slider and multi-thumb slider patterns: role slider,
// accessible name per thumb, numeric value/bounds, orientation, tab stop, arrow keys (RTL-aware for
// horizontal sliders), Home and End, and aria-readonly protection.
//
// The design follows ui-sdk's slider pattern check (https://github.com/vercel-labs/ui,
// packages/core/src/testing/pattern-controls.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for a real browser.

import { isDisabled, isGone, isRtl, isUnreachable, roleOf, tabStops, withRole } from "./pattern-dom.ts";
import { orientationOf, type PatternRun } from "./pattern-run.ts";

function parseAriaNumber(el: Element, attr: string): number | undefined | "invalid" {
  const raw = el.getAttribute(attr);
  if (raw === null) return undefined;
  const trimmed = raw.trim();
  if (trimmed === "") return "invalid";
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : "invalid";
}

function readValue(thumb: Element): number {
  const input = thumb instanceof HTMLInputElement && thumb.type === "range" ? thumb : undefined;
  return Number(thumb.getAttribute("aria-valuenow") ?? input?.value);
}

function readMin(thumb: Element): number {
  const input = thumb instanceof HTMLInputElement && thumb.type === "range" ? thumb : undefined;
  const raw = thumb.getAttribute("aria-valuemin") ?? (input?.min || undefined);
  return raw !== undefined ? Number(raw) : 0;
}

function readMax(thumb: Element): number {
  const input = thumb instanceof HTMLInputElement && thumb.type === "range" ? thumb : undefined;
  const raw = thumb.getAttribute("aria-valuemax") ?? (input?.max || undefined);
  return raw !== undefined ? Number(raw) : 100;
}

async function pressToward(run: PatternRun, value: () => number, target: number, key: string): Promise<void> {
  const below = value() < target;
  const distance = Math.abs(target - value());
  let presses = 1;
  for (let press = 0; press < presses && value() !== target; press++) {
    const before = value();
    await run.press(key);
    const moved = below ? value() - before : before - value();
    if (moved <= 0) return;
    if (press === 0) presses = Math.floor(distance / moved + 1e-9);
  }
}

async function checkSliderKeys(run: PatternRun, thumb: Element): Promise<void> {
  const value = () => readValue(thumb);
  const min = () => readMin(thumb);
  const max = () => readMax(thumb);
  const vertical = orientationOf(thumb) === "vertical";
  const [increase, decrease] = vertical
    ? (["ArrowUp", "ArrowDown"] as const)
    : isRtl(thumb)
      ? (["ArrowLeft", "ArrowRight"] as const)
      : (["ArrowRight", "ArrowLeft"] as const);

  const expectChange = async (key: string, up: boolean) => {
    const before = value();
    await run.press(key);
    const after = value();
    if (up ? after > before : after < before) return;
    run.problem(
      thumb,
      `${key} should ${up ? "raise" : "lower"} the value from ${before}, but it's ${after} (APG slider).`,
    );
  };

  await run.focus(thumb);
  const start = value();

  if (thumb.getAttribute("aria-readonly") === "true") {
    const key = start >= max() ? decrease : increase;
    await run.press(key);
    if (value() !== start) {
      run.problem(
        thumb,
        `${key} changed the value from ${start} to ${value()}, but aria-readonly="true" says it can't change (ARIA: aria-readonly).`,
      );
    }
    return;
  }

  if (min() >= max()) return;

  const pairs: readonly (readonly [string, string])[] = vertical
    ? [[increase, decrease]]
    : [
        ["ArrowUp", "ArrowDown"],
        [increase, decrease],
      ];

  for (const [up, down] of pairs) {
    const atMax = value() >= max();
    await expectChange(atMax ? down : up, !atMax);
    await expectChange(atMax ? up : down, atMax);
  }

  await run.press("End");
  if (value() !== max()) {
    run.problem(thumb, `End should set the value to its maximum, ${max()}, but it's ${value()} (APG slider).`);
  }

  await run.press("Home");
  if (value() !== min()) {
    run.problem(thumb, `Home should set the value to its minimum, ${min()}, but it's ${value()} (APG slider).`);
  }

  if (max() - start < start - min()) {
    await run.press("End");
  }
  await pressToward(run, value, start, value() < start ? "PageUp" : "PageDown");
  await pressToward(run, value, start, value() < start ? increase : decrease);
}

export async function slider(run: PatternRun): Promise<void> {
  const source = "slider";
  const sliders = [run.root, ...withRole(run.root, ["slider"])].filter(
    (el, index, all) => roleOf(el) === "slider" && !isGone(el) && !isUnreachable(el) && all.indexOf(el) === index,
  );
  if (sliders.length === 0) {
    run.problem(run.root, "has no element with role slider, so it isn't a slider (APG slider).");
    return;
  }

  const validThumbs: Element[] = [];
  for (const thumb of sliders) {
    run.requireName(thumb, source);
    const isRangeInput = thumb instanceof HTMLInputElement && thumb.type === "range";
    const rawNow = parseAriaNumber(thumb, "aria-valuenow");
    if (!isRangeInput && rawNow === undefined) {
      run.problem(thumb, "has no aria-valuenow, the value a screen reader reads (APG slider).");
      continue;
    }
    if (rawNow === "invalid") {
      run.problem(thumb, `has invalid aria-valuenow "${thumb.getAttribute("aria-valuenow")}" (APG slider).`);
      continue;
    }
    const rawMin = parseAriaNumber(thumb, "aria-valuemin");
    const rawMax = parseAriaNumber(thumb, "aria-valuemax");
    if (rawMin === "invalid") {
      run.problem(thumb, `has invalid aria-valuemin "${thumb.getAttribute("aria-valuemin")}" (APG slider).`);
    }
    if (rawMax === "invalid") {
      run.problem(thumb, `has invalid aria-valuemax "${thumb.getAttribute("aria-valuemax")}" (APG slider).`);
    }
    const orientation = thumb.getAttribute("aria-orientation");
    if (orientation !== null && orientation !== "horizontal" && orientation !== "vertical") {
      run.problem(
        thumb,
        `has invalid aria-orientation "${orientation}"; it must be "horizontal" or "vertical" (APG slider).`,
      );
    }
    const min = readMin(thumb);
    const max = readMax(thumb);
    const now = readValue(thumb);
    if (rawMin !== "invalid" && rawMax !== "invalid" && min > max) {
      run.problem(thumb, `has aria-valuemin (${min}) greater than aria-valuemax (${max}) (APG slider).`);
      continue;
    }
    if (Number.isFinite(now) && rawMin !== "invalid" && rawMax !== "invalid" && (now < min || now > max)) {
      run.problem(thumb, `has aria-valuenow (${now}) outside [${min}, ${max}] (APG slider).`);
      continue;
    }
    if (!isDisabled(thumb)) {
      if (!tabStops(thumb).includes(thumb)) {
        run.problem(thumb, "isn't a tab stop; each enabled slider thumb takes Tab (APG slider).");
        continue;
      }
      validThumbs.push(thumb);
    }
  }

  for (const thumb of validThumbs) {
    await checkSliderKeys(run, thumb);
  }
}
