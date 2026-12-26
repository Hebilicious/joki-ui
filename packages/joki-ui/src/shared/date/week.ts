// Locale-aware first day of the week resolution using BCP 47 `-u-fw-*`, Intl.Locale week info, and
// CLDR region fallback.
//
// Ported from Vercel's ui-sdk date foundation (https://github.com/vercel-labs/ui,
// packages/core/src/foundation/date/week.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0).

const CLDR_REGION_GROUPS = [
  [
    0,
    "AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW",
  ],
  [5, "MV"],
  [6, "AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY"],
] as const;

const EXTENSION_DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

let regionDays: Map<string, number> | undefined;
const cache = /* @__PURE__ */ new Map<string, number>();

interface WeekInfo {
  readonly firstDay: number;
}

function getRegionDays(): Map<string, number> {
  if (regionDays === undefined) {
    regionDays = new Map<string, number>();
    for (const [day, regions] of CLDR_REGION_GROUPS) {
      for (const region of regions.split(" ")) {
        regionDays.set(region, day);
      }
    }
  }
  return regionDays;
}

function weekInfo(tag: Intl.Locale): WeekInfo | undefined {
  const locale = tag as Intl.Locale & {
    getWeekInfo?: () => WeekInfo;
    weekInfo?: WeekInfo;
  };
  try {
    return locale.getWeekInfo?.() ?? locale.weekInfo;
  } catch {
    return undefined;
  }
}

function resolveFirstDay(locale: string | undefined): number {
  let tag: Intl.Locale;
  try {
    tag = new Intl.Locale(locale ?? new Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    return 1;
  }
  const extension = /-u(?:-[a-z0-9]{2,8})*?-fw-([a-z]{3})\b/i
    .exec(tag.toString())?.[1]
    ?.toLowerCase();
  if (extension !== undefined) {
    const extensionIndex = EXTENSION_DAYS.indexOf(extension as (typeof EXTENSION_DAYS)[number]);
    if (extensionIndex !== -1) return extensionIndex;
  }
  const info = weekInfo(tag);
  if (info !== undefined) {
    return info.firstDay % 7;
  }
  return getRegionDays().get(tag.maximize().region ?? "") ?? 1;
}

export function firstDayOfWeek(locale?: string): number {
  const key = locale ?? "";
  let day = cache.get(key);
  if (day === undefined) {
    day = resolveFirstDay(locale);
    cache.set(key, day);
  }
  return day;
}
