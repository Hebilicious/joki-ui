import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";
import {
  emptyFields,
  fieldsOf,
  normalizeBound,
  normalizeValue,
  problemOf,
  segmentsOf,
  typeDigit,
  typesOf,
  valueOf,
  type HourCycle,
  type SegmentedFormat,
} from "../../src/shared/segmented-date-time/segmented-model.ts";

describe("segmented-date-time model (time mode, round-trip, and edge bounds)", () => {
  test("computes editable types and 12h/24h segments for time mode", () => {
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

    const usTimeSegments = segmentsOf(
      { kind: "time", granularity: "minute", hourCycle: 12, locale: "en-US" },
      fieldsOf("14:30", time12),
      null,
    );
    expect(usTimeSegments.filter((s) => s.editable).map((s) => s.type)).toEqual([
      "hour",
      "minute",
      "dayPeriod",
    ]);
    expect(
      usTimeSegments.every(
        (item) => item.editable || !/[\u200E\u200F\u061C\u202F]/.test(item.text),
      ),
    ).toBe(true);
    expect(normalizeValue("25:00", { kind: "time", granularity: "minute", hourCycle: 24 })).toBeNull();
    expect(problemOf("08:30", { min: "09:00", max: null, unavailable: null })).toBe(
      "rangeUnderflow",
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

  test("preserves February 29 and its ARIA max while typing a year, then clamps on commit", () => {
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
  });

  test("allows any time on a date-only max bound and rejects malformed ISO dates", () => {
    const dateOnlyMax = normalizeBound("2026-12-31", {
      kind: "date",
      granularity: "minute",
      hourCycle: 24,
    });
    expect(dateOnlyMax).toBe("2026-12-31");
    expect(
      problemOf("2026-12-31T23:59", { min: null, max: dateOnlyMax, unavailable: null }),
    ).toBeUndefined();
    expect(
      problemOf("2027-01-01T00:00", { min: null, max: dateOnlyMax, unavailable: null }),
    ).toBe("rangeOverflow");
    expect(
      normalizeValue("2026-02-30", { kind: "date", granularity: "day", hourCycle: 24 }),
    ).toBeNull();
    expect(
      normalizeValue("2026-11-02", { kind: "date", granularity: "minute", hourCycle: 24 }),
    ).toBe("2026-11-02T00:00");
  });
});
