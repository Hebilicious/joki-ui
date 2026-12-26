import { accessibleName, isDisabled, isRtl, roleOf, tabStops, withRole } from "./pattern-dom.ts";
import { findWidget, type PatternRun } from "./pattern-run.ts";

function gridsOf(run: PatternRun): Element[] {
  const inside = withRole(run.root, ["grid"]);
  if (inside.length > 0) return inside;
  const popup = findWidget(run, ["grid"]);
  return popup ? [popup] : [];
}

function activeGridCell(run: PatternRun): Element | null {
  const active = run.active;
  return active !== null && roleOf(active) === "gridcell" ? active : null;
}

function sameRowOrder(before: Element, after: Element): number | null {
  const beforeRow = before.closest('[role="row"], tr');
  const afterRow = after.closest('[role="row"], tr');
  if (beforeRow === null || beforeRow !== afterRow) return null;
  const cells = [...beforeRow.querySelectorAll('[role="gridcell"]')];
  const fromIndex = cells.indexOf(before);
  const toIndex = cells.indexOf(after);
  if (fromIndex === -1 || toIndex === -1) return null;
  return toIndex - fromIndex;
}

export async function calendarPattern(run: PatternRun): Promise<void> {
  const grids = gridsOf(run);
  if (grids.length === 0) {
    run.problem(run.root, 'has no calendar grid (role="grid") (APG date picker dialog).');
    return;
  }

  for (const grid of grids) {
    run.requireName(grid, "date picker dialog");
    const headers = withRole(grid, ["columnheader"]);
    if (headers.length !== 7) {
      run.problem(
        grid,
        `has ${headers.length} columnheader elements; a calendar grid has 7 weekday headers (APG date picker dialog).`,
      );
    }
    for (const header of headers) {
      run.requireName(header, "date picker dialog");
    }

    const rows = withRole(grid, ["row"]);
    if (rows.length < 2) {
      run.problem(
        grid,
        `has ${rows.length} rows; a calendar grid needs a weekday header row and week rows (APG date picker dialog).`,
      );
    }

    const cells = withRole(grid, ["gridcell"]);
    if (cells.length === 0) {
      run.problem(grid, "has no gridcell elements (APG date picker dialog).");
    }
    for (const cell of cells) {
      run.requireName(cell, "date picker dialog");
      if (cell.hasAttribute("tabindex")) {
        const selected = cell.getAttribute("aria-selected");
        if (selected !== "true" && selected !== "false") {
          run.problem(
            cell,
            'is focusable in the calendar grid but has no aria-selected ("true" or "false") (APG date picker dialog).',
          );
        }
      }
    }
  }

  const allDisabled = grids.every((grid) => isDisabled(grid));
  const stops = grids.flatMap((grid) => tabStops(grid));
  if (allDisabled) {
    if (stops.length > 0) {
      run.problem(
        grids[0],
        `is disabled but has ${stops.length} tab stops (APG date picker dialog).`,
      );
    }
    return;
  }

  if (stops.length !== 1) {
    run.problem(
      grids[0],
      `has ${stops.length} tab stops; a calendar grid has exactly one roving tab stop (APG date picker dialog).`,
    );
  }
  const stop = stops[0];
  if (!stop) return;
  if (roleOf(stop) !== "gridcell") {
    run.problem(stop, "holds the calendar grid's tab stop but is not a gridcell (APG date picker dialog).");
    return;
  }

  await run.focus(stop);

  const rtl = isRtl(grids[0]!);
  const nextDay = rtl ? "ArrowLeft" : "ArrowRight";
  const prevDay = rtl ? "ArrowRight" : "ArrowLeft";

  const startCell = activeGridCell(run);
  if (!startCell) {
    run.problem(run.active, "did not land on a gridcell when focusing the calendar tab stop.");
    return;
  }
  const startName = accessibleName(startCell);

  await run.press(nextDay);
  const afterNext = activeGridCell(run);
  if (!afterNext) {
    run.problem(run.active, `after ${nextDay}, focus left the calendar gridcells (APG date picker dialog).`);
    return;
  }
  const afterNextName = accessibleName(afterNext);
  const movedNext = afterNextName !== startName;
  if (movedNext && startCell.isConnected) {
    const delta = sameRowOrder(startCell, afterNext);
    if (delta !== null && delta !== 1) {
      run.problem(
        afterNext,
        `${nextDay} moved by ${delta} columns instead of +1 (APG date picker dialog).`,
      );
    }
  }

  await run.press(prevDay);
  const afterPrev = activeGridCell(run);
  if (!afterPrev) {
    run.problem(run.active, `after ${prevDay}, focus left the calendar gridcells (APG date picker dialog).`);
    return;
  }
  const afterPrevName = accessibleName(afterPrev);
  if (movedNext) {
    if (afterPrevName !== startName) {
      run.problem(
        afterPrev,
        `${prevDay} should return to "${startName}", but landed on "${afterPrevName}" (APG date picker dialog).`,
      );
    }
  } else if (afterPrevName === startName) {
    run.problem(
      startCell,
      `${nextDay} and ${prevDay} did not move focus to another day (APG date picker dialog).`,
    );
  }

  const beforeVert = activeGridCell(run);
  const beforeVertName = beforeVert ? accessibleName(beforeVert) : "";
  await run.press("ArrowDown");
  const afterDown = activeGridCell(run);
  if (!afterDown) {
    run.problem(run.active, "after ArrowDown, focus left the calendar gridcells (APG date picker dialog).");
    return;
  }
  const movedDown = accessibleName(afterDown) !== beforeVertName;
  await run.press("ArrowUp");
  const afterUp = activeGridCell(run);
  if (!afterUp) {
    run.problem(run.active, "after ArrowUp, focus left the calendar gridcells (APG date picker dialog).");
    return;
  }
  if (movedDown && accessibleName(afterUp) !== beforeVertName) {
    run.problem(
      afterUp,
      `ArrowUp should return to "${beforeVertName}", but landed on "${accessibleName(afterUp)}" (APG date picker dialog).`,
    );
  } else if (!movedDown && accessibleName(afterUp) === beforeVertName) {
    run.problem(
      beforeVert,
      "ArrowDown and ArrowUp did not move focus between weeks (APG date picker dialog).",
    );
  }

  await run.press("Home");
  const afterHome = activeGridCell(run);
  if (!afterHome) {
    run.problem(run.active, "after Home, focus left the calendar gridcells (APG date picker dialog).");
    return;
  }
  const homeName = accessibleName(afterHome);
  await run.press("End");
  const afterEnd = activeGridCell(run);
  if (!afterEnd) {
    run.problem(run.active, "after End, focus left the calendar gridcells (APG date picker dialog).");
    return;
  }
  if (accessibleName(afterEnd) === homeName) {
    const row = afterHome.closest('[role="row"], tr');
    const focusableInRow = row
      ? [...row.querySelectorAll('[role="gridcell"][tabindex]')]
      : [];
    if (focusableInRow.length > 1) {
      run.problem(
        afterEnd,
        "Home and End landed on the same day in a week with multiple focusable days (APG date picker dialog).",
      );
    }
  }

  const beforePageName = accessibleName(afterEnd);
  await run.press("PageDown");
  const afterPageDown = activeGridCell(run);
  if (!afterPageDown) {
    run.problem(run.active, "after PageDown, focus dropped on month turn (APG date picker dialog).");
    return;
  }
  const pageDownName = accessibleName(afterPageDown);
  await run.press("PageUp");
  const afterPageUp = activeGridCell(run);
  if (!afterPageUp) {
    run.problem(run.active, "after PageUp, focus dropped on month turn (APG date picker dialog).");
    return;
  }
  if (pageDownName === beforePageName && accessibleName(afterPageUp) === beforePageName) {
    run.problem(
      afterEnd,
      "PageDown and PageUp did not move focus across months (APG date picker dialog).",
    );
  }

  const isReadonly = gridsOf(run).some((grid) => grid.getAttribute("aria-readonly") === "true");
  if (!isReadonly) {
    for (const selectKey of ["Enter", "Space"] as const) {
      const current = activeGridCell(run);
      if (current && !isDisabled(current)) {
        if (current.getAttribute("aria-selected") === "true") {
          await run.press(nextDay);
        }
        const target = activeGridCell(run);
        if (target && !isDisabled(target) && target.getAttribute("aria-selected") !== "true") {
          await run.press(selectKey);
          const afterSelect = activeGridCell(run);
          if (!afterSelect || afterSelect.getAttribute("aria-selected") !== "true") {
            run.problem(
              target,
              `${selectKey} on an enabled day did not set aria-selected="true" (APG date picker dialog).`,
            );
          }
        }
      }
    }
  }

  const finalStops = gridsOf(run).flatMap((grid) => tabStops(grid));
  if (finalStops.length !== 1) {
    run.problem(
      gridsOf(run)[0],
      `after keyboard navigation, calendar has ${finalStops.length} tab stops instead of 1 (APG date picker dialog).`,
    );
  }
}
