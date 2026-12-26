// Shared Vue Vapor composable for segmented date and time inputs (JokiDateInput and JokiTimeInput).
//
// Designed from Vercel's ui-sdk date-input primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/date-input/date-input-api.ts and date-input-parts.ts, commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor and XState v6.

import {
  computed,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  onScopeDispose,
  shallowRef,
  watch,
  type ComputedRef,
  type ShallowRef,
} from "vue";
import { createActor } from "xstate";
import { useFieldControl } from "../../field/field-context.js";
import { parseDate, type DateMatchers } from "../date/index.js";
import {
  bindSegmentSubmit,
  dispatchNativeChange,
  ownerForm,
  setComponentValidity,
  watchFieldsetDisabled,
  watchFormReset,
  type FormResetWatcher,
  type ValidityFlag,
} from "../form.js";
import { resolvePageLocale, toLocale } from "../gauge.js";
import { isInputMethodKeydown } from "../input-method.js";
import { isRightToLeft } from "../roving-focus.js";
import { segmentedMachine } from "./segmented-machine.js";
import {
  boundsOf,
  clampDay,
  fieldsOf,
  hourCycleOf,
  isPartialFields,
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
  type DateInputSegmentData,
  type EditableSegmentType,
  type HourCycle,
  type SegmentedBuffer,
  type SegmentedDataState,
  type SegmentedFields,
  type SegmentedFormat,
  type SegmentedKind,
} from "./segmented-model.js";

export type SegmentedValueChangeReason =
  | "input-change"
  | "step-key"
  | "paste"
  | "reset"
  | "restore"
  | "imperative";

export interface SegmentedChangeOptions {
  readonly reason?: SegmentedValueChangeReason | undefined;
  readonly event?: Event | undefined;
}

export interface SegmentedValueChangeDetails {
  readonly reason: SegmentedValueChangeReason;
  readonly event?: Event | undefined;
  readonly canceled: boolean;
  cancel(): void;
}

export interface SegmentedInputState {
  readonly value: string | null;
  readonly segments: readonly DateInputSegmentData[];
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly required: boolean;
  readonly invalid: boolean;
  readonly empty: boolean;
}

export interface SegmentedSegmentState extends DateInputSegmentData {
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly required: boolean;
  readonly invalid: boolean;
}

export interface SegmentedInputPublicApi {
  readonly getValue: () => string | null;
  readonly setValue: (value: string | null, options?: SegmentedChangeOptions) => boolean;
  readonly clear: (options?: SegmentedChangeOptions) => boolean;
  readonly focus: (segment?: EditableSegmentType | string) => void;
}

const CONTROLLER_API = Symbol("joki-segmented-input-controller-api");

export interface SegmentedInputController extends SegmentedInputPublicApi {
  readonly [CONTROLLER_API]: { value: SegmentedInputPublicApi | null };
}

export function createSegmentedInputController(): SegmentedInputController {
  const api = shallowRef<SegmentedInputPublicApi | null>(null);
  return {
    [CONTROLLER_API]: api,
    getValue: () => api.value?.getValue() ?? null,
    setValue: (value, options) => api.value?.setValue(value, options) ?? false,
    clear: (options) => api.value?.clear(options) ?? false,
    focus: (segment) => api.value?.focus(segment),
  };
}

export function attachSegmentedInputController(
  controller: SegmentedInputController,
  api: SegmentedInputPublicApi,
): () => void {
  controller[CONTROLLER_API].value = api;
  return () => {
    if (controller[CONTROLLER_API].value === api) {
      controller[CONTROLLER_API].value = null;
    }
  };
}

export interface SegmentedInputFamily {
  readonly segmentData: (fallback: DateInputSegmentData) => SegmentedSegmentState;
  readonly segmentBindings: (
    fallback: DateInputSegmentData,
    callSiteAttrs: Record<string, unknown>,
  ) => Record<string, unknown>;
  readonly registerSegment: (
    element: HTMLInputElement,
    getType: () => EditableSegmentType,
  ) => () => void;
}

export interface UseSegmentedInputOptions {
  readonly kind: SegmentedKind;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly hiddenInput: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly modelValue: () => string | null | undefined;
  readonly defaultValue: () => string | null | undefined;
  readonly granularity: () => DateInputGranularity | undefined;
  readonly hourCycle: () => HourCycle | undefined;
  readonly min: () => string | undefined;
  readonly max: () => string | undefined;
  readonly unavailable?: () => DateMatchers | undefined;
  readonly locale: () => string | undefined;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly controller: () => SegmentedInputController | undefined;
  readonly attrs: Record<string, unknown>;
  readonly onUpdateModelValue: (value: string | null) => void;
  readonly onValueChange: (value: string | null, details: SegmentedValueChangeDetails) => void;
}

export interface UseSegmentedInputResult extends SegmentedInputPublicApi {
  readonly family: SegmentedInputFamily;
  readonly state: ComputedRef<SegmentedInputState>;
  readonly rootBindings: ComputedRef<Record<string, unknown>>;
  readonly hiddenInputBindings: ComputedRef<Record<string, unknown>>;
}

interface RegisteredSegment {
  readonly el: HTMLInputElement;
  readonly getType: () => EditableSegmentType;
  readonly initialDomValue: string;
  readonly hasPreHydrationEdit: boolean;
  readonly syncDom: () => void;
  readonly selectSoon: () => void;
}

const SEPARATORS = /[\s/.,:\-–]/;
const STEP_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);
const nativeRangeMessages = /* @__PURE__ */ new Map<string, string>();
const UNAVAILABLE_MESSAGE = "This date isn't available.";

function keyOf(value: string | null): string {
  return String(value);
}

function asNonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function compareDomOrder(a: HTMLElement, b: HTMLElement): number {
  if (a === b) return 0;
  const pos = a.compareDocumentPosition(b);
  if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
  if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
  return 0;
}

function rangeMessage(
  kind: SegmentedKind,
  granularity: DateInputGranularity,
  min: string | null,
  max: string | null,
  problem: "rangeUnderflow" | "rangeOverflow",
): string {
  const bound = (problem === "rangeUnderflow" ? min : max) ?? "";
  const fallback =
    problem === "rangeUnderflow"
      ? `Value must be ${bound} or later.`
      : `Value must be ${bound} or earlier.`;
  if (typeof document === "undefined") return fallback;

  const inputType = kind === "time" ? "time" : granularity === "day" ? "date" : "datetime-local";
  const cacheKey = `${inputType}|${problem}|${bound}`;
  let message = nativeRangeMessages.get(cacheKey);
  if (message === undefined) {
    const probe = document.createElement("input");
    probe.type = inputType;
    const nativeBound =
      inputType === "datetime-local" && !bound.includes("T")
        ? `${bound}T${problem === "rangeUnderflow" ? "00:00" : "23:59"}`
        : bound;
    if (problem === "rangeUnderflow") {
      probe.min = nativeBound;
      probe.value =
        inputType === "time" ? "00:00" : inputType === "date" ? "0001-01-01" : "0001-01-01T00:00";
    } else {
      probe.max = nativeBound;
      probe.value =
        inputType === "time" ? "23:59" : inputType === "date" ? "9999-12-31" : "9999-12-31T23:59";
    }
    message = probe.validationMessage || fallback;
    nativeRangeMessages.set(cacheKey, message);
  }
  return message;
}

function createValueChangeDetails(
  reason: SegmentedValueChangeReason,
  event?: Event,
): SegmentedValueChangeDetails {
  let canceled = false;
  return {
    reason,
    event,
    get canceled() {
      return canceled;
    },
    cancel() {
      canceled = true;
    },
  };
}

function pickFieldGroupAttrs(
  fieldAttrs: ReturnType<NonNullable<ReturnType<typeof useFieldControl>>["attrs"]> | undefined,
): Record<string, unknown> {
  if (fieldAttrs === undefined) return {};
  return {
    id: fieldAttrs.id,
    "aria-labelledby": fieldAttrs["aria-labelledby"],
    "aria-describedby": fieldAttrs["aria-describedby"],
    "data-focused": fieldAttrs["data-focused"],
    "data-valid": fieldAttrs["data-valid"],
  };
}

export function useSegmentedInput(options: UseSegmentedInputOptions): UseSegmentedInputResult {
  const field = useFieldControl();

  const pageLocale = shallowRef<string | null>(null);
  const formDisabled = shallowRef(false);

  const activeLocale = computed(
    () => toLocale(options.locale()) ?? pageLocale.value ?? "en-US",
  );
  const resolvedGranularity = computed<DateInputGranularity>(
    () => options.granularity() ?? (options.kind === "date" ? "day" : "minute"),
  );
  const resolvedHourCycle = computed<HourCycle>(() => {
    const explicit = options.hourCycle();
    return explicit === 12 || explicit === 24 ? explicit : hourCycleOf(activeLocale.value);
  });

  const format = computed<SegmentedFormat>(() => ({
    kind: options.kind,
    granularity: resolvedGranularity.value,
    hourCycle: resolvedHourCycle.value,
    locale: activeLocale.value,
  }));

  const storageFormat = computed(() => ({
    kind: options.kind,
    granularity: resolvedGranularity.value,
    hourCycle: 24 as HourCycle,
  }));

  const normalize = (raw: unknown): string | null => normalizeValue(raw, storageFormat.value);

  const initialDefault = shallowRef<string | null>(normalize(options.defaultValue() ?? null));
  const localValue = shallowRef<string | null>(
    normalize(options.modelValue() !== undefined ? options.modelValue() : (options.defaultValue() ?? null)),
  );

  watch(
    () => [options.defaultValue(), resolvedGranularity.value] as const,
    ([next]) => {
      if (next !== undefined) initialDefault.value = normalize(next);
    },
    { flush: "sync" },
  );

  let disposed = false;
  let mounted = false;
  let carrier: HTMLInputElement | undefined;
  let resetWatcher: FormResetWatcher | undefined;

  function handleControlledReconcile(requested: string | null): void {
    if (disposed || options.modelValue() === undefined) return;
    const propNow = normalize(options.modelValue());
    if (propNow !== requested) {
      localValue.value = propNow;
      send({ type: "SYNC_EXTERNAL" });
      syncHiddenDom(propNow);
      syncAllSegmentInputs();
      validateCarrier();
    }
  }

  const actor = createActor(segmentedMachine, {
    input: { onControlledReconcile: handleControlledReconcile },
  });
  actor.start();
  const snapshot = shallowRef(actor.getSnapshot());
  const subscription = actor.subscribe((next) => {
    snapshot.value = next;
  });

  const send: typeof actor.send = (event) => {
    if (!disposed) actor.send(event);
  };

  onScopeDispose(() => {
    disposed = true;
    subscription.unsubscribe();
    actor.stop();
  });

  const value = computed<string | null>(() => {
    const controlled = options.modelValue();
    if (controlled !== undefined) {
      const snap = snapshot.value;
      return snap.matches({ controlledSync: "pending" })
        ? snap.context.pendingValue
        : normalize(controlled);
    }
    return localValue.value;
  });

  const disabled = computed(
    () => options.disabled() || (field?.disabled() ?? false) || formDisabled.value,
  );
  const readonly = computed(() => options.readonly());
  const required = computed(() => options.required());
  const resolvedName = computed(() => options.name() ?? field?.name());
  const isEditable = () => !disabled.value && !readonly.value;

  const normalizedMin = computed(() => normalizeBound(options.min(), storageFormat.value));
  const normalizedMax = computed(() => normalizeBound(options.max(), storageFormat.value));
  const unavailable = computed(() =>
    options.kind === "date" ? (options.unavailable?.() ?? null) : null,
  );

  const isEditing = computed(() => {
    const snap = snapshot.value;
    return snap.matches({ editing: "active" }) && snap.context.fieldsFor === keyOf(value.value);
  });

  const shownFields = computed<SegmentedFields>(() => {
    if (isEditing.value) return snapshot.value.context.fields;
    return fieldsOf(value.value, format.value);
  });

  const activeBuffer = computed<SegmentedBuffer | null>(() => {
    const snap = snapshot.value;
    if (
      snap.matches({ editing: { active: "buffering" } }) &&
      snap.context.fieldsFor === keyOf(value.value)
    ) {
      return snap.context.buffer;
    }
    return null;
  });

  const segments = computed<readonly DateInputSegmentData[]>(() =>
    segmentsOf(format.value, shownFields.value, activeBuffer.value),
  );

  const segmentByKey = (key: string): DateInputSegmentData | undefined =>
    segments.value.find((segment) => segment.key === key);

  const partial = computed(() =>
    isPartialFields(value.value, shownFields.value, format.value, activeBuffer.value),
  );
  const problem = computed(() =>
    problemOf(value.value, {
      min: normalizedMin.value,
      max: normalizedMax.value,
      unavailable: unavailable.value,
    }),
  );
  const invalid = computed(() => problem.value !== undefined);
  const fieldInvalid = computed(() => invalid.value || (field?.invalid() ?? false));
  const empty = computed(() => value.value === null && !partial.value);
  const rootDataState = computed<SegmentedDataState>(() =>
    value.value !== null ? "filled" : partial.value ? "partial" : "empty",
  );

  const registeredSegments = new Set<RegisteredSegment>();

  function orderedSegments(): RegisteredSegment[] {
    return [...registeredSegments].sort((a, b) => compareDomOrder(a.el, b.el));
  }

  function firstSegment(): HTMLInputElement | undefined {
    return orderedSegments()[0]?.el;
  }

  function syncAllSegmentInputs(): void {
    for (const entry of registeredSegments) {
      entry.syncDom();
    }
  }

  function currentValidity(): { readonly message: string; readonly flag: ValidityFlag | undefined } {
    if (readonly.value) return { message: "", flag: undefined };
    if (partial.value) {
      return {
        message: options.kind === "time" ? "Enter a valid time." : "Enter a valid date.",
        flag: "badInput",
      };
    }
    const issue = problem.value;
    if (issue === "unavailable") {
      return { message: UNAVAILABLE_MESSAGE, flag: "customError" };
    }
    if (issue === "rangeUnderflow" || issue === "rangeOverflow") {
      return {
        message: rangeMessage(
          options.kind,
          resolvedGranularity.value,
          normalizedMin.value,
          normalizedMax.value,
          issue,
        ),
        flag: issue,
      };
    }
    return { message: "", flag: undefined };
  }

  function validateCarrier(): void {
    const first = firstSegment();
    if (carrier !== undefined && carrier !== first) {
      setComponentValidity(carrier, "");
    }
    carrier = first;
    if (first !== undefined) {
      const { message, flag } = currentValidity();
      setComponentValidity(first, message, flag);
    }
    field?.checkValidity();
  }

  function syncHiddenDom(next: string | null = value.value): void {
    const hidden = options.hiddenInput.value;
    if (hidden === null) return;
    const serialized = next ?? "";
    if (hidden.value !== serialized) hidden.value = serialized;
  }

  function commitValueChange(
    next: string | null,
    reason: SegmentedValueChangeReason,
    event?: Event,
  ): boolean {
    const current = value.value;
    if (next === current) return true;

    const details = createValueChangeDetails(reason, event);
    options.onValueChange(next, details);
    if (details.canceled) return false;

    resetWatcher?.invalidate();
    localValue.value = next;
    const isControlled = options.modelValue() !== undefined;
    if (isControlled) {
      send({ type: "REQUEST_CONTROLLED", value: next });
      options.onUpdateModelValue(next);
    } else {
      options.onUpdateModelValue(next);
    }

    syncHiddenDom(next);
    if (reason !== "reset") {
      dispatchNativeChange(
        () => options.hiddenInput.value,
        () => !disposed && value.value === next,
      );
    }
    return true;
  }

  function edit(
    fields: SegmentedFields,
    buffer: SegmentedBuffer | null,
    reason: SegmentedValueChangeReason,
    event?: Event,
    advancedTo: EditableSegmentType | null = null,
  ): boolean {
    const current = value.value;
    if (buffer !== null) {
      send({ type: "EDIT_BUFFER", fields, fieldsFor: keyOf(current), buffer });
      return true;
    }
    const next = valueOf(fields, format.value);
    if (next !== current && !commitValueChange(next, reason, event)) {
      send({ type: "SYNC_EXTERNAL" });
      return false;
    }
    send({ type: "EDIT_COMMIT", fields, fieldsFor: keyOf(next), advancedTo });
    return true;
  }

  function finish(event?: Event): void {
    const snap = snapshot.value;
    if (snap.matches({ editing: { active: "buffering" } })) {
      if (snap.context.fieldsFor !== keyOf(value.value)) {
        send({ type: "SYNC_EXTERNAL" });
        return;
      }
      edit(clampDay(snap.context.fields), null, "input-change", event);
      return;
    }
    if (snap.matches({ editing: { active: "justAdvanced" } })) {
      send({ type: "CLEAR_ADVANCED" });
    }
  }

  function setValue(
    raw: string | null,
    { reason = "imperative", event }: SegmentedChangeOptions = {},
  ): boolean {
    const next = raw === null ? null : normalize(raw);
    if (raw !== null && next === null) return false;
    const accepted = next === value.value || commitValueChange(next, reason, event);
    if (accepted) {
      send({ type: "SET_VALUE" });
      syncAllSegmentInputs();
      validateCarrier();
    }
    return accepted;
  }

  function clear(opts?: SegmentedChangeOptions): boolean {
    return setValue(null, opts);
  }

  function focusSegment(type?: EditableSegmentType | string): void {
    const list = orderedSegments();
    const target = type !== undefined ? list.find((item) => item.getType() === type) : list[0];
    target?.el.focus();
  }

  function moveFocus(from: HTMLElement, offset: number): boolean {
    const list = orderedSegments();
    const index = list.findIndex((item) => item.el === from);
    const target = index === -1 ? undefined : list[index + offset];
    target?.el.focus({ preventScroll: true });
    return target !== undefined;
  }

  function startOf(type: EditableSegmentType, direction: 1 | -1, fields: SegmentedFields): number {
    const now = new Date();
    if (type === "year") return now.getFullYear();
    if (type === "month") return now.getMonth() + 1;
    const [min, max] = boundsOf(type, fields, format.value.hourCycle);
    if (type === "day") return Math.min(now.getDate(), max);
    return direction === 1 ? min : max;
  }

  function step(type: EditableSegmentType, key: string, event: KeyboardEvent): void {
    const fields = shownFields.value;
    const hourCycle = format.value.hourCycle;
    let next: SegmentedFields;
    if (key === "Home" || key === "End") {
      next = stepToEnd(fields, type, key === "Home" ? "min" : "max", hourCycle);
    } else {
      const direction: 1 | -1 = key === "ArrowUp" || key === "PageUp" ? 1 : -1;
      const size = key.startsWith("Page") ? pageStepOf(type) : 1;
      next = stepField(fields, type, direction * size, hourCycle, startOf(type, direction, fields));
    }
    edit(next, null, "step-key", event);
  }

  function insert(
    type: EditableSegmentType,
    el: HTMLInputElement,
    rawText: string,
    event: Event,
    moveDomFocus = true,
  ): void {
    const text = rawText.normalize("NFKC");
    let target = el;
    let current = type;

    const findNext = (): RegisteredSegment | undefined => {
      const list = orderedSegments();
      const index = list.findIndex((item) => item.el === target);
      return index === -1 ? undefined : list[index + 1];
    };

    for (const char of text) {
      const fields = shownFields.value;
      const buffer = activeBuffer.value;
      const snap = snapshot.value;
      const wasAdvanced =
        snap.matches({ editing: { active: "justAdvanced" } }) &&
        snap.context.advancedTo === current;

      if (/\d/.test(char) && current !== "dayPeriod") {
        const typed = typeDigit(fields, buffer, current, char, format.value.hourCycle);
        if (typed.done) {
          const following = findNext();
          const committed = edit(
            typed.fields,
            null,
            "input-change",
            event,
            following !== undefined ? following.getType() : null,
          );
          if (!committed) break;
          if (following !== undefined) {
            if (moveDomFocus) following.el.focus({ preventScroll: true });
            target = following.el;
            current = following.getType();
          } else {
            break;
          }
        } else {
          edit(typed.fields, typed.buffer, "input-change", event);
        }
      } else if (SEPARATORS.test(char)) {
        if (wasAdvanced) {
          send({ type: "CONSUME_SEPARATOR" });
          continue;
        }
        if (buffer?.type !== current && fields[current] === null) {
          continue;
        }
        finish(event);
        const following = findNext();
        if (following === undefined) break;
        if (moveDomFocus) following.el.focus({ preventScroll: true });
        target = following.el;
        current = following.getType();
      } else if (/\p{L}/u.test(char)) {
        const period = typePeriod(fields, char, activeLocale.value);
        if (period !== undefined && (current === "dayPeriod" || format.value.hourCycle === 12)) {
          const following = current === "dayPeriod" ? findNext() : undefined;
          const committed = edit(period, null, "input-change", event);
          if (!committed) break;
          if (current === "dayPeriod") {
            if (following === undefined) break;
            if (moveDomFocus) following.el.focus({ preventScroll: true });
            target = following.el;
            current = following.getType();
          }
        }
      }
    }
  }

  function remove(
    type: EditableSegmentType,
    el: HTMLInputElement,
    backward: boolean,
    event: Event,
  ): void {
    const fields = shownFields.value;
    const buffer = activeBuffer.value;
    if (backward && buffer?.type === type && buffer.text.length > 1) {
      const trimmed = buffer.text.slice(0, -1);
      const typed = typeDigit(
        { ...fields, [type]: null },
        null,
        type,
        trimmed,
        format.value.hourCycle,
      );
      edit(typed.fields, { type, text: trimmed }, "input-change", event);
      return;
    }
    if (fields[type] !== null || buffer?.type === type) {
      edit({ ...fields, [type]: null }, null, "input-change", event);
      return;
    }
    if (backward) {
      moveFocus(el, -1);
    }
  }

  function handlePaste(event: ClipboardEvent): void {
    const text = event.clipboardData?.getData("text/plain")?.trim();
    event.preventDefault();
    if (!text || !isEditable()) return;

    let next = normalize(text);
    if (next === null && options.kind === "date") {
      const parsed = parseDate(text, activeLocale.value);
      if (parsed !== undefined) next = normalize(parsed);
    }
    if (next !== null) {
      setValue(next, { reason: "paste", event });
    }
  }

  function handleKeydown(event: KeyboardEvent, type: EditableSegmentType, el: HTMLInputElement): void {
    if (isInputMethodKeydown(event) || event.altKey || event.ctrlKey || event.metaKey) return;
    const { key } = event;
    if (key === "ArrowLeft" || key === "ArrowRight") {
      event.preventDefault();
      moveFocus(el, (key === "ArrowRight") !== isRightToLeft(el) ? 1 : -1);
    } else if (STEP_KEYS.has(key)) {
      event.preventDefault();
      if (isEditable()) step(type, key, event);
    } else if (key === "Backspace" || key === "Delete") {
      event.preventDefault();
      if (isEditable()) remove(type, el, key === "Backspace", event);
    } else if (key === "Enter") {
      finish(event);
    }
  }

  function handleBeforeInput(
    event: InputEvent,
    type: EditableSegmentType,
    el: HTMLInputElement,
  ): void {
    if (event.defaultPrevented) return;
    if (event.isComposing && !event.cancelable) return;
    if (event.inputType === "insertLineBreak") {
      finish(event);
      return;
    }
    event.preventDefault();
    if (!isEditable()) return;
    const inputType = event.inputType;
    if (
      inputType.startsWith("insert") &&
      inputType !== "insertFromPaste" &&
      inputType !== "insertFromDrop" &&
      event.data
    ) {
      insert(type, el, event.data, event);
    } else if (inputType.startsWith("delete")) {
      remove(type, el, inputType.includes("Backward"), event);
    }
  }

  function adopt(
    type: EditableSegmentType,
    el: HTMLInputElement,
    typed: string,
    event?: Event,
    moveDomFocus = true,
  ): void {
    const shown = segmentByKey(type)?.text ?? "";
    if (typed === shown || !isEditable()) return;
    const text = typed.normalize("NFKC");
    const digits = text.replace(/\D/g, "");
    if (type === "dayPeriod" || digits === "") {
      const letter = text.replace(/[^\p{L}]/gu, "").slice(-1);
      if (letter) {
        insert(type, el, letter, event ?? new Event("input"), moveDomFocus);
        return;
      }
      edit({ ...shownFields.value, [type]: null }, null, "input-change", event);
      return;
    }
    const added =
      shown && text.startsWith(shown)
        ? digits.slice(shown.replace(/\D/g, "").length)
        : digits;
    insert(type, el, added || digits.slice(-1), event ?? new Event("input"), moveDomFocus);
  }

  function nearestSegment(event: MouseEvent): HTMLInputElement | undefined {
    const list = orderedSegments();
    if (!isEditable()) return undefined;
    if (event.target instanceof Node && list.some(({ el }) => el.contains(event.target as Node))) {
      return undefined;
    }
    const distance = (el: HTMLElement) => {
      const { left, right } = el.getBoundingClientRect();
      return Math.max(left - event.clientX, event.clientX - right, 0);
    };
    let best: HTMLInputElement | undefined;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const { el } of list) {
      const d = distance(el);
      if (d < bestDistance) {
        best = el;
        bestDistance = d;
      }
    }
    return best;
  }

  function handleFocusOut(event: FocusEvent): void {
    const snap = snapshot.value;
    if (snap.matches({ editing: { active: "buffering" } })) {
      finish(event);
      return;
    }
    if (snap.matches({ editing: { active: "justAdvanced" } })) {
      const target = snap.context.advancedTo;
      const related = event.relatedTarget;
      const movedToAdvanced =
        target !== null &&
        related instanceof HTMLInputElement &&
        orderedSegments().some((entry) => entry.el === related && entry.getType() === target);
      if (!movedToAdvanced) {
        send({ type: "CLEAR_ADVANCED" });
      }
    }
  }

  function handleReset(): void {
    const controlled = options.modelValue() !== undefined;
    const hasDefault = options.defaultValue() !== undefined;
    if (!controlled || hasDefault) {
      setValue(initialDefault.value, { reason: "reset" });
    }
    syncAllSegmentInputs();
    syncHiddenDom();
    validateCarrier();
  }

  watch(
    () => options.modelValue(),
    (next) => {
      if (next === undefined) return;
      const normalized = normalize(next);
      const snap = snapshot.value;
      if (
        snap.matches({ controlledSync: "pending" }) &&
        snap.context.pendingValue === normalized
      ) {
        localValue.value = normalized;
        send({ type: "SETTLE_CONTROLLED" });
        return;
      }
      if (snap.matches({ controlledSync: "pending" })) {
        send({ type: "SETTLE_CONTROLLED" });
      }
      if (normalized !== localValue.value) {
        localValue.value = normalized;
        send({ type: "SYNC_EXTERNAL" });
      }
    },
    { flush: "sync" },
  );

  watch(
    resolvedGranularity,
    () => {
      if (options.modelValue() === undefined) {
        localValue.value = normalize(localValue.value);
      }
      send({ type: "SYNC_EXTERNAL" });
    },
    { flush: "sync" },
  );

  watch(
    resolvedHourCycle,
    (nextCycle, prevCycle) => {
      if (!typesOf(format.value).includes("hour")) return;
      if (!isEditing.value) {
        send({ type: "SYNC_EXTERNAL" });
        return;
      }
      const fields = shownFields.value;
      let hour = fields.hour;
      let dayPeriod = fields.dayPeriod;
      if (hour !== null && prevCycle === 12 && nextCycle === 24) {
        hour = (hour % 12) + (dayPeriod === 1 ? 12 : 0);
        dayPeriod = null;
      } else if (hour !== null && prevCycle === 24 && nextCycle === 12) {
        dayPeriod = hour >= 12 ? 1 : 0;
        hour = hour % 12 || 12;
      }
      send({
        type: "EDIT_COMMIT",
        fields: { ...fields, hour, dayPeriod },
        fieldsFor: keyOf(value.value),
        advancedTo: null,
      });
    },
    { flush: "sync" },
  );

  watch(
    [segments, readonly, partial, problem],
    () => {
      if (!mounted) return;
      syncAllSegmentInputs();
      syncHiddenDom();
      validateCarrier();
    },
    { flush: "sync" },
  );

  watch(
    () => options.controller(),
    (controller, _prev, onCleanup) => {
      if (controller === undefined) return;
      onCleanup(
        attachSegmentedInputController(controller, {
          getValue: () => value.value,
          setValue,
          clear,
          focus: focusSegment,
        }),
      );
    },
    { immediate: true },
  );

  function registerSegment(
    el: HTMLInputElement,
    getType: () => EditableSegmentType,
  ): () => void {
    const initialDomValue = el.value;
    const hasPreHydrationEdit = el.hasAttribute("value") && el.value !== el.defaultValue;
    let frame = 0;

    const selectSoon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (el.matches(":focus")) el.select();
      });
    };

    const syncDom = () => {
      const text = segmentByKey(getType())?.text ?? "";
      if (el.value !== text) el.value = text;
      if (el.matches(":focus")) selectSoon();
    };

    const entry: RegisteredSegment = {
      el,
      getType,
      initialDomValue,
      hasPreHydrationEdit,
      syncDom,
      selectSoon,
    };
    registeredSegments.add(entry);

    const onBeforeInput = (event: InputEvent) => {
      handleBeforeInput(event, getType(), el);
    };
    const onInput = (event: Event) => {
      if (event instanceof InputEvent && event.isComposing) return;
      adopt(getType(), el, el.value, event);
      syncDom();
    };

    el.addEventListener("beforeinput", onBeforeInput);
    el.addEventListener("input", onInput);
    el.addEventListener("compositionend", onInput);
    el.addEventListener("focus", selectSoon);
    const unbindSubmit = bindSegmentSubmit(el);

    if (mounted) {
      if (hasPreHydrationEdit) {
        adopt(getType(), el, initialDomValue, undefined, false);
      }
      syncDom();
      validateCarrier();
    }

    return () => {
      registeredSegments.delete(entry);
      unbindSubmit();
      cancelAnimationFrame(frame);
      el.removeEventListener("beforeinput", onBeforeInput);
      el.removeEventListener("input", onInput);
      el.removeEventListener("compositionend", onInput);
      el.removeEventListener("focus", selectSoon);
      if (carrier === el) {
        setComponentValidity(el, "");
        carrier = undefined;
      }
      if (!disposed) validateCarrier();
    };
  }

  let cleanupMount: (() => void) | undefined;

  onMounted(() => {
    mounted = true;
    const rootEl = options.root.value;
    const hiddenEl = options.hiddenInput.value;

    const preHydrationSnapshots = orderedSegments()
      .filter((entry) => entry.hasPreHydrationEdit)
      .map((entry) => ({
        entry,
        type: entry.getType(),
        initial: entry.initialDomValue,
      }));
    for (const item of preHydrationSnapshots) {
      adopt(item.type, item.entry.el, item.initial, undefined, false);
    }

    if (rootEl !== null) {
      pageLocale.value = resolvePageLocale(rootEl) ?? null;
      field?.register(rootEl);
    }

    syncAllSegmentInputs();
    syncHiddenDom();
    validateCarrier();

    const targetEl = hiddenEl ?? rootEl;
    if (targetEl === null) return;

    const cleanups: (() => void)[] = [];

    resetWatcher = watchFormReset(
      targetEl,
      () =>
        hiddenEl?.form ??
        firstSegment()?.form ??
        ownerForm(targetEl, options.form()),
      handleReset,
      () => {
        syncAllSegmentInputs();
        syncHiddenDom();
        validateCarrier();
      },
    );
    cleanups.push(() => {
      resetWatcher?.stop();
      resetWatcher = undefined;
    });

    cleanups.push(
      watchFieldsetDisabled(targetEl, (next) => {
        formDisabled.value = next;
      }),
    );

    if (rootEl !== null && typeof MutationObserver !== "undefined") {
      const langObserver = new MutationObserver(() => {
        pageLocale.value = resolvePageLocale(rootEl) ?? null;
      });
      for (let node: Element | null = rootEl; node !== null; node = node.parentElement) {
        langObserver.observe(node, { attributeFilter: ["lang"] });
      }
      cleanups.push(() => langObserver.disconnect());
    }

    cleanupMount = () => {
      for (const cleanup of cleanups) cleanup();
    };
  });

  onBeforeUnmount(() => {
    mounted = false;
    cleanupMount?.();
    cleanupMount = undefined;
    if (carrier !== undefined) {
      setComponentValidity(carrier, "");
      carrier = undefined;
    }
    field?.register(null);
    field?.checkValidity();
  });

  const sharedDataAttrs = computed(() => ({
    "data-disabled": disabled.value ? "" : undefined,
    "data-readonly": readonly.value ? "" : undefined,
    "data-required": required.value ? "" : undefined,
    "data-invalid": fieldInvalid.value ? "" : undefined,
  }));

  const state = computed<SegmentedInputState>(() => ({
    value: value.value,
    segments: segments.value,
    disabled: disabled.value,
    readonly: readonly.value,
    required: required.value,
    invalid: invalid.value,
    empty: empty.value,
  }));

  const rootBindings = computed<Record<string, unknown>>(() => {
    const fieldGroupAttrs = pickFieldGroupAttrs(
      field?.attrs({
        id: asNonEmptyString(options.attrs.id),
        ariaLabel: asNonEmptyString(options.attrs["aria-label"]),
        ariaLabelledBy: asNonEmptyString(options.attrs["aria-labelledby"]),
        ariaDescribedBy: asNonEmptyString(options.attrs["aria-describedby"]),
      }),
    );

    return mergeProps(
      {
        role: "group",
        "data-state": rootDataState.value,
        "data-empty": empty.value ? "" : undefined,
        ...sharedDataAttrs.value,
        ...fieldGroupAttrs,
        onMousedown: (event: MouseEvent) => {
          if (nearestSegment(event) !== undefined) {
            event.preventDefault();
          }
        },
        onClick: (event: MouseEvent) => {
          nearestSegment(event)?.focus({ preventScroll: true });
        },
      },
      options.attrs,
    );
  });

  const hiddenInputBindings = computed<Record<string, unknown>>(() => ({
    type: "hidden",
    name: resolvedName.value,
    value: value.value ?? "",
    form: options.form(),
    disabled: disabled.value ? "" : undefined,
  }));

  function currentSegmentData(fallback: DateInputSegmentData): DateInputSegmentData {
    return segmentByKey(fallback.key) ?? fallback;
  }

  function segmentData(fallback: DateInputSegmentData): SegmentedSegmentState {
    const seg = currentSegmentData(fallback);
    return {
      ...seg,
      disabled: disabled.value,
      readonly: readonly.value,
      required: required.value,
      invalid: invalid.value,
    };
  }

  function segmentBindings(
    fallback: DateInputSegmentData,
    callSiteAttrs: Record<string, unknown>,
  ): Record<string, unknown> {
    const seg = currentSegmentData(fallback);
    if (!seg.editable) {
      return mergeProps(
        {
          "aria-hidden": "true",
          "data-type": "literal",
          ...sharedDataAttrs.value,
        },
        callSiteAttrs,
      );
    }

    const type = seg.type as EditableSegmentType;
    return mergeProps(
      {
        type: "text",
        role: "spinbutton",
        ...(typeof document === "undefined" ? { value: seg.text } : {}),
        inputmode: type === "dayPeriod" ? "text" : "numeric",
        "aria-label": seg.label,
        "aria-valuenow": seg.value === null ? undefined : String(seg.value),
        "aria-valuemin": String(seg.min),
        "aria-valuemax": String(seg.max),
        "aria-valuetext": seg.empty ? "Empty" : seg.text,
        "aria-invalid": fieldInvalid.value ? "true" : undefined,
        "aria-readonly": readonly.value ? "true" : undefined,
        placeholder: type === "year" ? "––––" : "––",
        size: String(type === "year" ? 4 : 2),
        autocomplete: "off",
        autocorrect: "off",
        autocapitalize: "off",
        spellcheck: "false",
        required: required.value ? "" : undefined,
        form: options.form(),
        disabled: disabled.value ? "" : undefined,
        readonly: readonly.value ? "" : undefined,
        "data-state": seg.empty ? "empty" : "filled",
        "data-type": type,
        "data-empty": seg.empty ? "" : undefined,
        ...sharedDataAttrs.value,
        onKeydown: (event: KeyboardEvent) => {
          if (event.currentTarget instanceof HTMLInputElement) {
            handleKeydown(event, type, event.currentTarget);
          }
        },
        onPaste: handlePaste,
        onFocusout: handleFocusOut,
      },
      callSiteAttrs,
    );
  }

  const family: SegmentedInputFamily = {
    segmentData,
    segmentBindings,
    registerSegment,
  };

  return {
    family,
    state,
    rootBindings,
    hiddenInputBindings,
    getValue: () => value.value,
    setValue,
    clear,
    focus: focusSegment,
  };
}
