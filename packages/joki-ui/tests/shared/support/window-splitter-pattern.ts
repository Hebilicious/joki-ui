import type { CheckPatternOptions } from "../check-pattern.ts";
import { ids, isDisabled, isGone, isRtl, isUnreachable, roleOf, tabStops, withRole } from "./pattern-dom.ts";
import type { PatternRun } from "./pattern-run.ts";

function parseAriaNumber(el: Element, attr: string): number | undefined | "invalid" {
  const raw = el.getAttribute(attr);
  if (raw === null) return undefined;
  const trimmed = raw.trim();
  if (trimmed === "") return "invalid";
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : "invalid";
}

function readNumericAttr(el: Element, attr: "aria-valuenow" | "aria-valuemin" | "aria-valuemax"): number | undefined {
  const parsed = parseAriaNumber(el, attr);
  return typeof parsed === "number" ? parsed : undefined;
}

async function checkSplitterKeys(
  run: PatternRun,
  separator: Element,
  orientation: "horizontal" | "vertical",
  collapsible: boolean,
): Promise<void> {
  const now = () => readNumericAttr(separator, "aria-valuenow");
  const min = () => readNumericAttr(separator, "aria-valuemin");
  const max = () => readNumericAttr(separator, "aria-valuemax");

  const verticalLine = orientation === "vertical";
  const [increase, decrease] = verticalLine
    ? isRtl(separator)
      ? (["ArrowLeft", "ArrowRight"] as const)
      : (["ArrowRight", "ArrowLeft"] as const)
    : (["ArrowDown", "ArrowUp"] as const);
  const crossAxis = verticalLine ? (["ArrowUp", "ArrowDown"] as const) : (["ArrowLeft", "ArrowRight"] as const);

  await run.focus(separator);

  for (const key of crossAxis) {
    const before = now();
    await run.press(key);
    const after = now();
    if (before !== undefined && after !== before) {
      run.problem(
        separator,
        `${key} is across the splitter's axis and shouldn't change aria-valuenow from ${before}, but it's ${after} (APG window splitter).`,
      );
    }
  }

  const currentMin = min();
  const currentMax = max();
  if (currentMin === undefined || currentMax === undefined || currentMin >= currentMax) return;

  const expectStep = async (key: string, up: boolean): Promise<void> => {
    const before = now();
    await run.press(key);
    const after = now();
    if (before !== undefined && after !== undefined && (up ? after > before : after < before)) return;
    run.problem(
      separator,
      `${key} should ${up ? "raise" : "lower"} aria-valuenow from ${before}, but it's ${after} (APG window splitter).`,
    );
  };

  const atMax = (now() ?? currentMin) >= currentMax;
  await expectStep(atMax ? decrease : increase, !atMax);
  await expectStep(atMax ? increase : decrease, atMax);

  const beforeToggle = now();
  const minBeforeToggle = min();
  const maxBeforeToggle = max();
  await run.press("Enter");
  const afterFirstEnter = now();
  if (beforeToggle !== undefined && afterFirstEnter !== undefined) {
    if (afterFirstEnter !== beforeToggle) {
      const reachedEndpoint =
        minBeforeToggle !== undefined && beforeToggle <= minBeforeToggle
          ? afterFirstEnter > minBeforeToggle
          : (minBeforeToggle !== undefined && afterFirstEnter === minBeforeToggle) ||
            (maxBeforeToggle !== undefined && afterFirstEnter === maxBeforeToggle);
      if (!reachedEndpoint) {
        run.problem(
          separator,
          `Enter should collapse or expand to an endpoint (${minBeforeToggle} or ${maxBeforeToggle}), not ${afterFirstEnter} (APG window splitter).`,
        );
      }
      await run.press("Enter");
      const afterSecondEnter = now();
      if (afterSecondEnter !== beforeToggle) {
        run.problem(
          separator,
          `second Enter should restore aria-valuenow to ${beforeToggle}, but it's ${afterSecondEnter} (APG window splitter).`,
        );
      }
    } else if (collapsible) {
      run.problem(
        separator,
        `Enter should toggle the collapsible pane and change aria-valuenow from ${beforeToggle}, but it stayed ${afterFirstEnter} (APG window splitter).`,
      );
    }
  }

  const checkJump = async (key: "Home" | "End"): Promise<void> => {
    const target = key === "Home" ? min() : max();
    await run.press(key);
    const after = now();
    if (target !== undefined && after !== target) {
      run.problem(
        separator,
        `${key} should set aria-valuenow to ${key === "Home" ? "its minimum" : "its maximum"}, ${target}, but it's ${after} (APG window splitter).`,
      );
    }
  };

  if ((now() ?? currentMin) >= (max() ?? currentMax)) {
    await checkJump("Home");
    await checkJump("End");
  } else {
    await checkJump("End");
    await checkJump("Home");
  }
}

export async function windowSplitter(run: PatternRun, options: CheckPatternOptions = {}): Promise<void> {
  const source = "window splitter";
  const separators = [run.root, ...withRole(run.root, ["separator"])].filter(
    (el, index, all) => roleOf(el) === "separator" && !isGone(el) && !isUnreachable(el) && all.indexOf(el) === index,
  );
  if (separators.length === 0) {
    run.problem(run.root, "has no element with role separator, so it isn't a window splitter (APG window splitter).");
    return;
  }

  const interactive: { readonly el: Element; readonly orientation: "horizontal" | "vertical" }[] = [];

  for (const separator of separators) {
    run.requireName(separator, source);

    const rawOrientation = separator.getAttribute("aria-orientation");
    let orientation: "horizontal" | "vertical" | undefined;
    if (rawOrientation === "horizontal" || rawOrientation === "vertical") {
      orientation = rawOrientation;
    } else if (rawOrientation === null) {
      run.problem(
        separator,
        'has no aria-orientation; set "horizontal" or "vertical" (APG window splitter).',
      );
    } else {
      run.problem(
        separator,
        `has invalid aria-orientation "${rawOrientation}"; it must be "horizontal" or "vertical" (APG window splitter).`,
      );
    }

    const controlled = ids(separator, "aria-controls");
    if (controlled.length === 0) {
      run.problem(separator, "has no aria-controls naming the panel it resizes (APG window splitter).");
    }

    const rawNow = parseAriaNumber(separator, "aria-valuenow");
    const rawMin = parseAriaNumber(separator, "aria-valuemin");
    const rawMax = parseAriaNumber(separator, "aria-valuemax");

    let valuesValid = true;
    if (rawNow === undefined) {
      run.problem(separator, "has no aria-valuenow, the primary pane's size a screen reader reads (APG window splitter).");
      valuesValid = false;
    } else if (rawNow === "invalid") {
      run.problem(separator, `has invalid aria-valuenow "${separator.getAttribute("aria-valuenow")}" (APG window splitter).`);
      valuesValid = false;
    }

    if (rawMin === undefined) {
      run.problem(separator, "has no aria-valuemin (APG window splitter).");
      valuesValid = false;
    } else if (rawMin === "invalid") {
      run.problem(separator, `has invalid aria-valuemin "${separator.getAttribute("aria-valuemin")}" (APG window splitter).`);
      valuesValid = false;
    }

    if (rawMax === undefined) {
      run.problem(separator, "has no aria-valuemax (APG window splitter).");
      valuesValid = false;
    } else if (rawMax === "invalid") {
      run.problem(separator, `has invalid aria-valuemax "${separator.getAttribute("aria-valuemax")}" (APG window splitter).`);
      valuesValid = false;
    }

    if (valuesValid && typeof rawMin === "number" && typeof rawMax === "number" && typeof rawNow === "number") {
      if (rawMin > rawMax) {
        run.problem(separator, `has aria-valuemin (${rawMin}) greater than aria-valuemax (${rawMax}) (APG window splitter).`);
        valuesValid = false;
      } else if (rawNow < rawMin || rawNow > rawMax) {
        run.problem(separator, `has aria-valuenow (${rawNow}) outside [${rawMin}, ${rawMax}] (APG window splitter).`);
        valuesValid = false;
      }
    }

    const isTabStop = tabStops(separator).includes(separator);
    if (isDisabled(separator)) {
      if (isTabStop) {
        run.problem(
          separator,
          'is disabled but still in the tab order; omit tabindex or set tabindex="-1" (APG window splitter).',
        );
      }
      continue;
    }

    if (!isTabStop) {
      run.problem(separator, "isn't a tab stop; each enabled window splitter takes Tab (APG window splitter).");
      continue;
    }

    if (valuesValid && orientation !== undefined) {
      interactive.push({ el: separator, orientation });
    }
  }

  for (const { el, orientation } of interactive) {
    await checkSplitterKeys(run, el, orientation, options.collapsible === true);
  }
}
