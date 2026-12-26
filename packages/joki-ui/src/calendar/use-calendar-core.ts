// Shared reactive calendar core used by JokiCalendar and JokiDatePicker.
//
// Designed from Vercel's ui-sdk calendar core (https://github.com/vercel-labs/ui,
// packages/core/src/components/calendar/calendar-api.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor + XState v6.

import { useActor } from "@xstate/vue";
import {
  computed,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useId,
  watch,
  type ComputedRef,
  type ShallowRef,
} from "vue";
import {
  addDays,
  addMonthsTo,
  clampDate,
  dateFormatter,
  daysBetween,
  firstDayOfWeek,
  formatDate,
  formatDateRange,
  isISODate,
  isISOMonth,
  matchesDate,
  monthNames,
  monthOf,
  todayDate,
  weekdayNames,
  type DateMatchers,
  type ISODate,
  type ISOMonth,
} from "../shared/date/index.js";
import { watchFieldsetDisabled } from "../shared/form.js";
import { resolvePageLocale } from "../shared/gauge.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { isRightToLeft } from "../shared/roving-focus.js";
import {
  attachCalendarController,
  type CalendarAnchorChangeReason,
  type CalendarChangeDetails,
  type CalendarChangeOptions,
  type CalendarController,
  type CalendarFamily,
  type CalendarFocusedChangeReason,
  type CalendarMonthChangeReason,
  type CalendarPublicApi,
  type CalendarValueChangeReason,
} from "./calendar-context.js";
import { calendarMachine } from "./calendar-machine.js";
import {
  gridWeeks,
  isAllowedRange,
  monthToShow,
  moveDate,
  normalizeValue,
  pressRange,
  rangeTo,
  sameCalendarValue,
  selectedDates,
  visibleRange,
  type CalendarDayState,
  type CalendarGridState,
  type CalendarHeadingState,
  type CalendarMode,
  type CalendarSelectState,
  type CalendarState,
  type CalendarStepState,
  type CalendarValue,
  type CalendarWeekdayState,
  type RangeRules,
} from "./calendar-model.js";

export interface UseCalendarCoreOptions<
  ValueReason extends string = CalendarValueChangeReason,
  MonthReason extends string = CalendarMonthChangeReason,
> {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly mode: () => CalendarMode | undefined;
  readonly modelValue: () => CalendarValue | undefined;
  readonly defaultValue: () => CalendarValue | undefined;
  readonly month: () => ISOMonth | undefined;
  readonly defaultMonth: () => ISOMonth | undefined;
  readonly min: () => ISODate | undefined;
  readonly max: () => ISODate | undefined;
  readonly unavailable: () => DateMatchers | undefined;
  readonly disabled: () => boolean | undefined;
  readonly readonly: () => boolean | undefined;
  readonly deselectable: () => boolean | undefined;
  readonly months: () => number | undefined;
  readonly pageBy: () => "month" | "page" | undefined;
  readonly locale: () => string | undefined;
  readonly weekStartsOn: () => number | undefined;
  readonly weekdayFormat: () => "narrow" | "short" | "long" | undefined;
  readonly monthFormat: () => "narrow" | "short" | "long" | undefined;
  readonly fixedWeeks: () => boolean | undefined;
  readonly showOutsideDays: () => boolean | undefined;
  readonly today: () => ISODate | undefined;
  readonly timeZone: () => string | undefined;
  readonly minDays: () => number | undefined;
  readonly maxDays: () => number | undefined;
  readonly allowUnavailable: () => boolean | undefined;
  readonly controller?: () => CalendarController | undefined;
  readonly onUpdateValue?: (value: CalendarValue) => void;
  readonly onValueChange?: (
    value: CalendarValue,
    details: CalendarChangeDetails<ValueReason | CalendarValueChangeReason>,
  ) => void;
  readonly onUpdateMonth?: (month: ISOMonth) => void;
  readonly onMonthChange?: (
    month: ISOMonth,
    details: CalendarChangeDetails<MonthReason | CalendarMonthChangeReason>,
  ) => void;
  readonly onFocusedChange?: (
    date: ISODate,
    details: CalendarChangeDetails<CalendarFocusedChangeReason>,
  ) => void;
  readonly onAnchorChange?: (
    anchor: ISODate | null,
    details: CalendarChangeDetails<CalendarAnchorChangeReason>,
  ) => void;
  readonly onPicked?: (event: Event | undefined) => void;
}

export interface UseCalendarCoreReturn<
  ValueReason extends string = CalendarValueChangeReason,
  MonthReason extends string = CalendarMonthChangeReason,
> extends CalendarPublicApi<
  ValueReason | CalendarValueChangeReason,
  MonthReason | CalendarMonthChangeReason
> {
  readonly family: CalendarFamily;
  readonly rootAttrs: ComputedRef<Record<string, string | undefined>>;
  readonly locale: ComputedRef<string>;
  readonly today: ComputedRef<ISODate | null>;
  readonly min: ComputedRef<ISODate | null>;
  readonly max: ComputedRef<ISODate | null>;
  readonly preferredDate: ComputedRef<ISODate>;
  readonly resetFocus: () => void;
  readonly clearAnchor: () => void;
  readonly startRange: (anchor: ISODate) => void;
  readonly forceValue: (
    nextValue: CalendarValue,
    reason: ValueReason | CalendarValueChangeReason,
    event?: Event,
  ) => boolean;
  readonly isBlockedDate: (date: ISODate) => boolean;
  readonly isAllowedRange: (start: ISODate, end: ISODate) => boolean;
  readonly isPickable: (candidate: unknown) => boolean;
  readonly getDayElement: (date: ISODate) => HTMLElement | undefined;
  readonly syncPageLocale: (el: HTMLElement) => void;
  readonly reveal: (
    date: ISODate,
    reason: MonthReason | CalendarMonthChangeReason,
    event?: Event,
  ) => boolean;
}

function dateOrNull(value: unknown): ISODate | null {
  return isISODate(value) ? value : null;
}

function makeDetails<Reason extends string>(
  reason: Reason,
  event?: Event,
): CalendarChangeDetails<Reason> {
  let isCanceled = false;
  return {
    reason,
    event,
    cancel() {
      isCanceled = true;
    },
    get canceled() {
      return isCanceled;
    },
  };
}

function computeInitialMonth(
  options: {
    readonly month: ISOMonth | undefined;
    readonly defaultMonth: ISOMonth | undefined;
    readonly today: ISODate | undefined;
    readonly timeZone: string | undefined;
    readonly min: ISODate | null;
    readonly max: ISODate | null;
  },
  value: CalendarValue,
): ISOMonth {
  if (isISOMonth(options.month)) return options.month;
  if (isISOMonth(options.defaultMonth)) return options.defaultMonth;
  const firstSelected = selectedDates(value)[0];
  if (firstSelected !== undefined) return monthOf(firstSelected);
  const today = dateOrNull(options.today) ?? todayDate(options.timeZone ?? "UTC");
  return monthOf(clampDate(today, options.min, options.max));
}

export function useCalendarCore<
  ValueReason extends string = CalendarValueChangeReason,
  MonthReason extends string = CalendarMonthChangeReason,
>(
  options: UseCalendarCoreOptions<ValueReason, MonthReason>,
): UseCalendarCoreReturn<ValueReason, MonthReason> {
  type FullValueReason = ValueReason | CalendarValueChangeReason;
  type FullMonthReason = MonthReason | CalendarMonthChangeReason;

  const id = `joki-calendar-${useId()}`;
  const { snapshot, send } = useActor(calendarMachine);

  const initialMode: CalendarMode = options.mode() ?? "single";
  const initialValue = normalizeValue(
    initialMode,
    options.modelValue() ?? options.defaultValue() ?? null,
  );

  const localValue = shallowRef<CalendarValue>(initialValue);
  const localMonth = shallowRef<ISOMonth>(
    computeInitialMonth(
      {
        month: options.month(),
        defaultMonth: options.defaultMonth(),
        today: options.today(),
        timeZone: options.timeZone(),
        min: dateOrNull(options.min()),
        max: dateOrNull(options.max()),
      },
      initialValue,
    ),
  );
  const pageLocale = shallowRef<string | null>(null);
  const mountedToday = shallowRef<ISODate | null>(null);
  const formDisabled = shallowRef(false);

  const inMonthDayElements = new Map<ISODate, HTMLElement>();
  let pointerEvent: PointerEvent | undefined;
  let refusedDate: ISODate | null = null;

  const mode = computed<CalendarMode>(() => options.mode() ?? "single");
  const min = computed<ISODate | null>(() => dateOrNull(options.min()));
  const max = computed<ISODate | null>(() => dateOrNull(options.max()));
  const unavailable = computed<DateMatchers | null>(() => options.unavailable() ?? null);
  const disabled = computed<boolean>(() => Boolean(options.disabled()) || formDisabled.value);
  const readonly = computed<boolean>(() => Boolean(options.readonly()));
  const deselectable = computed<boolean>(() => Boolean(options.deselectable()));
  const months = computed<number>(() => {
    const raw = options.months();
    return raw !== undefined && Number.isFinite(raw) ? Math.max(1, Math.floor(raw)) : 1;
  });
  const pageBy = computed<"month" | "page">(() => options.pageBy() ?? "month");
  const effectiveLocale = computed<string>(() => options.locale() ?? pageLocale.value ?? "en-US");
  const weekStartsOn = computed<number>(() => {
    const explicit = options.weekStartsOn();
    return explicit !== undefined
      ? ((explicit % 7) + 7) % 7
      : firstDayOfWeek(effectiveLocale.value);
  });
  const weekdayFormat = computed<"narrow" | "short" | "long">(
    () => options.weekdayFormat() ?? "short",
  );
  const monthFormat = computed<"narrow" | "short" | "long">(() => options.monthFormat() ?? "long");
  const fixedWeeks = computed<boolean>(() => Boolean(options.fixedWeeks()));
  const showOutsideDays = computed<boolean>(() => options.showOutsideDays() ?? true);
  const today = computed<ISODate | null>(() => dateOrNull(options.today()) ?? mountedToday.value);
  const minDays = computed<number | undefined>(() => options.minDays());
  const maxDays = computed<number | undefined>(() => options.maxDays());
  const allowUnavailable = computed<boolean>(() => Boolean(options.allowUnavailable()));

  const value = computed<CalendarValue>(() => {
    const controlled = options.modelValue();
    return normalizeValue(mode.value, controlled !== undefined ? controlled : localValue.value);
  });

  const maxFirstMonth = computed<ISOMonth>(() => addMonthsTo("9999-12", -(months.value - 1)));

  const month = computed<ISOMonth>(() => {
    const controlled = options.month();
    const raw = isISOMonth(controlled) ? controlled : localMonth.value;
    return raw > maxFirstMonth.value ? maxFirstMonth.value : raw;
  });

  const anchor = computed<ISODate | null>(() => snapshot.value.context.anchor);
  const hover = computed<ISODate | null>(() => snapshot.value.context.hover);
  const focused = computed<ISODate | null>(() => snapshot.value.context.focused);
  const pendingDate = computed<ISODate | null>(() => snapshot.value.context.pendingDate);

  watch(mode, (nextMode) => {
    if (nextMode !== "range" && snapshot.value.context.anchor !== null) {
      send({ type: "CLEAR_RANGE" });
    }
  });

  watch(
    () => {
      const controlled = options.modelValue();
      return controlled === undefined ? undefined : normalizeValue(mode.value, controlled);
    },
    (next, prev) => {
      if (
        next !== undefined &&
        prev !== undefined &&
        !sameCalendarValue(next, prev) &&
        snapshot.value.context.anchor !== null
      ) {
        send({ type: "CLEAR_RANGE" });
      }
    },
    { flush: "sync" },
  );

  const hasExplicitMonth =
    isISOMonth(options.month()) ||
    isISOMonth(options.defaultMonth()) ||
    selectedDates(initialValue).length > 0 ||
    dateOrNull(options.today()) !== null ||
    options.timeZone() !== undefined;
  let monthTouched = false;

  onMounted(() => {
    if (options.today() === undefined) {
      const clientToday = todayDate(options.timeZone());
      mountedToday.value = clientToday;
      if (!hasExplicitMonth && !monthTouched) {
        localMonth.value = monthOf(clampDate(clientToday, min.value, max.value));
      }
    }
  });

  watch(disabled, (isNowDisabled) => {
    if (!isNowDisabled) return;
    const root = options.root.value;
    const active = root?.ownerDocument.activeElement;
    if (root !== null && active instanceof HTMLElement && root.contains(active)) {
      active.blur();
    }
  });

  watch(
    () => options.timeZone(),
    (tz) => {
      if (typeof document !== "undefined" && options.today() === undefined) {
        mountedToday.value = todayDate(tz);
      }
    },
  );

  watch(
    options.root,
    (el, _, onCleanup) => {
      if (el === null) return;
      const syncLocale = () => {
        pageLocale.value = resolvePageLocale(el) ?? null;
      };
      syncLocale();
      const observer =
        typeof MutationObserver === "undefined" ? undefined : new MutationObserver(syncLocale);
      if (observer !== undefined) {
        for (let node: HTMLElement | null = el; node !== null; node = node.parentElement) {
          observer.observe(node, { attributes: true, attributeFilter: ["lang"] });
        }
      }
      const stopFieldset = watchFieldsetDisabled(el, (next) => {
        formDisabled.value = next;
      });
      onCleanup(() => {
        observer?.disconnect();
        stopFieldset();
      });
    },
    { immediate: true },
  );

  function isUnavailableDate(date: ISODate): boolean {
    return matchesDate(date, unavailable.value);
  }

  function isOutOfBounds(date: ISODate): boolean {
    return (min.value !== null && date < min.value) || (max.value !== null && date > max.value);
  }

  function isBlockedDate(date: ISODate): boolean {
    return isOutOfBounds(date) || isUnavailableDate(date);
  }

  function currentRangeRules(): RangeRules {
    return {
      minDays: minDays.value,
      maxDays: maxDays.value,
      allowUnavailable: allowUnavailable.value,
      isUnavailable: isUnavailableDate,
    };
  }

  function isRefusedEnd(date: ISODate): boolean {
    const currentAnchor = anchor.value;
    if (mode.value !== "range" || currentAnchor === null || date === currentAnchor) return false;
    return rangeTo(currentAnchor, date, currentRangeRules()) === null;
  }

  const shownRange = computed<readonly [ISODate, ISODate] | null>(() => {
    if (mode.value !== "range") return null;
    const currentAnchor = anchor.value;
    if (currentAnchor !== null) {
      const currentHover = hover.value;
      const preview =
        currentHover === null ? null : rangeTo(currentAnchor, currentHover, currentRangeRules());
      return preview ?? [currentAnchor, currentAnchor];
    }
    const current = value.value;
    return Array.isArray(current) && current.length === 2 ? [current[0]!, current[1]!] : null;
  });

  const visible = computed(() => visibleRange(month.value, months.value));

  const preferredDate = computed<ISODate>(() => {
    const { start, end } = visible.value;
    const shows = (date: ISODate) => date >= start && date <= end && !isBlockedDate(date);
    const fromSelection = selectedDates(value.value).find(shows);
    if (fromSelection !== undefined) return fromSelection;
    const currentToday = today.value;
    if (currentToday !== null && shows(currentToday)) return currentToday;
    const first = clampDate(start, min.value, max.value);
    const span = daysBetween(first, end);
    for (let offset = 0; offset <= span; offset += 1) {
      const day = addDays(first, offset);
      if (!isBlockedDate(day)) return day;
    }
    return first;
  });

  const tabStopDate = computed<ISODate | null>(() => {
    if (disabled.value) return null;
    const { start, end } = visible.value;
    const currentFocused = focused.value;
    if (
      currentFocused !== null &&
      currentFocused >= start &&
      currentFocused <= end &&
      !isOutOfBounds(currentFocused)
    ) {
      return currentFocused;
    }
    return preferredDate.value;
  });

  function isPickable(candidate: unknown): boolean {
    if (disabled.value || readonly.value) return false;
    const dates = selectedDates(normalizeValue(mode.value, candidate));
    const flat = Array.isArray(candidate) ? candidate : [candidate];
    if (
      flat.some((entry) => entry != null && !dates.includes(entry as ISODate)) ||
      dates.some((date) => isBlockedDate(date))
    ) {
      return false;
    }
    return (
      mode.value !== "range" ||
      dates.length === 0 ||
      isAllowedRange(dates[0]!, dates[1]!, currentRangeRules())
    );
  }

  function tryFocusDateElement(target: ISODate): boolean {
    const el = inMonthDayElements.get(target);
    if (el === undefined || !el.isConnected) return false;
    el.focus({ preventScroll: true });
    if (el.ownerDocument.activeElement === el && snapshot.value.context.pendingDate === target) {
      send({ type: "FOCUS_LANDED", date: target });
      return true;
    }
    return false;
  }

  watch(
    [pendingDate, month],
    ([target]) => {
      if (target === null) return;
      tryFocusDateElement(target);
    },
    { flush: "post" },
  );

  watch(month, () => {
    if (pendingDate.value !== null) return;
    const currentFocused = focused.value;
    const { start, end } = visible.value;
    if (currentFocused !== null && (currentFocused < start || currentFocused > end)) {
      send({ type: "RESET_FOCUS" });
    }
  });

  function requestFocusChange(
    date: ISODate,
    reason: CalendarFocusedChangeReason,
    event?: Event,
  ): boolean {
    if (date === snapshot.value.context.focused) return true;
    const details = makeDetails(reason, event);
    options.onFocusedChange?.(date, details);
    return !details.canceled;
  }

  function setAnchor(
    nextAnchor: ISODate | null,
    nextHover: ISODate | null,
    reason: CalendarAnchorChangeReason,
    event?: Event,
  ): boolean {
    if (nextAnchor !== snapshot.value.context.anchor) {
      const details = makeDetails(reason, event);
      options.onAnchorChange?.(nextAnchor, details);
      if (details.canceled) return false;
    }
    if (nextAnchor === null) {
      send({ type: "CLEAR_RANGE" });
    } else {
      send({ type: "START_RANGE", anchor: nextAnchor });
      if (nextHover !== null && nextHover !== nextAnchor) {
        send({ type: "HOVER_DAY", date: nextHover });
      }
    }
    return true;
  }

  function commitMonth(
    nextMonth: ISOMonth,
    reason: FullMonthReason,
    event?: Event,
  ): boolean {
    if (!isISOMonth(nextMonth) || nextMonth === month.value) return false;
    const details = makeDetails(reason, event);
    options.onMonthChange?.(nextMonth, details);
    if (details.canceled) return false;
    if (!isISOMonth(options.month())) {
      monthTouched = true;
      localMonth.value = nextMonth;
    }
    options.onUpdateMonth?.(nextMonth);
    return true;
  }

  function commitValue(
    nextValue: CalendarValue,
    reason: FullValueReason,
    event?: Event,
  ): boolean {
    const normalized = normalizeValue(mode.value, nextValue);
    if (sameCalendarValue(normalized, value.value)) return false;
    const details = makeDetails(reason, event);
    options.onValueChange?.(normalized, details);
    if (details.canceled) return false;
    if (options.modelValue() === undefined) {
      localValue.value = normalized;
    }
    options.onUpdateValue?.(normalized);
    return true;
  }

  function reveal(date: ISODate, reason: FullMonthReason, event?: Event): boolean {
    const first = monthToShow(date, month.value, months.value, pageBy.value);
    if (first === month.value) return true;
    return commitMonth(first, reason, event);
  }

  function stepState(direction: -1 | 1): CalendarStepState {
    const by = pageBy.value === "page" ? months.value : 1;
    const targetMonth = addMonthsTo(month.value, direction * by);
    const atBound =
      direction < 0
        ? min.value !== null && monthOf(min.value) >= month.value
        : max.value !== null &&
          monthOf(max.value) <= addMonthsTo(month.value, months.value - 1);
    return { month: targetMonth, disabled: disabled.value || atBound };
  }

  function step(direction: -1 | 1, reason: FullMonthReason, event?: Event): boolean {
    const target = stepState(direction);
    return !target.disabled && commitMonth(target.month, reason, event);
  }

  function pick(date: ISODate, event: Event | undefined): void {
    if (disabled.value || readonly.value || isBlockedDate(date)) return;
    if (mode.value === "multiple") {
      const current = value.value as ISODate[];
      commitValue(
        current.includes(date) ? current.filter((item) => item !== date) : [...current, date],
        "item-press",
        event,
      );
      return;
    }
    if (mode.value === "range") {
      const pressed = pressRange(snapshot.value.context.anchor, date, currentRangeRules());
      if (!setAnchor(pressed.anchor, pressed.anchor === null ? null : date, "item-press", event)) {
        return;
      }
      if (
        pressed.value !== undefined &&
        (commitValue(pressed.value, "item-press", event) ||
          sameCalendarValue(value.value, pressed.value))
      ) {
        options.onPicked?.(event);
      }
      return;
    }
    if (deselectable.value && value.value === date) {
      commitValue(null, "item-press", event);
      return;
    }
    if (commitValue(date, "item-press", event) || value.value === date) {
      options.onPicked?.(event);
    }
  }

  function selectState(kind: "month" | "year"): CalendarSelectState {
    const locale = effectiveLocale.value;
    const currentMonth = month.value;
    const year = Number(currentMonth.slice(0, 4));
    const first = min.value !== null ? monthOf(min.value) : null;
    const last = max.value !== null ? monthOf(max.value) : null;
    const isMonth = kind === "month";
    const from = isMonth
      ? 1
      : Math.min(year, first !== null ? Number(first.slice(0, 4)) : year - 10);
    const to = isMonth
      ? 12
      : Math.max(year, last !== null ? Number(last.slice(0, 4)) : year + 10);
    const names = monthNames(locale, monthFormat.value);
    const yearFormatter = dateFormatter(locale, { year: "numeric" });
    return {
      value: isMonth ? Number(currentMonth.slice(5, 7)) : year,
      options: Array.from({ length: to - from + 1 }, (_, index) => {
        const optionValue = from + index;
        const candidateMonth = `${String(year).padStart(4, "0")}-${String(optionValue).padStart(2, "0")}`;
        const yearDate = new Date(0);
        yearDate.setUTCFullYear(optionValue, 0, 1);
        return {
          value: optionValue,
          label: isMonth ? (names[index] ?? "") : yearFormatter.format(yearDate),
          disabled:
            isMonth &&
            ((first !== null && candidateMonth < first) ||
              (last !== null && candidateMonth > last)),
        };
      }),
      disabled: disabled.value,
    };
  }

  function selectChange(kind: "month" | "year", picked: number, event: Event): void {
    if (!Number.isInteger(picked) || disabled.value) return;
    const [yearPart = "1970", monthPart = "01"] = month.value.split("-");
    let target: ISOMonth =
      kind === "month"
        ? `${yearPart}-${String(picked).padStart(2, "0")}`
        : `${String(picked).padStart(4, "0")}-${monthPart}`;
    if (min.value !== null && target < monthOf(min.value)) target = monthOf(min.value);
    if (max.value !== null && target > monthOf(max.value)) target = monthOf(max.value);
    commitMonth(target, "select-change", event);
  }

  const headingState = computed<CalendarHeadingState>(() => {
    const locale = effectiveLocale.value;
    const formatOptions: Intl.DateTimeFormatOptions = {
      month: monthFormat.value,
      year: "numeric",
    };
    const first: ISODate = `${month.value}-01`;
    const label =
      months.value === 1
        ? formatDate(first, locale, formatOptions)
        : formatDateRange(
            first,
            `${addMonthsTo(month.value, months.value - 1)}-01`,
            locale,
            formatOptions,
          );
    return { month: month.value, label };
  });

  function gridState(offset: number): CalendarGridState {
    const targetMonth = addMonthsTo(month.value, offset);
    const start = weekStartsOn.value;
    const locale = effectiveLocale.value;
    return {
      month: targetMonth,
      label: formatDate(`${targetMonth}-01`, locale, {
        month: monthFormat.value,
        year: "numeric",
      }),
      weekdays: Array.from({ length: 7 }, (_, index) => (start + index) % 7),
      weeks: gridWeeks(targetMonth, {
        weekStartsOn: start,
        fixedWeeks: fixedWeeks.value,
        showOutsideDays: showOutsideDays.value,
        first: offset === 0,
        last: offset === months.value - 1,
      }),
    };
  }

  function gridAttrs(offset: number): Record<string, string | undefined> {
    const targetMonth = addMonthsTo(month.value, offset);
    return {
      role: "grid",
      "aria-label": formatDate(`${targetMonth}-01`, effectiveLocale.value, {
        month: "long",
        year: "numeric",
      }),
      "aria-multiselectable": mode.value === "single" ? undefined : "true",
      "aria-readonly": readonly.value ? "true" : undefined,
      "aria-disabled": disabled.value ? "true" : undefined,
      "data-disabled": disabled.value ? "" : undefined,
    };
  }

  function weekdayState(index: number): CalendarWeekdayState {
    const start = weekStartsOn.value;
    const locale = effectiveLocale.value;
    return {
      weekday: (start + index) % 7,
      label: weekdayNames(locale, weekdayFormat.value, start)[index] ?? "",
      name: weekdayNames(locale, "long", start)[index] ?? "",
    };
  }

  function isOutsideDay(date: ISODate, offset: number): boolean {
    return monthOf(date) !== addMonthsTo(month.value, offset);
  }

  function dayState(date: ISODate, offset: number): CalendarDayState {
    const range = shownRange.value;
    const selected =
      range !== null
        ? date >= range[0] && date <= range[1]
        : mode.value === "multiple"
          ? (value.value as ISODate[]).includes(date)
          : value.value === date;
    return {
      date,
      label: dateFormatter(effectiveLocale.value, { day: "numeric" }).format(
        Date.UTC(2000, 0, Number(date.slice(8))),
      ),
      selected,
      today: today.value === date,
      outside: isOutsideDay(date, offset),
      disabled: disabled.value || isBlockedDate(date) || isRefusedEnd(date),
      unavailable: isUnavailableDate(date),
      rangeStart: range !== null && range[0] === date,
      rangeEnd: range !== null && range[1] === date,
      inRange: selected && range !== null,
    };
  }

  function dayAttrs(
    date: ISODate,
    offset: number,
  ): Record<string, string | number | undefined> {
    const state = dayState(date, offset);
    const range = shownRange.value;
    const focusable = !disabled.value && !state.outside && !isOutOfBounds(date);
    const tabindex = focusable ? (tabStopDate.value === date ? 0 : -1) : undefined;
    return {
      role: "gridcell",
      tabindex,
      "aria-label": formatDate(date, effectiveLocale.value),
      "aria-selected": state.outside ? undefined : String(state.selected),
      "aria-disabled": state.disabled ? "true" : undefined,
      "aria-current": state.today ? "date" : undefined,
      "data-state": state.selected ? "selected" : "unselected",
      "data-value": date,
      "data-today": state.today ? "" : undefined,
      "data-outside": state.outside ? "" : undefined,
      "data-disabled": state.disabled ? "" : undefined,
      "data-unavailable": state.unavailable ? "" : undefined,
      "data-range-start": state.rangeStart ? "" : undefined,
      "data-range-end": state.rangeEnd ? "" : undefined,
      "data-range-middle":
        state.inRange && !state.rangeStart && !state.rangeEnd ? "" : undefined,
      "data-preview":
        range !== null && anchor.value !== null && state.inRange ? "" : undefined,
    };
  }

  function registerDay(date: ISODate, outside: boolean, el: HTMLElement): () => void {
    if (outside) return () => {};
    inMonthDayElements.set(date, el);
    if (snapshot.value.context.pendingDate === date) {
      tryFocusDateElement(date);
    }
    return () => {
      if (inMonthDayElements.get(date) === el) {
        inMonthDayElements.delete(date);
      }
    };
  }

  function onDayPointerdown(event: PointerEvent): void {
    pointerEvent = event;
    refusedDate = null;
  }

  function onDayMousedown(date: ISODate, event: MouseEvent): void {
    if (isOutOfBounds(date)) {
      event.preventDefault();
    }
  }

  function onDayPointerenter(date: ISODate): void {
    if (snapshot.value.context.anchor !== null) {
      send({ type: "HOVER_DAY", date });
    }
  }

  function onDayFocus(date: ISODate, event: FocusEvent): void {
    const ctx = snapshot.value.context;
    const press = pointerEvent;
    pointerEvent = undefined;
    if (date === ctx.pendingDate) {
      send({ type: "FOCUS_LANDED", date });
      return;
    }
    if (ctx.focused !== null && date !== ctx.focused) {
      const details = makeDetails<CalendarFocusedChangeReason>(
        press !== undefined ? "item-press" : "focus-in",
        press ?? event,
      );
      options.onFocusedChange?.(date, details);
      if (details.canceled) {
        if (press !== undefined) {
          refusedDate = date;
        }
        inMonthDayElements.get(ctx.focused)?.focus({ preventScroll: true });
        return;
      }
    }
    send({ type: "FOCUS_LANDED", date });
  }

  function onDayClick(
    date: ISODate,
    offset: number,
    event: MouseEvent,
    el: HTMLElement | null,
  ): void {
    if (disabled.value) return;
    const outside = isOutsideDay(date, offset);
    const outOfBounds = isOutOfBounds(date);
    if (
      el !== null &&
      !outside &&
      !outOfBounds &&
      el.ownerDocument.activeElement !== el &&
      (refusedDate !== date || event.detail === 0)
    ) {
      el.focus({ preventScroll: true });
    }
    pointerEvent = undefined;
    refusedDate = null;
    pick(date, event);
    if (outside && !outOfBounds && requestFocusChange(date, "item-press", event)) {
      if (reveal(date, "item-press", event)) {
        send({ type: "NAVIGATE_TO", date });
        tryFocusDateElement(date);
      }
    }
  }

  function onDayKeydown(date: ISODate, event: KeyboardEvent, el: HTMLElement | null): void {
    if (event.defaultPrevented || isInputMethodKeydown(event) || disabled.value) return;
    const from = snapshot.value.context.pendingDate ?? date;
    if (
      (event.key === "Enter" || event.key === " ") &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey
    ) {
      event.preventDefault();
      pick(from, event);
      return;
    }
    if (
      event.key === "Escape" &&
      snapshot.value.context.anchor !== null &&
      setAnchor(null, null, "escape-key", event)
    ) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.ctrlKey || event.metaKey) return;
    const to = moveDate(event, from, {
      rtl: isRightToLeft(el),
      weekStartsOn: weekStartsOn.value,
      min: min.value,
      max: max.value,
    });
    if (to === undefined) return;
    event.preventDefault();
    if (to === from) return;
    if (!requestFocusChange(to, "list-navigation", event)) return;
    if (!reveal(to, "list-navigation", event)) return;
    send({ type: "NAVIGATE_TO", date: to });
    if (snapshot.value.context.anchor !== null) {
      send({ type: "HOVER_DAY", date: to });
    }
    tryFocusDateElement(to);
  }

  function focusDate(target?: ISODate): void {
    if (disabled.value) return;
    if (target === undefined) {
      const stop = tabStopDate.value;
      if (stop !== null) tryFocusDateElement(stop);
      return;
    }
    if (!isISODate(target)) return;
    const clamped = clampDate(target, min.value, max.value);
    if (!requestFocusChange(clamped, "imperative")) return;
    if (!reveal(clamped, "imperative")) return;
    send({ type: "NAVIGATE_TO", date: clamped });
    tryFocusDateElement(clamped);
  }

  const state = computed<CalendarState>(() => ({
    value: value.value,
    month: month.value,
    mode: mode.value,
    disabled: disabled.value,
    readonly: readonly.value,
    focused: focused.value,
    anchor: anchor.value,
  }));

  const rootAttrs = computed<Record<string, string | undefined>>(() => ({
    "data-mode": mode.value,
    "data-disabled": disabled.value ? "" : undefined,
    "data-readonly": readonly.value ? "" : undefined,
  }));

  const publicApi: CalendarPublicApi<FullValueReason, FullMonthReason> = {
    getValue: () => value.value,
    setValue: (
      nextValue: CalendarValue,
      { reason = "imperative", event }: CalendarChangeOptions<FullValueReason> = {},
    ) => isPickable(nextValue) && commitValue(nextValue, reason, event),
    getMonth: () => month.value,
    setMonth: (
      nextMonth: ISOMonth,
      { reason = "imperative", event }: CalendarChangeOptions<FullMonthReason> = {},
    ) => commitMonth(nextMonth, reason, event),
    previous: ({ reason = "imperative", event }: CalendarChangeOptions<FullMonthReason> = {}) =>
      step(-1, reason, event),
    next: ({ reason = "imperative", event }: CalendarChangeOptions<FullMonthReason> = {}) =>
      step(1, reason, event),
    focus: focusDate,
  };

  if (options.controller !== undefined) {
    watch(
      () => options.controller?.(),
      (controller, _, onCleanup) => {
        if (controller === undefined) return;
        const detach = attachCalendarController(controller, publicApi);
        onCleanup(detach);
      },
      { immediate: true },
    );
  }

  onBeforeUnmount(() => {
    inMonthDayElements.clear();
  });

  const family: CalendarFamily = {
    id,
    state,
    months,
    headingState,
    stepState,
    pressStep: (direction, event) => {
      step(direction, direction < 0 ? "previous-press" : "next-press", event);
    },
    selectState,
    selectChange,
    gridState,
    gridAttrs,
    weekdayState,
    dayState,
    dayAttrs,
    registerDay,
    onDayClick,
    onDayKeydown,
    onDayPointerdown,
    onDayMousedown,
    onDayPointerenter,
    onDayFocus,
  };

  return {
    ...publicApi,
    family,
    rootAttrs,
    locale: effectiveLocale,
    today,
    min,
    max,
    preferredDate,
    resetFocus: () => send({ type: "RESET_FOCUS" }),
    clearAnchor: () => send({ type: "CLEAR_RANGE" }),
    startRange: (nextAnchor: ISODate) => send({ type: "START_RANGE", anchor: nextAnchor }),
    forceValue: commitValue,
    isBlockedDate,
    isAllowedRange: (start: ISODate, end: ISODate) =>
      isAllowedRange(start, end, currentRangeRules()),
    isPickable,
    getDayElement: (date: ISODate) => inMonthDayElements.get(date),
    syncPageLocale: (el: HTMLElement) => {
      if (pageLocale.value === null) {
        pageLocale.value = resolvePageLocale(el) ?? null;
      }
    },
    reveal,
  };
}
