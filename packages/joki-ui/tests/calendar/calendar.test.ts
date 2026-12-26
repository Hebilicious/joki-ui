import { cleanup, hydrate, render, renderToHtml, waitFor, within } from "@joki-ui/vapor-testing";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import {
  JokiCalendarDay,
  JokiCalendarGrid,
  JokiCalendarHeading,
  JokiCalendarMonthSelect,
  JokiCalendarNext,
  JokiCalendarPrevious,
  JokiCalendarWeekday,
  JokiCalendarWeekdays,
  JokiCalendarWeeks,
  JokiCalendarYearSelect,
} from "../../src/index.ts";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import CalendarPlayground from "./fixtures/CalendarPlayground.vue";
import CalendarSsr from "./fixtures/CalendarSsr.vue";

const TODAY = "2026-10-16";

afterEach(() => {
  cleanup();
});

function dayCell(container: ParentNode, iso: string, options: { outside?: boolean } = {}): HTMLElement {
  const selector =
    options.outside === true
      ? `[role="gridcell"][data-value="${iso}"][data-outside]`
      : options.outside === false
        ? `[role="gridcell"][data-value="${iso}"]:not([data-outside])`
        : `[role="gridcell"][data-value="${iso}"]`;
  const cell = container.querySelector<HTMLElement>(selector);
  if (cell === null) throw new Error(`Missing day cell ${iso} (${selector})`);
  return cell;
}

function gridStops(container: ParentNode): string[] {
  return [...container.querySelectorAll<HTMLElement>('[role="gridcell"][tabindex="0"]')].map(
    (el) => el.dataset.value ?? "",
  );
}

function selectedValues(container: ParentNode): string[] {
  return [
    ...container.querySelectorAll<HTMLElement>('[role="gridcell"][aria-selected="true"]'),
  ].map((el) => el.dataset.value ?? "");
}

function headingEl(container: ParentNode): HTMLElement {
  return container.querySelector<HTMLElement>("h2")!;
}

function statusText(container: ParentNode): string {
  return container.querySelector<HTMLElement>(".status")?.textContent?.trim() ?? "";
}

describe("JokiCalendar core behavior", () => {
  test("the calendar shows a month as a grid of days under weekday headers", () => {
    const view = render(CalendarPlayground);
    expect(headingEl(view.container).textContent?.trim()).toBe("October 2026");
    const grid = within(view.container).getByRole("grid", { name: "October 2026" });
    const headers = within(grid).getAllByRole("columnheader");
    expect(headers.map((el) => el.textContent?.trim())).toEqual([
      "Sun",
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
    ]);
    expect(headers[0]?.getAttribute("aria-label")).toBe("Sunday");
    expect(dayCell(view.container, "2026-10-16").textContent?.trim()).toBe("16");
    expect(dayCell(view.container, TODAY).getAttribute("aria-current")).toBe("date");
    expect(dayCell(view.container, TODAY).getAttribute("data-today")).toBe("");
    expect(dayCell(view.container, TODAY).getAttribute("data-state")).toBe("unselected");
  });

  test("the selected date holds the tab stop, else today", async () => {
    const withSelection = render(CalendarPlayground, { props: { initialValue: "2026-10-20" } });
    expect(gridStops(withSelection.container)).toEqual(["2026-10-20"]);
    within(withSelection.container).getByRole("button", { name: "Next month" }).focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(dayCell(withSelection.container, "2026-10-20"));

    cleanup();
    const withoutSelection = render(CalendarPlayground);
    expect(gridStops(withoutSelection.container)).toEqual([TODAY]);
  });

  test("Tab leaves the grid after one stop", async () => {
    const view = render(CalendarPlayground);
    dayCell(view.container, TODAY).focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(
      within(view.container).getByRole("button", { name: "Jump to 2027" }),
    );
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(dayCell(view.container, TODAY));
  });

  test("arrow keys move focus by day and week", async () => {
    const view = render(CalendarPlayground);
    dayCell(view.container, "2026-10-16").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-17"));
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-24"));
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-23"));
    await userEvent.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-16"));
    expect(gridStops(view.container)).toEqual(["2026-10-16"]);
  });

  test("moving past the month's edge shows the next month and focuses the day there", async () => {
    const view = render(CalendarPlayground, { props: { initialValue: "2026-10-31" } });
    dayCell(view.container, "2026-10-31", { outside: false }).focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => {
      expect(headingEl(view.container).textContent?.trim()).toBe("November 2026");
      expect(document.activeElement).toBe(dayCell(view.container, "2026-11-01", { outside: false }));
    });
    expect(statusText(view.container)).toBe("month:2026-11:list-navigation");
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() => {
      expect(headingEl(view.container).textContent?.trim()).toBe("October 2026");
      expect(document.activeElement).toBe(dayCell(view.container, "2026-10-25", { outside: false }));
    });
  });

  test("Page Up and Page Down move by month, and with Shift by year", async () => {
    const view = render(CalendarPlayground);
    dayCell(view.container, "2026-10-16").focus();
    await userEvent.keyboard("{PageDown}");
    await waitFor(() =>
      expect(document.activeElement).toBe(dayCell(view.container, "2026-11-16", { outside: false })),
    );
    await userEvent.keyboard("{Shift>}{PageDown}{/Shift}");
    await waitFor(() =>
      expect(document.activeElement).toBe(dayCell(view.container, "2027-11-16", { outside: false })),
    );
    await userEvent.keyboard("{PageUp}");
    await waitFor(() =>
      expect(document.activeElement).toBe(dayCell(view.container, "2027-10-16", { outside: false })),
    );
    await userEvent.keyboard("{Shift>}{PageUp}{/Shift}");
    await waitFor(() =>
      expect(document.activeElement).toBe(dayCell(view.container, "2026-10-16", { outside: false })),
    );
  });

  test("the day of the month stays the same, or the month's last, when moving by month", async () => {
    const view = render(CalendarPlayground, {
      props: { initialValue: "2027-01-31", initialMonth: "2027-01" },
    });
    dayCell(view.container, "2027-01-31", { outside: false }).focus();
    await userEvent.keyboard("{PageDown}");
    await waitFor(() =>
      expect(document.activeElement).toBe(dayCell(view.container, "2027-02-28", { outside: false })),
    );
  });

  test("Home and End go to the first and last day of the week", async () => {
    const view = render(CalendarPlayground);
    dayCell(view.container, "2026-10-14").focus();
    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-11"));
    await userEvent.keyboard("{End}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-17"));
  });

  test("the week starts on the locale's first day", async () => {
    const view = render(CalendarPlayground, { props: { lang: "de-DE" } });
    await waitFor(() => expect(headingEl(view.container).textContent?.trim()).toBe("Oktober 2026"));
    const headers = within(view.container).getAllByRole("columnheader");
    expect(headers.map((el) => el.textContent?.trim())).toEqual([
      "Mo",
      "Di",
      "Mi",
      "Do",
      "Fr",
      "Sa",
      "So",
    ]);
  });

  test("pressing a day selects it", async () => {
    const view = render(CalendarPlayground);
    await userEvent.click(dayCell(view.container, "2026-10-20"));
    expect(statusText(view.container)).toBe("value:2026-10-20:item-press");
    expect(selectedValues(view.container)).toEqual(["2026-10-20"]);
    expect(dayCell(view.container, "2026-10-20").getAttribute("data-state")).toBe("selected");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-20"));
  });

  for (const key of ["Enter", " "] as const) {
    test(`${key === " " ? "Space" : key} on a focused day selects it`, async () => {
      const view = render(CalendarPlayground);
      dayCell(view.container, "2026-10-16").focus();
      await userEvent.keyboard("{ArrowRight}");
      await userEvent.keyboard(key === " " ? " " : "{Enter}");
      expect(statusText(view.container)).toBe("value:2026-10-17:item-press");
      expect(selectedValues(view.container)).toEqual(["2026-10-17"]);
    });
  }

  test("Previous and Next show the month before and after, and the heading announces it", async () => {
    const view = render(CalendarPlayground);
    expect(headingEl(view.container).getAttribute("aria-live")).toBe("polite");
    await userEvent.click(within(view.container).getByRole("button", { name: "Next month" }));
    expect(headingEl(view.container).textContent?.trim()).toBe("November 2026");
    expect(statusText(view.container)).toBe("month:2026-11:next-press");

    const prev = within(view.container).getByRole("button", { name: "Previous month" });
    await userEvent.click(prev);
    await userEvent.click(prev);
    expect(headingEl(view.container).textContent?.trim()).toBe("September 2026");
    expect(statusText(view.container)).toBe("month:2026-09:previous-press");
    expect(gridStops(view.container)).toEqual(["2026-09-01"]);
  });

  test("min and max stop keys there, and Previous and Next at their months", async () => {
    const view = render(CalendarPlayground, {
      props: { min: "2026-10-10", max: "2026-10-20", initialValue: "2026-10-12" },
    });
    expect(
      within(view.container).getByRole("button", { name: "Previous month" }).getAttribute("aria-disabled"),
    ).toBe("true");
    expect(
      within(view.container).getByRole("button", { name: "Next month" }).getAttribute("aria-disabled"),
    ).toBe("true");
    expect(dayCell(view.container, "2026-10-09").getAttribute("aria-disabled")).toBe("true");

    dayCell(view.container, "2026-10-12").focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-10"));
    await userEvent.keyboard("{PageDown}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-20"));
    dayCell(view.container, "2026-10-21").click();
    expect(statusText(view.container)).toBe("");
  });

  test("unavailable dates can be focused but not selected", async () => {
    const view = render(CalendarPlayground, {
      props: { unavailable: { weekday: [0, 6] } },
    });
    expect(dayCell(view.container, "2026-10-17").getAttribute("aria-disabled")).toBe("true");
    expect(dayCell(view.container, "2026-10-17").hasAttribute("data-unavailable")).toBe(true);

    dayCell(view.container, "2026-10-16").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-17"));
    await userEvent.keyboard("{Enter}");
    dayCell(view.container, "2026-10-18").click();
    expect(statusText(view.container)).toBe("");
  });

  test("in multiple mode, presses toggle dates", async () => {
    const view = render(CalendarPlayground, { props: { mode: "multiple" } });
    expect(within(view.container).getByRole("grid").getAttribute("aria-multiselectable")).toBe(
      "true",
    );
    await userEvent.click(dayCell(view.container, "2026-10-20"));
    await userEvent.click(dayCell(view.container, "2026-10-02"));
    expect(statusText(view.container)).toBe("value:2026-10-02,2026-10-20:item-press");
    await userEvent.click(dayCell(view.container, "2026-10-20"));
    expect(statusText(view.container)).toBe("value:2026-10-02:item-press");
  });

  test("in range mode, two presses pick a range, previewed in between", async () => {
    const view = render(CalendarPlayground, { props: { mode: "range" } });
    await userEvent.click(dayCell(view.container, "2026-10-16"));
    await userEvent.hover(dayCell(view.container, "2026-10-19"));
    expect(dayCell(view.container, "2026-10-17").hasAttribute("data-range-middle")).toBe(true);
    expect(dayCell(view.container, "2026-10-17").hasAttribute("data-preview")).toBe(true);
    expect(statusText(view.container)).toBe("");

    await userEvent.click(dayCell(view.container, "2026-10-19"));
    expect(statusText(view.container)).toBe("value:2026-10-16,2026-10-19:item-press");
    expect(selectedValues(view.container)).toEqual([
      "2026-10-16",
      "2026-10-17",
      "2026-10-18",
      "2026-10-19",
    ]);
    expect(dayCell(view.container, "2026-10-16").hasAttribute("data-range-start")).toBe(true);
    expect(dayCell(view.container, "2026-10-19").hasAttribute("data-range-end")).toBe(true);
  });

  test("in range mode, keys preview the end and Escape drops the start", async () => {
    const view = render(CalendarPlayground, {
      props: { mode: "range", initialValue: ["2026-10-05", "2026-10-07"] },
    });
    dayCell(view.container, "2026-10-05").focus();
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(dayCell(view.container, "2026-10-13").hasAttribute("data-range-middle")).toBe(true);
    await userEvent.keyboard("{Escape}");
    expect(selectedValues(view.container)).toEqual(["2026-10-05", "2026-10-06", "2026-10-07"]);

    await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
    expect(statusText(view.container)).toBe("value:2026-10-14,2026-10-21:item-press");
  });

  test("a range keeps to its fewest and most days, and keeps its start", async () => {
    const view = render(CalendarPlayground, {
      props: { mode: "range", minDays: 3, maxDays: 5 },
    });
    await userEvent.click(dayCell(view.container, "2026-10-12"));
    expect(dayCell(view.container, "2026-10-13").getAttribute("aria-disabled")).toBe("true");
    expect(dayCell(view.container, "2026-10-19").getAttribute("aria-disabled")).toBe("true");
    expect(dayCell(view.container, "2026-10-14").getAttribute("aria-disabled")).toBeNull();

    dayCell(view.container, "2026-10-13").click();
    expect(statusText(view.container)).toBe("");
    dayCell(view.container, "2026-10-19").click();
    expect(statusText(view.container)).toBe("");
    await userEvent.click(dayCell(view.container, "2026-10-15"));
    expect(statusText(view.container)).toBe("value:2026-10-12,2026-10-15:item-press");
  });

  test("two months show side by side, and focus moves between them without turning", async () => {
    const view = render(CalendarPlayground, { props: { months: 2 } });
    expect(headingEl(view.container).textContent?.trim()).toMatch(/October\s–\sNovember 2026/);
    expect(within(view.container).getAllByRole("grid")).toHaveLength(2);
    dayCell(view.container, "2026-10-31", { outside: false }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-11-01", { outside: false }));
    expect(headingEl(view.container).textContent?.trim()).toMatch(/October\s–\sNovember 2026/);

    await userEvent.keyboard("{PageDown}");
    await waitFor(() => {
      expect(document.activeElement).toBe(dayCell(view.container, "2026-12-01", { outside: false }));
      expect(headingEl(view.container).textContent?.trim()).toMatch(/November\s–\sDecember 2026/);
    });
  });

  test("pressing a day of the next month selects it and shows its month", async () => {
    const view = render(CalendarPlayground, { props: { initialMonth: "2026-09" } });
    await userEvent.click(dayCell(view.container, "2026-10-01", { outside: true }));
    await waitFor(() => {
      expect(headingEl(view.container).textContent?.trim()).toBe("October 2026");
      expect(document.activeElement).toBe(dayCell(view.container, "2026-10-01", { outside: false }));
    });
    expect(statusText(view.container)).toBe("month:2026-10:item-press");
    expect(selectedValues(view.container)).toEqual(["2026-10-01"]);
  });

  test("pressing another month's day before min keeps the month shown", () => {
    const view = render(CalendarPlayground, { props: { min: "2026-10-01" } });
    const before = dayCell(view.container, "2026-09-28", { outside: true });
    expect(before.getAttribute("aria-disabled")).toBe("true");
    before.click();
    expect(headingEl(view.container).textContent?.trim()).toBe("October 2026");
    expect(statusText(view.container)).toBe("");
  });

  test("pressing another month's day before min leaves focus on the day that had it", async () => {
    const view = render(CalendarPlayground, { props: { min: "2026-10-01" } });
    dayCell(view.container, "2026-10-16").focus();
    const before = dayCell(view.container, "2026-09-28", { outside: true });
    await userEvent.click(before, { force: true });
    expect(headingEl(view.container).textContent?.trim()).toBe("October 2026");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-16"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-17"));
  });

  test("a controlled calendar shows what the app passes", async () => {
    const view = render(CalendarPlayground, {
      props: { controlled: true, initialValue: "2026-10-31" },
    });
    dayCell(view.container, "2026-10-31", { outside: false }).focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() =>
      expect(document.activeElement).toBe(dayCell(view.container, "2026-11-01", { outside: false })),
    );
    await userEvent.keyboard("{Enter}");
    expect(statusText(view.container)).toBe("value:2026-11-01:item-press");
    expect(selectedValues(view.container)).toEqual(["2026-11-01"]);
  });

  test("a controller turns to a date and focuses it", async () => {
    const view = render(CalendarPlayground);
    await userEvent.click(within(view.container).getByRole("button", { name: "Jump to 2027" }));
    await waitFor(() => {
      expect(headingEl(view.container).textContent?.trim()).toBe("January 2027");
      expect(document.activeElement).toBe(dayCell(view.container, "2027-01-15", { outside: false }));
    });
  });

  test("a disabled calendar has no tab stop and selects nothing", () => {
    const view = render(CalendarPlayground, { props: { disabled: true } });
    expect(gridStops(view.container)).toEqual([]);
    dayCell(view.container, "2026-10-20").click();
    expect(statusText(view.container)).toBe("");
    expect(
      within(view.container).getByRole("button", { name: "Next month" }).getAttribute("aria-disabled"),
    ).toBe("true");
  });

  test("an ancestor disabled fieldset disables the calendar", async () => {
    const view = render(CalendarPlayground, { props: { fieldsetDisabled: true } });
    await waitFor(() => expect(gridStops(view.container)).toEqual([]));
    expect(view.container.querySelector(".calendar-root")?.hasAttribute("data-disabled")).toBe(true);
    dayCell(view.container, "2026-10-20").click();
    expect(statusText(view.container)).toBe("");
  });

  test("a read-only calendar moves focus but selects nothing", async () => {
    const view = render(CalendarPlayground, { props: { readonly: true } });
    expect(within(view.container).getByRole("grid").getAttribute("aria-readonly")).toBe("true");
    dayCell(view.container, TODAY).focus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-17"));
    expect(statusText(view.container)).toBe("");
  });

  test("cancelable valueChange, monthChange, focusedChange, and anchorChange keep state unchanged", async () => {
    const cancelVal = render(CalendarPlayground, { props: { cancelValue: true } });
    await userEvent.click(dayCell(cancelVal.container, "2026-10-20"));
    expect(selectedValues(cancelVal.container)).toEqual([]);

    cleanup();
    const cancelMo = render(CalendarPlayground, {
      props: { cancelMonth: true, initialValue: "2026-10-31" },
    });
    await userEvent.click(within(cancelMo.container).getByRole("button", { name: "Next month" }));
    expect(headingEl(cancelMo.container).textContent?.trim()).toBe("October 2026");
    dayCell(cancelMo.container, "2026-10-31", { outside: false }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(headingEl(cancelMo.container).textContent?.trim()).toBe("October 2026");
    expect(document.activeElement).toBe(dayCell(cancelMo.container, "2026-10-31", { outside: false }));
    await userEvent.keyboard("{Enter}");
    expect(selectedValues(cancelMo.container)).toEqual(["2026-10-31"]);

    cleanup();
    const cancelFoc = render(CalendarPlayground, { props: { cancelFocus: true } });
    dayCell(cancelFoc.container, TODAY).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(dayCell(cancelFoc.container, TODAY));

    cleanup();
    const cancelAnc = render(CalendarPlayground, { props: { mode: "range", cancelAnchor: true } });
    await userEvent.click(dayCell(cancelAnc.container, "2026-10-16"));
    expect(selectedValues(cancelAnc.container)).toEqual([]);
  });

  test("range validation terminates at the 9999-12-31 ISO ceiling and controlled range replacement clears active preview", async () => {
    const maxRange = render(CalendarPlayground, {
      props: { mode: "range", months: 2, initialMonth: "9999-12", today: "9999-12-30" },
    });
    expect(maxRange.container.querySelectorAll('[role="gridcell"][data-value="9999-12-31"]')).toHaveLength(1);
    await userEvent.click(dayCell(maxRange.container, "9999-12-30"));
    await userEvent.click(dayCell(maxRange.container, "9999-12-31"));
    expect(statusText(maxRange.container)).toBe("value:9999-12-30,9999-12-31:item-press");
    expect(gridStops(maxRange.container)).toEqual(["9999-12-31"]);

    cleanup();
    const controlledRange = render(CalendarPlayground, {
      props: {
        mode: "range",
        controlled: true,
        initialValue: ["2026-10-05", "2026-10-07"],
      },
    });
    await userEvent.click(dayCell(controlledRange.container, "2026-10-12"));
    await userEvent.hover(dayCell(controlledRange.container, "2026-10-15"));
    expect(dayCell(controlledRange.container, "2026-10-13").hasAttribute("data-preview")).toBe(true);

    await controlledRange.rerender({
      mode: "range",
      controlled: true,
      initialValue: ["2026-10-02", "2026-10-04"],
    });
    expect(dayCell(controlledRange.container, "2026-10-13").hasAttribute("data-preview")).toBe(false);
    expect(selectedValues(controlledRange.container)).toEqual([
      "2026-10-02",
      "2026-10-03",
      "2026-10-04",
    ]);
    await userEvent.click(dayCell(controlledRange.container, "2026-10-20"));
    expect(selectedValues(controlledRange.container)).toEqual(["2026-10-20"]);
  });

  test("custom composed slots render every part and preserve custom labels and classes", async () => {
    const view = render(CalendarPlayground, { props: { customSlots: true } });
    expect(within(view.container).getByRole("button", { name: "Earlier" }).textContent?.trim()).toBe(
      "Prev",
    );
    expect(within(view.container).getByRole("button", { name: "Later" }).textContent?.trim()).toBe(
      "Next",
    );
    expect(view.container.querySelectorAll(".custom-weekday")).toHaveLength(7);
    expect(view.container.querySelectorAll(".custom-day").length).toBeGreaterThanOrEqual(28);
    await userEvent.click(within(view.container).getByRole("button", { name: "Later" }));
    expect(view.container.querySelector(".custom-heading")?.textContent?.trim()).toBe("November 2026");
  });
});

describe("JokiCalendar month and year selects", () => {
  test("they show the first month shown and turn the calendar, with the select-change reason", async () => {
    const view = render(CalendarPlayground, { props: { selects: true } });
    const monthSelect = within(view.container).getByRole<HTMLSelectElement>("combobox", {
      name: "Month",
    });
    const yearSelect = within(view.container).getByRole<HTMLSelectElement>("combobox", {
      name: "Year",
    });

    expect(monthSelect.value).toBe("10");
    expect(yearSelect.value).toBe("2026");

    await userEvent.selectOptions(monthSelect, "2");
    expect(headingEl(view.container).textContent?.trim()).toBe("February 2026");
    expect(statusText(view.container)).toBe("month:2026-02:select-change");

    await userEvent.selectOptions(yearSelect, "2018");
    expect(headingEl(view.container).textContent?.trim()).toBe("February 2018");
    expect(monthSelect.value).toBe("2");

    await userEvent.click(within(view.container).getByRole("button", { name: "Next month" }));
    expect(monthSelect.value).toBe("3");
  });

  test("years run from min to max, and months past them are disabled", async () => {
    const view = render(CalendarPlayground, {
      props: { selects: true, min: "2024-03-10", max: "2026-11-02" },
    });
    const monthSelect = within(view.container).getByRole<HTMLSelectElement>("combobox", {
      name: "Month",
    });
    const yearSelect = within(view.container).getByRole<HTMLSelectElement>("combobox", {
      name: "Year",
    });

    expect([...yearSelect.options].map((option) => option.textContent?.trim())).toEqual([
      "2024",
      "2025",
      "2026",
    ]);
    const decemberOption = [...monthSelect.options].find(
      (option) => option.textContent?.trim() === "December",
    );
    expect(decemberOption?.disabled).toBe(true);

    await userEvent.selectOptions(yearSelect, "2024");
    expect(headingEl(view.container).textContent?.trim()).toBe("October 2024");
    await userEvent.selectOptions(monthSelect, "3");
    expect(headingEl(view.container).textContent?.trim()).toBe("March 2024");
  });

  test("they follow the page's language", async () => {
    const view = render(CalendarPlayground, { props: { selects: true, lang: "de" } });
    const monthSelect = within(view.container).getByRole<HTMLSelectElement>("combobox", {
      name: "Month",
    });
    await waitFor(() => {
      const selected = monthSelect.selectedOptions[0];
      expect(selected?.textContent?.trim()).toBe("Oktober");
    });
  });

  test("canceled month or year select changes restore the displayed option", async () => {
    const view = render(CalendarPlayground, { props: { selects: true, cancelMonth: true } });
    const monthSelect = within(view.container).getByRole<HTMLSelectElement>("combobox", {
      name: "Month",
    });
    const yearSelect = within(view.container).getByRole<HTMLSelectElement>("combobox", {
      name: "Year",
    });
    await userEvent.selectOptions(monthSelect, "2");
    expect(monthSelect.value).toBe("10");
    expect(headingEl(view.container).textContent?.trim()).toBe("October 2026");
    await userEvent.selectOptions(yearSelect, "2020");
    expect(yearSelect.value).toBe("2026");
    expect(headingEl(view.container).textContent?.trim()).toBe("October 2026");
  });
});

describe("JokiCalendar RTL", () => {
  test("Left and Right swap in a right-to-left page", async () => {
    const view = render(CalendarPlayground, { props: { dir: "rtl" } });
    dayCell(view.container, TODAY).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-17"));
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(document.activeElement).toBe(dayCell(view.container, "2026-10-15"));
  });

  test("the first day of the week sits on the right in a right-to-left page", () => {
    const view = render(CalendarPlayground, { props: { dir: "rtl" } });
    const first = dayCell(view.container, "2026-10-11").getBoundingClientRect();
    const second = dayCell(view.container, "2026-10-12").getBoundingClientRect();
    expect(first.x).toBeGreaterThan(second.x);
    expect(headingEl(view.container).textContent?.trim()).toBe("October 2026");
  });

  test("moving past the month's edge in a right-to-left page shows the next month", async () => {
    const view = render(CalendarPlayground, {
      props: { dir: "rtl", initialValue: "2026-10-31" },
    });
    dayCell(view.container, "2026-10-31", { outside: false }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => {
      expect(document.activeElement).toBe(dayCell(view.container, "2026-11-01", { outside: false }));
      expect(headingEl(view.container).textContent?.trim()).toBe("November 2026");
    });
  });
});

describe("JokiCalendar enhancements", () => {
  test("keys pressed without waiting still land on the right day", async () => {
    const view = render(CalendarPlayground);
    const start = dayCell(view.container, "2026-10-16");
    start.focus();
    for (const key of ["PageDown", "PageDown", "ArrowRight", "ArrowDown", "PageUp"]) {
      (document.activeElement ?? start).dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
    }
    await waitFor(() =>
      expect(document.activeElement).toBe(dayCell(view.container, "2026-11-24", { outside: false })),
    );
  });

  test("a day of next month takes focus even when its month renders after the key", async () => {
    const view = render(CalendarPlayground, {
      props: {
        controlled: true,
        initialValue: "2026-10-31",
        initialMonth: "2026-10",
        delayMonthMs: 15,
      },
    });
    dayCell(view.container, "2026-10-31", { outside: false }).focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => {
      expect(headingEl(view.container).textContent?.trim()).toBe("November 2026");
      expect(document.activeElement).toBe(dayCell(view.container, "2026-11-07", { outside: false }));
    });
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() => {
      expect(headingEl(view.container).textContent?.trim()).toBe("October 2026");
      expect(document.activeElement).toBe(dayCell(view.container, "2026-10-31", { outside: false }));
    });
  });
});

describe("JokiCalendar accessibility and WAI-ARIA pattern", () => {
  test("days are named by their full date, and the steps by their labels", () => {
    const view = render(CalendarPlayground);
    expect(
      within(view.container).getByRole("gridcell", { name: "Friday, October 16, 2026" }),
    ).toBeTruthy();
    expect(within(view.container).getByRole("button", { name: "Previous month" })).toBeTruthy();
    expect(within(view.container).getByRole("button", { name: "Next month" })).toBeTruthy();
  });

  test("exposes the complete semantic accessibility tree for February 2026", () => {
    const view = render(CalendarPlayground, {
      props: { initialMonth: "2026-02", initialValue: "2026-02-10", today: "2026-02-10" },
    });
    expect(within(view.container).getByRole("heading", { level: 2, name: "February 2026" })).toBeTruthy();
    const grid = within(view.container).getByRole("grid", { name: "February 2026" });
    const headers = within(grid).getAllByRole("columnheader");
    expect(headers.map((el) => el.getAttribute("aria-label"))).toEqual([
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ]);
    const rows = within(grid).getAllByRole("row");
    expect(rows).toHaveLength(5);
    const feb10 = within(grid).getByRole("gridcell", { name: "Tuesday, February 10, 2026" });
    expect(feb10.getAttribute("aria-selected")).toBe("true");
    expect(feb10.getAttribute("aria-current")).toBe("date");
    expect(within(grid).getAllByRole("gridcell")).toHaveLength(28);
  });

  test("passes the calendar WAI-ARIA pattern in both LTR and RTL across modes", async () => {
    await checkPatternInBothDirections("calendar", async (container) => {
      render(CalendarPlayground, { container });
      return container.querySelector(".calendar-root")!;
    });

    await checkPatternInBothDirections("calendar", async (container) => {
      render(CalendarPlayground, { container, props: { mode: "multiple", initialValue: ["2026-10-10"] } });
      return container.querySelector(".calendar-root")!;
    });

    await checkPatternInBothDirections("calendar", async (container) => {
      render(CalendarPlayground, { container, props: { mode: "range" } });
      return container.querySelector(".calendar-root")!;
    });

    await checkPatternInBothDirections("calendar", async (container) => {
      render(CalendarPlayground, { container, props: { months: 2 } });
      return container.querySelector(".calendar-root")!;
    });

    await checkPatternInBothDirections("calendar", async (container) => {
      render(CalendarPlayground, { container, props: { readonly: true } });
      return container.querySelector(".calendar-root")!;
    });
  });

  test("parts used outside JokiCalendar or JokiCalendarGrid throw clear family errors", () => {
    const cases: readonly [string, unknown, Record<string, unknown> | undefined][] = [
      ["<JokiCalendarHeading> must be used inside <JokiCalendar>", JokiCalendarHeading, undefined],
      ["<JokiCalendarPrevious> must be used inside <JokiCalendar>", JokiCalendarPrevious, undefined],
      ["<JokiCalendarNext> must be used inside <JokiCalendar>", JokiCalendarNext, undefined],
      [
        "<JokiCalendarMonthSelect> must be used inside <JokiCalendar>",
        JokiCalendarMonthSelect,
        undefined,
      ],
      [
        "<JokiCalendarYearSelect> must be used inside <JokiCalendar>",
        JokiCalendarYearSelect,
        undefined,
      ],
      ["<JokiCalendarGrid> must be used inside <JokiCalendar>", JokiCalendarGrid, undefined],
      [
        "<JokiCalendarDay> must be used inside <JokiCalendar>",
        JokiCalendarDay,
        { value: "2026-10-16" },
      ],
      [
        "<JokiCalendarWeekdays> must be used inside <JokiCalendarGrid>",
        JokiCalendarWeekdays,
        undefined,
      ],
      [
        "<JokiCalendarWeekday> must be used inside <JokiCalendarGrid>",
        JokiCalendarWeekday,
        { index: 0 },
      ],
      ["<JokiCalendarWeeks> must be used inside <JokiCalendarGrid>", JokiCalendarWeeks, undefined],
    ];

    for (const [message, Component, props] of cases) {
      expect(() => render(Component as never, props ? { props } : undefined)).toThrow(message);
      cleanup();
    }
  });
});

describe("JokiCalendar on the server", () => {
  test("a calendar hydrates without mismatches, with one tab stop", async () => {
    const props = { defaultValue: "2026-10-20", defaultMonth: "2026-10", today: TODAY };
    const html = await renderToHtml("./fixtures/CalendarSsr.vue", props);
    const { container } = await hydrate(CalendarSsr, { html, props });
    expect(gridStops(container)).toEqual(["2026-10-20"]);
    dayCell(container, "2026-10-20").focus();
    await userEvent.keyboard("{PageDown}");
    await waitFor(() =>
      expect(document.activeElement).toBe(dayCell(container, "2026-11-20", { outside: false })),
    );
  });

  test("a calendar showing two months hydrates without mismatches", async () => {
    const props = { months: 2, defaultMonth: "2026-10", today: TODAY };
    const html = await renderToHtml("./fixtures/CalendarSsr.vue", props);
    const { container } = await hydrate(CalendarSsr, { html, props });
    expect(within(container).getAllByRole("grid")).toHaveLength(2);
    expect(headingEl(container).textContent?.trim()).toMatch(/October\s–\sNovember 2026/);
  });

  test("a calendar in another language hydrates and then reads the page's language", async () => {
    const props = { lang: "de-DE", defaultMonth: "2026-10", today: TODAY };
    const html = await renderToHtml("./fixtures/CalendarSsr.vue", props);
    const { container } = await hydrate(CalendarSsr, { html, props });
    await waitFor(() => expect(headingEl(container).textContent?.trim()).toBe("Oktober 2026"));
    expect(dayCell(container, TODAY).getAttribute("aria-label")).toContain("Oktober");
  });

  test("omits aria-current on the server when today is not passed and hydrates without mismatch", async () => {
    const html = await renderToHtml("./fixtures/CalendarSsr.vue", { defaultMonth: undefined });
    expect(html).not.toContain('aria-current="date"');
    const { container } = await hydrate(CalendarSsr, { html, props: { defaultMonth: undefined } });
    expect(gridStops(container)).toHaveLength(1);
  });
});
