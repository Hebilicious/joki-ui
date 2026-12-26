// Designed from Vercel's ui-sdk DatePicker (https://github.com/vercel-labs/ui,
// packages/core/src/components/date-picker/date-picker-api.ts and date-picker-parts.ts,
// commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under
// the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0).
// joki-ui's code is its own, written for Vue Vapor + XState v6.

import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onScopeDispose,
  shallowRef,
  useId,
  watch,
  type ComputedRef,
  type ShallowRef,
} from "vue";
import { createActor } from "xstate";
import type {
  CalendarChangeDetails,
  CalendarChangeOptions,
  CalendarFamily,
} from "../calendar/calendar-context.js";
import { normalizeValue, selectedDates, type CalendarValue } from "../calendar/calendar-model.js";
import { useCalendarCore } from "../calendar/use-calendar-core.js";
import type { FieldControlBinding } from "../field/field-context.js";
import { focusMachine } from "../popover/focus-machine.js";
import { partElements } from "../shared/context.js";
import {
  clampDate,
  datePattern,
  formatDate,
  parseDate,
  type DateMatchers,
  type ISODate,
  type ISOMonth,
} from "../shared/date/index.js";
import { ownerForm, watchFormReset, type FormResetWatcher } from "../shared/form.js";
import type { PlacementOptions } from "../shared/placement.js";
import { useAnchoredPlacement } from "../shared/use-anchored-placement.js";
import {
  attachDatePickerController,
  INVALID_DATE_MESSAGE,
  setComponentValidity,
  shortDate,
  valueKey,
  type DatePickerClearState,
  type DatePickerController,
  type DatePickerDismissAttemptDetails,
  type DatePickerDismissReason,
  type DatePickerFamily,
  type DatePickerHintState,
  type DatePickerInputState,
  type DatePickerMode,
  type DatePickerMonthChangeReason,
  type DatePickerOpenChangeReason,
  type DatePickerPresetState,
  type DatePickerPublicApi,
  type DatePickerState,
  type DatePickerValue,
  type DatePickerValueChangeReason,
} from "./date-picker-context.js";
import {
  datePickerReconcileMachine,
  datePickerSlotMachine,
  type DatePickerSlotIndex,
} from "./date-picker-draft-machine.js";

const DEFAULT_PLACEMENT: PlacementOptions = {
  side: "bottom",
  align: "start",
  offset: 4,
};

export interface UseJokiDatePickerOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly startHiddenInput: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly endHiddenInput: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly field: FieldControlBinding | null;
  readonly mode: () => DatePickerMode;
  readonly modelValue: () => DatePickerValue | undefined;
  readonly defaultValue: () => DatePickerValue | undefined;
  readonly month: () => ISOMonth | undefined;
  readonly defaultMonth: () => ISOMonth | undefined;
  readonly open: () => boolean | undefined;
  readonly defaultOpen: () => boolean;
  readonly closeOnSelect: () => boolean;
  readonly dismissible: () => boolean;
  readonly placement: () => PlacementOptions | undefined;
  readonly min: () => ISODate | undefined;
  readonly max: () => ISODate | undefined;
  readonly unavailable: () => DateMatchers | undefined;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly months: () => number;
  readonly pageBy: () => "month" | "page";
  readonly locale: () => string | undefined;
  readonly weekStartsOn: () => number | undefined;
  readonly weekdayFormat: () => "narrow" | "short" | "long";
  readonly monthFormat: () => "narrow" | "short" | "long";
  readonly fixedWeeks: () => boolean;
  readonly showOutsideDays: () => boolean;
  readonly today: () => ISODate | undefined;
  readonly timeZone: () => string | undefined;
  readonly minDays: () => number | undefined;
  readonly maxDays: () => number | undefined;
  readonly allowUnavailable: () => boolean;
  readonly name: () => string | undefined;
  readonly startName: () => string | undefined;
  readonly endName: () => string | undefined;
  readonly form: () => string | undefined;
  readonly required: () => boolean;
  readonly controller: () => DatePickerController | undefined;
  readonly onUpdateValue: (value: DatePickerValue) => void;
  readonly onValueChange: (
    value: DatePickerValue,
    details: CalendarChangeDetails<DatePickerValueChangeReason>,
  ) => void;
  readonly onUpdateMonth: (month: ISOMonth) => void;
  readonly onMonthChange: (
    month: ISOMonth,
    details: CalendarChangeDetails<DatePickerMonthChangeReason>,
  ) => void;
  readonly onUpdateOpen: (open: boolean) => void;
  readonly onOpenChange: (
    open: boolean,
    details: CalendarChangeDetails<DatePickerOpenChangeReason>,
  ) => void;
  readonly onOpenChangeComplete: (open: boolean) => void;
  readonly onDismissAttempt: (details: DatePickerDismissAttemptDetails) => void;
}

export interface UseJokiDatePickerReturn extends DatePickerPublicApi {
  readonly family: DatePickerFamily;
  readonly calendarFamily: CalendarFamily;
  readonly rootAttrs: ComputedRef<Record<string, string | undefined>>;
  readonly startHiddenAttrs: ComputedRef<Record<string, string | undefined> | null>;
  readonly endHiddenAttrs: ComputedRef<Record<string, string | undefined> | null>;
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

function asDatePickerValue(mode: DatePickerMode, raw: CalendarValue): DatePickerValue {
  return normalizeValue(mode, raw) as DatePickerValue;
}

export function useJokiDatePicker(options: UseJokiDatePickerOptions): UseJokiDatePickerReturn {
  const uid = useId();
  const elements = partElements();
  const hintId = `joki-date-picker-hint-${uid}`;

  const registeredHintIds = shallowRef<readonly string[]>([]);
  const activeHintId = computed<string | undefined>(() => registeredHintIds.value[0]);

  const inputElements: [HTMLInputElement | null, HTMLInputElement | null] = [null, null];
  const triggerElement = shallowRef<HTMLElement | null>(null);
  const contentPlacementGetter = shallowRef<(() => PlacementOptions | undefined) | null>(null);

  const localOpen = shallowRef<boolean>(options.open() ?? options.defaultOpen());
  const isOpen = computed<boolean>(() => {
    const controlled = options.open();
    return controlled !== undefined ? controlled : localOpen.value;
  });

  const initialValue = shallowRef<DatePickerValue>(
    asDatePickerValue(options.mode(), options.defaultValue() ?? null),
  );
  watch(
    () => options.defaultValue(),
    (next) => {
      if (next !== undefined) {
        initialValue.value = asDatePickerValue(options.mode(), next);
      }
    },
    { flush: "sync" },
  );

  let disposed = false;
  const startActor = createActor(datePickerSlotMachine);
  const endActor = createActor(datePickerSlotMachine);
  const reconcileActor = createActor(datePickerReconcileMachine);
  const focusActor = createActor(focusMachine);
  startActor.start();
  endActor.start();
  reconcileActor.start();
  focusActor.start();

  const startSnapshot = shallowRef(startActor.getSnapshot());
  const endSnapshot = shallowRef(endActor.getSnapshot());
  const startSub = startActor.subscribe((next) => {
    startSnapshot.value = next;
  });
  const endSub = endActor.subscribe((next) => {
    endSnapshot.value = next;
  });

  const slotActor = (index: DatePickerSlotIndex) => (index === 0 ? startActor : endActor);
  const sendSlot = (index: DatePickerSlotIndex, event: Parameters<typeof startActor.send>[0]) => {
    if (!disposed) slotActor(index).send(event);
  };
  const sendBothSlots = (event: Parameters<typeof startActor.send>[0]) => {
    if (!disposed) {
      startActor.send(event);
      endActor.send(event);
    }
  };
  const sendReconcile: typeof reconcileActor.send = (event) => {
    if (!disposed) reconcileActor.send(event);
  };

  onScopeDispose(() => {
    disposed = true;
    startSub.unsubscribe();
    endSub.unsubscribe();
    startActor.stop();
    endActor.stop();
    reconcileActor.stop();
    focusActor.stop();
  });

  let resetWatcher: FormResetWatcher | undefined;

  const calendar = useCalendarCore<DatePickerValueChangeReason, DatePickerMonthChangeReason>({
    root: options.root,
    mode: options.mode,
    modelValue: options.modelValue,
    defaultValue: options.defaultValue,
    month: options.month,
    defaultMonth: options.defaultMonth,
    min: options.min,
    max: options.max,
    unavailable: options.unavailable,
    disabled: () => options.disabled() || Boolean(options.field?.disabled()),
    readonly: options.readonly,
    deselectable: () => false,
    months: options.months,
    pageBy: options.pageBy,
    locale: options.locale,
    weekStartsOn: options.weekStartsOn,
    weekdayFormat: options.weekdayFormat,
    monthFormat: options.monthFormat,
    fixedWeeks: options.fixedWeeks,
    showOutsideDays: options.showOutsideDays,
    today: options.today,
    timeZone: options.timeZone,
    minDays: options.minDays,
    maxDays: options.maxDays,
    allowUnavailable: options.allowUnavailable,
    onUpdateValue: (next) => {
      options.onUpdateValue(asDatePickerValue(options.mode(), next));
    },
    onValueChange: (next, details) => {
      options.onValueChange(asDatePickerValue(options.mode(), next), details);
    },
    onUpdateMonth: options.onUpdateMonth,
    onMonthChange: options.onMonthChange,
    onPicked: (event) => {
      clearDrafts();
      syncAllInputs();
      if (options.closeOnSelect()) {
        commitOpen(false, "item-press", event);
      }
    },
  });

  const initialMonth = shallowRef<ISOMonth>(calendar.getMonth());
  const mode = computed<DatePickerMode>(() => options.mode());
  const value = computed<DatePickerValue>(() =>
    asDatePickerValue(mode.value, calendar.family.state.value.value),
  );
  const currentValueKey = computed<string>(() => valueKey(value.value));
  const disabled = computed<boolean>(() => calendar.family.state.value.disabled);
  const readonly = computed<boolean>(() => calendar.family.state.value.readonly);
  const anchor = computed<ISODate | null>(() => calendar.family.state.value.anchor);

  onMounted(() => {
    if (
      options.month() === undefined &&
      options.defaultMonth() === undefined &&
      selectedDates(value.value).length === 0
    ) {
      initialMonth.value = calendar.getMonth();
    }
  });

  function isSlotInvalid(index: DatePickerSlotIndex): boolean {
    const snap = index === 0 ? startSnapshot.value : endSnapshot.value;
    return snap.matches("invalid") && snap.context.draftFor === currentValueKey.value;
  }

  function slotDraft(index: DatePickerSlotIndex): string | null {
    const snap = index === 0 ? startSnapshot.value : endSnapshot.value;
    return !snap.matches("clean") && snap.context.draftFor === currentValueKey.value
      ? snap.context.draft
      : null;
  }

  function dateAt(index: DatePickerSlotIndex): ISODate | null {
    if (mode.value !== "range") {
      return index === 0 ? (value.value as ISODate | null) : null;
    }
    if (anchor.value !== null) {
      return index === 0 ? anchor.value : null;
    }
    const range = value.value as [ISODate, ISODate] | null;
    return range?.[index] ?? null;
  }

  function committedDateAt(index: DatePickerSlotIndex): ISODate | null {
    if (mode.value !== "range") {
      return index === 0 ? (value.value as ISODate | null) : null;
    }
    const range = value.value as [ISODate, ISODate] | null;
    return range?.[index] ?? null;
  }

  function textOf(index: DatePickerSlotIndex, locale = calendar.locale.value): string {
    const draft = slotDraft(index);
    if (draft !== null) return draft;
    const date = dateAt(index);
    return date !== null ? shortDate(date, locale) : "";
  }

  function syncInputValidity(index: DatePickerSlotIndex): void {
    const el = inputElements[index];
    if (el === null) return;
    const changed = setComponentValidity(el, isSlotInvalid(index) ? INVALID_DATE_MESSAGE : "");
    if (changed) {
      options.field?.checkValidity();
    }
  }

  function syncInputDom(index: DatePickerSlotIndex): void {
    const el = inputElements[index];
    if (el === null) return;
    const expected = textOf(index);
    if (el.value !== expected) {
      el.value = expected;
    }
    syncInputValidity(index);
  }

  function syncHiddenDom(): void {
    const startHidden = options.startHiddenInput.value;
    if (startHidden !== null) {
      const next = committedDateAt(0) ?? "";
      if (startHidden.value !== next) startHidden.value = next;
    }
    const endHidden = options.endHiddenInput.value;
    if (endHidden !== null) {
      const next = committedDateAt(1) ?? "";
      if (endHidden.value !== next) endHidden.value = next;
    }
  }

  function syncAllInputs(): void {
    syncInputDom(0);
    syncInputDom(1);
    syncHiddenDom();
  }

  function clearDrafts(): void {
    sendBothSlots({ type: "CLEAR", valueKey: currentValueKey.value });
    sendReconcile({ type: "CLEAR_PARTIAL_NULL" });
  }

  function showValue(): void {
    const first = selectedDates(value.value)[0];
    if (first !== undefined) {
      calendar.reveal(first, "imperative");
    }
  }

  watch(
    currentValueKey,
    (nextKey) => {
      const snap = reconcileActor.getSnapshot();
      const shouldReveal =
        snap.matches({ pendingReveal: "awaiting" }) &&
        snap.context.revealExpectedKey === nextKey;
      const restoreAnchor =
        snap.matches({ partialAnchor: "awaitingNull" }) && nextKey === "null"
          ? snap.context.pendingAnchor
          : null;
      sendBothSlots({ type: "SYNC_VALUE", valueKey: nextKey });
      sendReconcile({ type: "CLEAR_PARTIAL_NULL" });
      sendReconcile({ type: "CLEAR_REVEAL" });
      if (restoreAnchor !== null) {
        calendar.startRange(restoreAnchor);
      }
      resetWatcher?.invalidate();
      if (shouldReveal) {
        showValue();
      }
      syncAllInputs();
    },
    { flush: "sync" },
  );

  watch(
    [() => calendar.locale.value, anchor, startSnapshot, endSnapshot],
    () => {
      syncAllInputs();
    },
    { flush: "post" },
  );

  function readDate(text: string): ISODate | null | undefined {
    if (text.trim() === "") return null;
    return parseDate(text, calendar.locale.value, {
      referenceDate: calendar.today.value ?? undefined,
    });
  }

  function setText(index: DatePickerSlotIndex, text: string): void {
    if (disposed) return;
    const key = currentValueKey.value;
    const otherIndex: DatePickerSlotIndex = index === 0 ? 1 : 0;
    sendSlot(otherIndex, { type: "SYNC_VALUE", valueKey: key });
    sendSlot(index, { type: "TYPE", text, valueKey: key });
  }

  function commitInput(index: DatePickerSlotIndex, event?: Event): void {
    if (disposed) return;
    const draft = slotDraft(index);
    if (draft === null) return;
    const parsed = readDate(draft);
    if (parsed === undefined || (parsed !== null && calendar.isBlockedDate(parsed))) {
      sendSlot(index, { type: "MARK_INVALID", valueKey: currentValueKey.value });
      syncInputValidity(index);
      return;
    }

    if (mode.value !== "range") {
      calendar.forceValue(parsed, "input-commit", event);
      clearDrafts();
      syncAllInputs();
      if (parsed !== null) {
        calendar.reveal(parsed, "input-commit", event);
      }
      return;
    }

    const otherIndex: DatePickerSlotIndex = index === 0 ? 1 : 0;
    const otherDraft = slotDraft(otherIndex);
    const otherParsed = otherDraft === null ? dateAt(otherIndex) : readDate(otherDraft);
    const otherBlocked =
      otherParsed !== null && otherParsed !== undefined && calendar.isBlockedDate(otherParsed);
    const otherValidDate = otherBlocked ? undefined : otherParsed;
    const start = index === 0 ? parsed : otherValidDate;
    const end = index === 1 ? parsed : otherValidDate;

    if (start !== null && start !== undefined && end !== null && end !== undefined) {
      if (start > end || !calendar.isAllowedRange(start, end)) {
        sendSlot(index, { type: "MARK_INVALID", valueKey: currentValueKey.value });
        syncInputValidity(index);
        return;
      }
      calendar.clearAnchor();
      calendar.forceValue([start, end], "input-commit", event);
      clearDrafts();
      syncAllInputs();
      if (parsed !== null) {
        calendar.reveal(parsed, "input-commit", event);
      }
      return;
    }

    if (start === null && end === null) {
      calendar.clearAnchor();
      calendar.forceValue(null, "input-commit", event);
      clearDrafts();
      syncAllInputs();
      return;
    }

    const locale = calendar.locale.value;
    const nextStartDraft =
      start !== null && start !== undefined
        ? shortDate(start, locale)
        : start === null
          ? ""
          : otherIndex === 0
            ? otherDraft
            : slotDraft(0);
    const nextEndDraft =
      end !== null && end !== undefined
        ? shortDate(end, locale)
        : end === null
          ? ""
          : otherIndex === 1
            ? otherDraft
            : slotDraft(1);
    const otherStillInvalid = otherValidDate === undefined;
    const partialAnchor = start !== null && start !== undefined ? start : null;

    const emittedNull = calendar.forceValue(null, "input-commit", event);
    const awaitingNull =
      emittedNull && options.modelValue() !== undefined && value.value !== null;
    if (partialAnchor !== null) {
      calendar.startRange(partialAnchor);
    } else {
      calendar.clearAnchor();
    }
    const key = currentValueKey.value;
    sendSlot(0, {
      type: "COMMIT_PARTIAL",
      valueKey: key,
      draft: nextStartDraft,
      invalid: otherIndex === 0 ? otherStillInvalid : false,
      awaitingNull,
    });
    sendSlot(1, {
      type: "COMMIT_PARTIAL",
      valueKey: key,
      draft: nextEndDraft,
      invalid: otherIndex === 1 ? otherStillInvalid : false,
      awaitingNull,
    });
    if (awaitingNull) {
      sendReconcile({ type: "EXPECT_PARTIAL_NULL", anchor: partialAnchor });
      void nextTick(() => {
        sendBothSlots({ type: "SETTLE_PENDING" });
        sendReconcile({ type: "CLEAR_PARTIAL_NULL" });
      });
    } else {
      sendReconcile({ type: "CLEAR_PARTIAL_NULL" });
    }
    syncAllInputs();
    if (parsed !== null) {
      calendar.reveal(parsed, "input-commit", event);
    }
  }

  function pickValue(
    next: DatePickerValue,
    reason: DatePickerValueChangeReason,
    event?: Event,
  ): boolean {
    if (!calendar.isPickable(next)) return false;
    const normalized = asDatePickerValue(mode.value, next);
    calendar.clearAnchor();
    clearDrafts();
    const changed = calendar.forceValue(normalized, reason, event);
    syncAllInputs();
    const first = selectedDates(normalized)[0];
    if (first !== undefined && reason === "preset-press") {
      calendar.reveal(first, reason, event);
    }
    return changed;
  }

  function focusInput(): void {
    const invalidEl = isSlotInvalid(0)
      ? inputElements[0]
      : isSlotInvalid(1)
        ? inputElements[1]
        : null;
    (invalidEl ?? inputElements[0])?.focus();
  }

  function reset(): void {
    if (options.modelValue() !== undefined && options.defaultValue() === undefined) {
      syncAllInputs();
      return;
    }
    calendar.clearAnchor();
    clearDrafts();
    calendar.forceValue(initialValue.value, "reset");
    syncAllInputs();
  }

  function commitOpen(
    next: boolean,
    reason: DatePickerOpenChangeReason,
    event?: Event,
  ): boolean {
    if (next === isOpen.value) return false;
    if (next && disabled.value) return false;
    const details = makeDetails(reason, event);
    options.onOpenChange(next, details);
    if (details.canceled) return false;
    if (!next) {
      sendReconcile({ type: "REQUEST_CLOSE", reason });
    }
    if (options.open() === undefined) {
      localOpen.value = next;
    }
    options.onUpdateOpen(next);
    if (!next && options.open() !== undefined) {
      void nextTick(() => sendReconcile({ type: "CLEAR_CLOSE" }));
    }
    return true;
  }

  function dismiss(reason: DatePickerDismissReason, event?: Event): void {
    if (!isOpen.value) return;
    if (!options.dismissible()) {
      options.onDismissAttempt({ reason, event });
      return;
    }
    commitOpen(false, reason, event);
  }

  function dismissFromOutside(event: PointerEvent): void {
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (elements.panel.value?.contains(target) || triggerElement.value?.contains(target)) {
      return;
    }
    dismiss("outside-press", event);
  }

  function focusDialogContent(): void {
    const targetDate = calendar.family.state.value.focused ?? calendar.preferredDate.value;
    const dayEl = calendar.getDayElement(targetDate);
    if (dayEl !== undefined && dayEl.isConnected) {
      dayEl.focus({ preventScroll: true });
      return;
    }
    elements.panel.value?.focus({ preventScroll: true });
  }

  function restoreTarget(): HTMLElement | null {
    return triggerElement.value ?? elements.trigger() ?? inputElements[0];
  }

  function effectivePlacement(): PlacementOptions {
    return {
      ...DEFAULT_PLACEMENT,
      ...options.placement(),
      ...contentPlacementGetter.value?.(),
    };
  }

  useAnchoredPlacement(
    () => inputElements[0] ?? triggerElement.value ?? elements.trigger(),
    () => elements.panel.value,
    () => isOpen.value,
    effectivePlacement,
    `--${elements.panelId.replace(/[^\w-]/g, "-")}-anchor`,
  );

  watch(
    isOpen,
    (nowOpen, wasOpen) => {
      if (nowOpen) {
        sendReconcile({ type: "CLEAR_CLOSE" });
        calendar.resetFocus();
        const firstSelected = selectedDates(value.value)[0] ?? anchor.value;
        if (firstSelected !== null && firstSelected !== undefined) {
          calendar.reveal(
            clampDate(firstSelected, calendar.min.value, calendar.max.value),
            "imperative",
          );
        } else if (calendar.getMonth() !== initialMonth.value) {
          calendar.setMonth(initialMonth.value, { reason: "imperative" });
        }
        if (typeof document !== "undefined") {
          document.addEventListener("pointerdown", dismissFromOutside, true);
        }
        focusActor.send({ type: "OPEN", focus: focusDialogContent });
        void nextTick(() => {
          if (disposed) return;
          if (focusActor.getSnapshot().matches("waiting")) {
            focusActor.send({ type: "RENDERED", open: isOpen.value });
          }
          if (isOpen.value) {
            options.onOpenChangeComplete(true);
          }
        });
        return;
      }

      if (focusActor.getSnapshot().matches("waiting")) {
        focusActor.send({ type: "CLOSE" });
      }
      if (typeof document !== "undefined") {
        document.removeEventListener("pointerdown", dismissFromOutside, true);
      }
      const closeReason = reconcileActor.getSnapshot().context.closeReason;
      sendReconcile({ type: "CLEAR_CLOSE" });
      const panel = elements.panel.value;
      const shouldRestore =
        wasOpen &&
        closeReason !== "outside-press" &&
        closeReason !== "focus-out" &&
        panel !== null &&
        panel.contains(document.activeElement);
      if (shouldRestore) {
        restoreTarget()?.focus({ preventScroll: true });
      }
    },
  );

  watch(disabled, (nowDisabled) => {
    if (nowDisabled && isOpen.value) {
      commitOpen(false, "imperative");
    }
  });

  onMounted(() => {
    syncAllInputs();
    if (isOpen.value) {
      document.addEventListener("pointerdown", dismissFromOutside, true);
      focusActor.send({ type: "OPEN", focus: focusDialogContent });
      void nextTick(() => {
        if (!disposed && focusActor.getSnapshot().matches("waiting")) {
          focusActor.send({ type: "RENDERED", open: isOpen.value });
        }
      });
    }
    const rootEl = options.root.value;
    if (rootEl !== null) {
      resetWatcher = watchFormReset(
        rootEl,
        () =>
          options.startHiddenInput.value?.form ??
          inputElements[0]?.form ??
          ownerForm(rootEl, options.form()),
        reset,
      );
    }
  });

  onBeforeUnmount(() => {
    document.removeEventListener("pointerdown", dismissFromOutside, true);
    resetWatcher?.stop();
    resetWatcher = undefined;
  });

  function registerInput(index: DatePickerSlotIndex, el: HTMLInputElement | null): void {
    const prev = inputElements[index];
    if (prev !== null && el === null) {
      const cleared = setComponentValidity(prev, "");
      if (cleared) options.field?.checkValidity();
    }
    inputElements[index] = el;
    if (el === null) return;

    const shown = [textOf(index), textOf(index, "en-US")];
    const hasPreHydrationEdit =
      el.hasAttribute("value") && el.value !== el.defaultValue && !shown.includes(el.value);
    if (hasPreHydrationEdit) {
      calendar.syncPageLocale(el);
      setText(index, el.value);
      if (!el.matches(":focus")) {
        commitInput(index);
      }
    } else {
      syncInputDom(index);
    }
  }

  function handleInputKeydown(index: DatePickerSlotIndex, event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    if (event.key === "Enter") {
      commitInput(index, event);
    } else if (event.key === "ArrowDown" && event.altKey && !isOpen.value) {
      event.preventDefault();
      commitOpen(true, "trigger-press", event);
    }
  }

  const triggerLabel = computed<string>(() => {
    const base = mode.value === "range" ? "Choose dates" : "Choose date";
    const current = value.value;
    if (current === null) return base;
    const locale = calendar.locale.value;
    if (mode.value === "range" && Array.isArray(current)) {
      return `${base}, ${formatDate(current[0], locale)} to ${formatDate(current[1], locale)}`;
    }
    return `${base}, ${formatDate(current as ISODate, locale)}`;
  });

  const dialogLabel = computed<string>(() =>
    mode.value === "range" ? "Choose dates" : "Choose date",
  );

  const hintState = computed<DatePickerHintState>(() => {
    const { placeholder, example } = datePattern(calendar.locale.value);
    return { placeholder, example };
  });

  const clearState = computed<DatePickerClearState>(() => ({
    empty: value.value === null && anchor.value === null,
    disabled: disabled.value || readonly.value,
  }));

  const state = computed<DatePickerState>(() => ({
    value: value.value,
    mode: mode.value,
    open: isOpen.value,
    disabled: disabled.value,
    readonly: readonly.value,
    invalid: isSlotInvalid(0) || isSlotInvalid(1),
  }));

  const rootAttrs = computed<Record<string, string | undefined>>(() => ({
    "data-mode": mode.value,
    "data-state": isOpen.value ? "open" : "closed",
    "data-disabled": disabled.value ? "" : undefined,
    "data-readonly": readonly.value ? "" : undefined,
    "data-invalid": state.value.invalid ? "" : undefined,
  }));

  const startHiddenName = computed<string | undefined>(() => {
    const fieldName = options.field?.name();
    return mode.value === "range"
      ? (options.startName() ?? options.name() ?? fieldName)
      : (options.name() ?? fieldName);
  });

  const endHiddenName = computed<string | undefined>(() => {
    if (mode.value !== "range") return undefined;
    return options.endName() ?? options.name() ?? options.field?.name();
  });

  const startHiddenAttrs = computed<Record<string, string | undefined> | null>(() => {
    const name = startHiddenName.value;
    if (name === undefined) return null;
    return {
      type: "hidden",
      name,
      value: committedDateAt(0) ?? "",
      form: options.form(),
      disabled: disabled.value ? "" : undefined,
    };
  });

  const endHiddenAttrs = computed<Record<string, string | undefined> | null>(() => {
    const name = endHiddenName.value;
    if (name === undefined) return null;
    return {
      type: "hidden",
      name,
      value: committedDateAt(1) ?? "",
      form: options.form(),
      disabled: disabled.value ? "" : undefined,
    };
  });

  function inputState(index: DatePickerSlotIndex): DatePickerInputState {
    return {
      invalid: isSlotInvalid(index),
      disabled: disabled.value,
      readonly: readonly.value,
    };
  }

  function inputAttrs(index: DatePickerSlotIndex): Record<string, unknown> {
    const invalid = isSlotInvalid(index);
    return {
      type: "text",
      ...(typeof document === "undefined" ? { value: textOf(index) } : {}),
      form: options.form(),
      autocomplete: "off",
      autocorrect: "off",
      spellcheck: "false",
      required: options.required() ? "" : undefined,
      disabled: disabled.value ? "" : undefined,
      readonly: readonly.value ? "" : undefined,
      "aria-invalid": invalid ? "true" : undefined,
      "aria-describedby": activeHintId.value,
      "data-invalid": invalid ? "" : undefined,
      "data-disabled": disabled.value ? "" : undefined,
      "data-readonly": readonly.value ? "" : undefined,
      onInput: (event: Event) => {
        if (event.target instanceof HTMLInputElement) {
          setText(index, event.target.value);
        }
      },
      onKeydown: (event: KeyboardEvent) => handleInputKeydown(index, event),
      onFocusout: (event: FocusEvent) => commitInput(index, event),
    };
  }

  function presetState(presetValue: DatePickerValue): DatePickerPresetState {
    const normalized = asDatePickerValue(mode.value, presetValue);
    return {
      selected: valueKey(value.value) === valueKey(normalized),
      disabled: !calendar.isPickable(presetValue),
    };
  }

  const publicApi: DatePickerPublicApi = {
    isOpen: () => isOpen.value,
    setOpen: (
      next: boolean,
      { reason = "imperative", event }: CalendarChangeOptions<DatePickerOpenChangeReason> = {},
    ) => commitOpen(next, reason, event),
    open: ({ reason = "imperative", event }: CalendarChangeOptions<DatePickerOpenChangeReason> = {}) =>
      commitOpen(true, reason, event),
    close: ({
      reason = "imperative",
      event,
    }: CalendarChangeOptions<DatePickerOpenChangeReason> = {}) =>
      commitOpen(false, reason, event),
    toggle: ({
      reason = "imperative",
      event,
    }: CalendarChangeOptions<DatePickerOpenChangeReason> = {}) =>
      commitOpen(!isOpen.value, reason, event),
    getValue: () => value.value,
    setValue: (
      nextValue: DatePickerValue,
      { reason = "imperative", event }: CalendarChangeOptions<DatePickerValueChangeReason> = {},
    ) => {
      if (!calendar.isPickable(nextValue)) return false;
      calendar.clearAnchor();
      clearDrafts();
      const before = value.value;
      const result = calendar.forceValue(nextValue, reason, event);
      syncAllInputs();
      const held = value.value;
      const asked = asDatePickerValue(mode.value, nextValue);
      if (held !== before || valueKey(held) === valueKey(asked)) {
        showValue();
      } else if (result && options.modelValue() !== undefined) {
        sendReconcile({ type: "REQUEST_REVEAL", expectedKey: valueKey(asked) });
        void nextTick(() => sendReconcile({ type: "CLEAR_REVEAL" }));
      }
      return result;
    },
    clear: ({
      reason = "imperative",
      event,
    }: CalendarChangeOptions<DatePickerValueChangeReason> = {}) =>
      pickValue(null, reason, event),
    getMonth: calendar.getMonth,
    setMonth: calendar.setMonth,
    previous: calendar.previous,
    next: calendar.next,
    focus: calendar.focus,
  };

  watch(
    options.controller,
    (controller, _, onCleanup) => {
      if (controller === undefined) return;
      onCleanup(attachDatePickerController(controller, publicApi));
    },
    { immediate: true },
  );

  const family: DatePickerFamily = {
    elements,
    hintId,
    activeHintId,
    open: isOpen,
    state,
    months: calendar.family.months,
    hintState,
    clearState,
    triggerLabel,
    dialogLabel,
    inputState,
    inputAttrs,
    presetState,
    registerInput,
    registerTrigger: (el) => {
      triggerElement.value = el;
    },
    registerHint: (id) => {
      registeredHintIds.value = [...registeredHintIds.value, id];
      return () => {
        registeredHintIds.value = registeredHintIds.value.filter((entry) => entry !== id);
      };
    },
    setContentPlacement: (getter) => {
      contentPlacementGetter.value = getter;
      return () => {
        if (contentPlacementGetter.value === getter) {
          contentPlacementGetter.value = null;
        }
      };
    },
    onTriggerClick: (event) => {
      if (disabled.value) return;
      commitOpen(!isOpen.value, "trigger-press", event);
    },
    onClearClick: (event) => {
      if (disabled.value || readonly.value) return;
      pickValue(null, "clear-press", event);
      focusInput();
    },
    onPresetClick: (presetValue, event) => {
      if (!calendar.isPickable(presetValue)) return;
      pickValue(presetValue, "preset-press", event);
      if (options.closeOnSelect()) {
        commitOpen(false, "preset-press", event);
      }
    },
    onEscapeKey: (event) => {
      if (mode.value === "range" && anchor.value !== null) {
        calendar.clearAnchor();
        return;
      }
      dismiss("escape-key", event);
    },
    onExitComplete: () => {
      options.onOpenChangeComplete(false);
    },
  };

  return {
    ...publicApi,
    family,
    calendarFamily: calendar.family,
    rootAttrs,
    startHiddenAttrs,
    endHiddenAttrs,
  };
}
