import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";
import {
  addDays,
  addMonths,
  addMonthsTo,
  addYears,
  clampDate,
  dateFormatter,
  dateParts,
  datePattern,
  daysBetween,
  daysInMonth,
  endOfMonth,
  endOfWeek,
  firstDayOfWeek,
  formatDate,
  formatDateRange,
  formatDateToParts,
  isISODate,
  isISOMonth,
  isSameMonth,
  isoDate,
  matchesDate,
  monthGrid,
  monthNames,
  monthOf,
  parseDate,
  startOfMonth,
  startOfWeek,
  todayDate,
  toISODate,
  weekday,
  weekdayNames,
} from "../../src/shared/date/index.ts";

describe("shared/date plain-date math", () => {
  test("validates ISO dates, leap years, and boundary years", () => {
    expect(isISODate("2026-10-16")).toBe(true);
    expect(isISODate("2024-02-29")).toBe(true);
    expect(isISODate("2000-02-29")).toBe(true);
    expect(isISODate("1900-02-29")).toBe(false);
    expect(isISODate("2026-02-29")).toBe(false);
    expect(isISODate("2026-02-30")).toBe(false);
    expect(isISODate("0000-01-01")).toBe(false);
    expect(isISODate("0001-01-01")).toBe(true);
    expect(isISODate("9999-12-31")).toBe(true);
    expect(isISODate("2026-1-5")).toBe(false);
    expect(isISODate(null)).toBe(false);
    expect(isISODate(123)).toBe(false);

    expect(dateParts("2026-10-16")).toEqual({ year: 2026, month: 10, day: 16 });
    expect(dateParts("2026-02-30")).toBeUndefined();
    expect(isoDate(2026, 10, 16)).toBe("2026-10-16");
    expect(isoDate(2026, 2, 29)).toBeUndefined();
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2026, 13)).toBe(0);
  });

  test("converts strings, Dates, and DateParts via toISODate", () => {
    expect(toISODate("2026-10-16")).toBe("2026-10-16");
    expect(toISODate("invalid")).toBeUndefined();
    expect(toISODate(new Date(2026, 9, 16))).toBe("2026-10-16");
    expect(toISODate(new Date(Number.NaN))).toBeUndefined();
    expect(toISODate({ year: 2026, month: 10, day: 16 })).toBe("2026-10-16");
    expect(toISODate(null)).toBeUndefined();
    expect(toISODate(undefined)).toBeUndefined();
  });

  test("adds days, months, and years with clamping at month ends and ISO limits", () => {
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDays("0001-01-01", -10)).toBe("0001-01-01");
    expect(addDays("9999-12-31", 10)).toBe("9999-12-31");

    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("0001-01-15", -1)).toBe("0001-01-01");
    expect(addMonths("9999-12-15", 1)).toBe("9999-12-31");

    expect(addYears("2024-02-29", 1)).toBe("2025-02-28");
    expect(addYears("2024-02-29", 4)).toBe("2028-02-29");
    expect(daysBetween("2026-10-16", "2026-10-20")).toBe(4);
    expect(daysBetween("2026-10-20", "2026-10-16")).toBe(-4);
  });

  test("computes weekdays, week boundaries, month boundaries, clampDate, and monthGrid", () => {
    expect(weekday("1970-01-01")).toBe(4);
    expect(weekday("2026-10-16")).toBe(5);
    expect(startOfWeek("2026-10-14", 0)).toBe("2026-10-11");
    expect(endOfWeek("2026-10-14", 0)).toBe("2026-10-17");
    expect(startOfWeek("2026-10-14", 1)).toBe("2026-10-12");
    expect(endOfWeek("2026-10-14", 1)).toBe("2026-10-18");

    expect(startOfMonth("2026-10-16")).toBe("2026-10-01");
    expect(endOfMonth("2026-02-10")).toBe("2026-02-28");
    expect(isSameMonth("2026-10-01", "2026-10-31")).toBe(true);
    expect(isSameMonth("2026-10-31", "2026-11-01")).toBe(false);

    expect(clampDate("2026-10-05", "2026-10-10", "2026-10-20")).toBe("2026-10-10");
    expect(clampDate("2026-10-25", "2026-10-10", "2026-10-20")).toBe("2026-10-20");
    expect(clampDate("2026-10-15", "2026-10-10", "2026-10-20")).toBe("2026-10-15");

    const febDynamic = monthGrid("2026-02-01", { weekStartsOn: 0, fixedWeeks: false });
    expect(febDynamic).toHaveLength(4);
    expect(febDynamic[0]?.[0]).toBe("2026-02-01");
    expect(febDynamic[3]?.[6]).toBe("2026-02-28");

    const febFixed = monthGrid("2026-02-01", { weekStartsOn: 0, fixedWeeks: true });
    expect(febFixed).toHaveLength(6);
  });

  test("addDays and daysBetween satisfy round-trip and week-boundary invariants", () => {
    const validDateArb = fc
      .record({
        year: fc.integer({ min: 1900, max: 2200 }),
        month: fc.integer({ min: 1, max: 12 }),
        day: fc.integer({ min: 1, max: 28 }),
      })
      .map(({ year, month, day }) => isoDate(year, month, day)!);

    fc.assert(
      fc.property(
        validDateArb,
        fc.integer({ min: -500, max: 500 }),
        fc.integer({ min: 0, max: 6 }),
        (date, delta, weekStart) => {
          const moved = addDays(date, delta);
          expect(daysBetween(date, moved)).toBe(delta);
          expect(addDays(moved, -delta)).toBe(date);
          const start = startOfWeek(date, weekStart);
          const end = endOfWeek(date, weekStart);
          expect(weekday(start)).toBe(weekStart);
          expect(daysBetween(start, end)).toBe(6);
          expect(date >= start && date <= end).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("shared/date locale week start and Intl formatting", () => {
  test("resolves firstDayOfWeek for regions and -u-fw- overrides", () => {
    expect(firstDayOfWeek("en-US")).toBe(0);
    expect(firstDayOfWeek("de-DE")).toBe(1);
    expect(firstDayOfWeek("en-US-u-fw-mon")).toBe(1);
    expect(firstDayOfWeek("de-DE-u-fw-sun")).toBe(0);
    expect(firstDayOfWeek("ar-EG")).toBe(6);
  });

  test("formats dates, ranges without thin spaces, month names, weekday names, and today", () => {
    expect(formatDate("2026-10-16", "en-US")).toBe("Friday, October 16, 2026");
    expect(formatDate("2026-10-16", "de-DE", { month: "long", year: "numeric" })).toBe("Oktober 2026");

    const range = formatDateRange("2026-10-01", "2026-11-01", "en-US", {
      month: "long",
      year: "numeric",
    });
    expect(range).not.toMatch(/[\u2009\u202F]/);
    expect(range).toMatch(/October\s–\sNovember 2026/);

    expect(dateFormatter("fa-IR", { month: "long", year: "numeric" }).resolvedOptions().calendar).toBe(
      "gregory",
    );
    expect(formatDateToParts("2026-10-16", "en-US").some((part) => part.type === "month")).toBe(true);
    expect(monthNames("en-US", "long")[9]).toBe("October");
    expect(weekdayNames("en-US", "short", 0)).toEqual(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
    expect(weekdayNames("de-DE", "short", 1)).toEqual(["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]);
    expect(isISODate(todayDate("UTC"))).toBe(true);
  });
});

describe("shared/date pattern extraction and parsing", () => {
  test("extracts locale date patterns and parses numeric, named, non-Latin, and ISO dates", () => {
    const us = datePattern("en-US");
    expect(us.fields).toEqual(["month", "day", "year"]);
    expect(us.separator).toBe("/");
    expect(us.placeholder).toBe("MM/DD/YYYY");

    const de = datePattern("de-DE");
    expect(de.fields).toEqual(["day", "month", "year"]);
    expect(de.separator).toBe(".");

    expect(parseDate("10/16/2026", "en-US")).toBe("2026-10-16");
    expect(parseDate("16.10.2026", "de-DE")).toBe("2026-10-16");
    expect(parseDate("2026-10-16", "en-US")).toBe("2026-10-16");
    expect(parseDate("10162026", "en-US")).toBe("2026-10-16");
    expect(parseDate("101626", "en-US", { referenceDate: "2026-01-01" })).toBe("2026-10-16");
    expect(parseDate("10/16/70", "en-US", { referenceDate: "2026-01-01" })).toBe("1970-10-16");
    expect(parseDate("Oct 16, 2026", "en-US")).toBe("2026-10-16");
    expect(parseDate("October 16", "en-US", { referenceDate: "2026-05-01" })).toBe("2026-10-16");
    expect(parseDate("16 oct 2026", "fr-FR")).toBe("2026-10-16");
    expect(parseDate("１０/１６/２０２６", "en-US")).toBe("2026-10-16");
    expect(parseDate("16/10/2569", "th-TH")).toBe("2026-10-16");
    expect(parseDate("not a date", "en-US")).toBeUndefined();
    expect(parseDate("02/30/2026", "en-US")).toBeUndefined();
  });
});

describe("shared/date matchers and ISO month helpers", () => {
  test("matches dates against ISO, range, weekday, before, after, function, and array matchers", () => {
    expect(matchesDate("2026-10-16", null)).toBe(false);
    expect(matchesDate("2026-10-16", "2026-10-16")).toBe(true);
    expect(matchesDate("2026-10-16", "2026-10-17")).toBe(false);
    expect(matchesDate("2026-10-16", { from: "2026-10-10", to: "2026-10-20" })).toBe(true);
    expect(matchesDate("2026-10-17", { weekday: [0, 6] })).toBe(true);
    expect(matchesDate("2026-10-16", { weekday: [0, 6] })).toBe(false);
    expect(matchesDate("2026-10-09", { before: "2026-10-10" })).toBe(true);
    expect(matchesDate("2026-10-21", { after: "2026-10-20" })).toBe(true);
    expect(matchesDate("2026-10-16", (d) => d.endsWith("-16"))).toBe(true);
    expect(matchesDate("2026-10-17", ["2026-10-01", { weekday: [0, 6] }])).toBe(true);

    expect(monthOf("2026-10-16")).toBe("2026-10");
    expect(addMonthsTo("2026-10", 3)).toBe("2027-01");
    expect(addMonthsTo("2026-01", -1)).toBe("2025-12");
    expect(isISOMonth("2026-10")).toBe(true);
    expect(isISOMonth("2026-13")).toBe(false);
    expect(isISOMonth("2026-10-01")).toBe(false);
  });
});
