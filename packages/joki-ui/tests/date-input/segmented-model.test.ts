import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";
import {
  boundsOf,
  clampDay,
  compareTo,
  dateOf,
  dayPeriodsOf,
  emptyFields,
  fieldsOf,
  hourCycleOf,
  isPartialFields,
  labelOf,
  layoutOf,
  normalizeBound,
  normalizeValue,
  pageStepOf,
  problemOf,
  segmentsOf,
  stepField,
  stepToEnd,
  typeDigit,
  typePeriod,
  typesOf,
  valueOf,
  type DateInputGranularity,
  type HourCycle,
  type SegmentedFormat,
} from "../../src/shared/segmented-date-time/index.ts";

describe("segmented-date-time model (date and time)", () => {
  test("computes editable types for date and time granularities and hour cycles", () => {
    expect(typesOf({ kind: "date", granularity: "day", hourCycle: 12 })).toEqual([
      "year",
      "month",
      "day",
    ]);
    expect(typesOf({ kind: "date", granularity: "minute", hourCycle: 12 })).toEqual([
      "year",
      "month",
      "day",
      "hour",
      "minute",
      "dayPeriod",
    ]);
    expect(typesOf({ kind: "date", granularity: "second", hourCycle: 24 })).toEqual([
      "year",
      "month",
      "day",
      "hour",
      "minute",
      "second",
    ]);
    expect(typesOf({ kind: "time", granularity: "day", hourCycle: 12 })).toEqual([
      "hour",
      "minute",
      "dayPeriod",
    ]);
    expect(typesOf({ kind: "time", granularity: "hour", hourCycle: 24 })).toEqual(["hour"]);
    expect(typesOf({ kind: "time", granularity: "second", hourCycle: 12 })).toEqual([
      "hour",
      "minute",
      "second",
      "dayPeriod",
    ]);
  });

  test("resolves locale layouts, hour cycles, day periods, and localized labels", () => {
    expect(hourCycleOf("en-US")).toBe(12);
    expect(hourCycleOf("de-DE")).toBe(24);
    expect(dayPeriodsOf("en-US")).toEqual(["AM", "PM"]);
    expect(labelOf("month", "en-US").toLowerCase()).toBe("month");

    const usDate = layoutOf({ kind: "date", granularity: "day", hourCycle: 12, locale: "en-US" });
    expect(usDate.filter((i) => i.type !== "literal").map((i) => i.type)).toEqual([
      "month",
      "day",
      "year",
    ]);

    const gbDate = layoutOf({ kind: "date", granularity: "day", hourCycle: 24, locale: "en-GB" });
    expect(gbDate.filter((i) => i.type !== "literal").map((i) => i.type)).toEqual([
      "day",
      "month",
      "year",
    ]);

    const usTime = layoutOf({ kind: "time", granularity: "minute", hourCycle: 12, locale: "en-US" });
    expect(usTime.filter((i) => i.type !== "literal").map((i) => i.type)).toEqual([
      "hour",
      "minute",
      "dayPeriod",
    ]);
    expect(usTime.every((item) => item.type !== "literal" || !/[\u200E\u200F\u061C\u202F]/.test(item.text))).toBe(
      true,
    );
  });

  test("fieldsOf and valueOf round-trip every valid date, date-time, and time across 12h and 24h", () => {
    const pad2 = (n: number) => String(n).padStart(2, "0");
    const pad4 = (n: number) => String(n).padStart(4, "0");

    fc.assert(
      fc.property(
        fc.integer({ min: 1900, max: 2200 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 28 }),
        fc.integer({ min: 0, max: 23 }),
        fc.integer({ min: 0, max: 59 }),
        fc.integer({ min: 0, max: 59 }),
        fc.constantFrom<HourCycle>(12, 24),
        (year, month, day, hour, minute, second, hourCycle) => {
          const date = `${pad4(year)}-${pad2(month)}-${pad2(day)}`;
          const hm = `${pad2(hour)}:${pad2(minute)}`;
          const hms = `${hm}:${pad2(second)}`;

          const formats: readonly [Omit<SegmentedFormat, "locale">, string][] = [
            [{ kind: "date", granularity: "day", hourCycle }, date],
            [{ kind: "date", granularity: "minute", hourCycle }, `${date}T${hm}`],
            [{ kind: "date", granularity: "second", hourCycle }, `${date}T${hms}`],
            [{ kind: "time", granularity: "minute", hourCycle }, hm],
            [{ kind: "time", granularity: "second", hourCycle }, hms],
          ];

          for (const [format, iso] of formats) {
            const fields = fieldsOf(iso, format);
            expect(valueOf(fields, format)).toBe(iso);
            expect(normalizeValue(iso, format)).toBe(iso);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  test("handles 12h midnight/noon conversion, bounds, day clamping, typing, stepping, and bounds comparison", () => {
    const time12: Omit<SegmentedFormat, "locale"> = {
      kind: "time",
      granularity: "minute",
      hourCycle: 12,
    };
    expect(fieldsOf("00:15", time12)).toMatchObject({ hour: 12, minute: 15, dayPeriod: 0 });
    expect(valueOf(fieldsOf("00:15", time12), time12)).toBe("00:15");
    expect(fieldsOf("12:45", time12)).toMatchObject({ hour: 12, minute: 45, dayPeriod: 1 });
    expect(valueOf(fieldsOf("12:45", time12), time12)).toBe("12:45");
    expect(fieldsOf("14:30", time12)).toMatchObject({ hour: 2, minute: 30, dayPeriod: 1 });

    expect(boundsOf("day", { ...emptyFields(), year: 2024, month: 2 }, 12)).toEqual([1, 29]);
    expect(boundsOf("day", { ...emptyFields(), year: 2026, month: 2 }, 12)).toEqual([1, 28]);
    expect(boundsOf("hour", emptyFields(), 12)).toEqual([1, 12]);
    expect(boundsOf("hour", emptyFields(), 24)).toEqual([0, 23]);

    expect(clampDay({ ...emptyFields(), year: 2026, month: 2, day: 31 }).day).toBe(28);

    const leapFields = { ...emptyFields(), year: 2024, month: 2, day: 29 };
    const t1 = typeDigit(leapFields, null, "year", "2", 12);
    expect(t1.done).toBe(false);
    expect(t1.fields.day).toBe(29);
    const midYearSegs = segmentsOf(
      { kind: "date", granularity: "day", hourCycle: 12, locale: "en-US" },
      t1.fields,
      t1.buffer,
    );
    expect(midYearSegs.find((s) => s.type === "day")).toMatchObject({ value: 29, max: 29 });
    const t2 = typeDigit(t1.fields, t1.buffer, "year", "0", 12);
    const t3 = typeDigit(t2.fields, t2.buffer, "year", "2", 12);
    expect(t3.fields.day).toBe(29);
    const t4 = typeDigit(t3.fields, t3.buffer, "year", "6", 12);
    expect(t4.done).toBe(true);
    expect(t4.fields.year).toBe(2026);
    expect(t4.fields.day).toBe(28);
    const committedSegs = segmentsOf(
      { kind: "date", granularity: "day", hourCycle: 12, locale: "en-US" },
      t4.fields,
      t4.buffer,
    );
    expect(committedSegs.find((s) => s.type === "day")).toMatchObject({ value: 28, max: 28 });

    const month4 = typeDigit(emptyFields(), null, "month", "4", 12);
    expect(month4.done).toBe(true);
    expect(month4.fields.month).toBe(4);

    const periodPm = typePeriod(emptyFields(), "p", "en-US");
    expect(periodPm?.dayPeriod).toBe(1);
    expect(typePeriod(emptyFields(), "z", "en-US")).toBeUndefined();

    const wrapped = stepField({ ...emptyFields(), month: 12 }, "month", 1, 12, 1);
    expect(wrapped.month).toBe(1);
    expect(stepToEnd({ ...emptyFields(), year: 2026, month: 2, day: 10 }, "day", "max", 12).day).toBe(
      28,
    );
    expect(pageStepOf("year")).toBe(5);
    expect(pageStepOf("minute")).toBe(15);

    const dateOnlyMax = normalizeBound("2026-12-31", {
      kind: "date",
      granularity: "minute",
      hourCycle: 24,
    });
    expect(dateOnlyMax).toBe("2026-12-31");
    expect(compareTo("2026-12-31T23:59", dateOnlyMax!)).toBe(0);
    expect(compareTo("2027-01-01T00:00", dateOnlyMax!)).toBe(1);
    expect(compareTo("08:30", "09:00")).toBe(-1);

    expect(dateOf("2026-11-02T14:30")).toBe("2026-11-02");
    expect(dateOf("14:30")).toBeUndefined();

    expect(
      isPartialFields(
        null,
        { ...emptyFields(), month: 11 },
        { kind: "date", granularity: "day", hourCycle: 12 },
      ),
    ).toBe(true);
    expect(
      isPartialFields(
        null,
        emptyFields(),
        { kind: "date", granularity: "day", hourCycle: 12 },
        { type: "month", text: "0" },
      ),
    ).toBe(true);

    expect(
      problemOf("2026-11-01", { min: "2026-11-02", max: null, unavailable: null }),
    ).toBe("rangeUnderflow");
    expect(
      problemOf("2026-12-01", { min: null, max: "2026-11-30", unavailable: null }),
    ).toBe("rangeOverflow");
    expect(
      problemOf("2026-11-01", { min: null, max: null, unavailable: { weekday: [0, 6] } }),
    ).toBe("unavailable");

    const rendered = segmentsOf(
      { kind: "date", granularity: "day", hourCycle: 12, locale: "en-US" },
      { ...emptyFields(), month: 1 },
      { type: "month", text: "1" },
    );
    expect(rendered.find((s) => s.type === "month")?.text).toBe("1");
    expect(rendered.find((s) => s.type === "day")?.empty).toBe(true);
  });

  test("rejects malformed ISO strings and respects granularity truncation", () => {
    const fmt: Omit<SegmentedFormat, "locale"> = {
      kind: "date",
      granularity: "day" as DateInputGranularity,
      hourCycle: 24,
    };
    expect(normalizeValue("2026-02-30", fmt)).toBeNull();
    expect(normalizeValue("not-a-date", fmt)).toBeNull();
    expect(normalizeValue("2026-11-02T14:30:15", fmt)).toBe("2026-11-02");
    expect(
      normalizeValue("2026-11-02", { kind: "date", granularity: "minute", hourCycle: 24 }),
    ).toBe("2026-11-02T00:00");
    expect(
      normalizeValue("25:00", { kind: "time", granularity: "minute", hourCycle: 24 }),
    ).toBeNull();
  });
});
