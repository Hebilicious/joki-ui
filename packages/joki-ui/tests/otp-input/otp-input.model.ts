import { setup, types } from "xstate";

export interface OtpModelSelection {
  readonly start: number;
  readonly end: number;
}

export interface OtpInputMbtContext {
  readonly value: string;
  readonly defaultValue: string;
  readonly length: number;
  readonly focused: boolean;
  readonly selection: OtpModelSelection;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly rtl: boolean;
  readonly mask: boolean | string;
  readonly cancelChar: string | null;
  readonly completeCount: number;
}

const DEFAULT_LENGTH = 4;
const DEFAULT_VALUE = "12";
const ARABIC_INDIC_ZERO = 0x0660;
const FULLWIDTH_ZERO = 0xff10;

function expectedEndSelection(valueLength: number, maxLength: number): OtpModelSelection {
  return valueLength >= maxLength
    ? { start: maxLength - 1, end: maxLength }
    : { start: valueLength, end: valueLength };
}

function slotAtCaret(caret: number, valueLength: number, maxLength: number): OtpModelSelection {
  if (caret < valueLength) return { start: caret, end: caret + 1 };
  return expectedEndSelection(valueLength, maxLength);
}

function normalizeModelDigits(raw: string): string | null {
  let out = "";
  for (const ch of raw) {
    if (ch === " " || ch === "-") continue;
    const code = ch.charCodeAt(0);
    if (code >= 0x30 && code <= 0x39) {
      out += ch;
    } else if (code >= FULLWIDTH_ZERO && code <= FULLWIDTH_ZERO + 9) {
      out += String(code - FULLWIDTH_ZERO);
    } else if (code >= ARABIC_INDIC_ZERO && code <= ARABIC_INDIC_ZERO + 9) {
      out += String(code - ARABIC_INDIC_ZERO);
    } else {
      return null;
    }
  }
  return out.length > 0 ? out : null;
}

function stripToAsciiDigits(raw: string, maxLength: number): string {
  let out = "";
  for (const ch of raw) {
    if (ch >= "0" && ch <= "9") out += ch;
    if (out.length === maxLength) break;
  }
  return out;
}

function applyTypeChar(context: OtpInputMbtContext, char: string): OtpInputMbtContext {
  if (context.disabled || context.readonly || !context.focused) return context;
  const normalized = normalizeModelDigits(char);
  if (normalized === null || normalized.length !== 1) return context;

  const { start, end } = context.selection;
  if (start === end && context.value.length >= context.length) return context;

  const nextValue = (
    context.value.slice(0, start) +
    normalized +
    context.value.slice(end)
  ).slice(0, context.length);

  if (context.cancelChar !== null && nextValue.includes(context.cancelChar)) {
    return { ...context, selection: slotAtCaret(start, context.value.length, context.length) };
  }

  const nextCaret = Math.min(context.length, start + 1);
  const completed = nextValue.length === context.length && nextValue !== context.value;
  return {
    ...context,
    value: nextValue,
    selection: slotAtCaret(nextCaret, nextValue.length, context.length),
    completeCount: completed ? context.completeCount + 1 : context.completeCount,
  };
}

function applyRemove(context: OtpInputMbtContext, forward: boolean): OtpInputMbtContext {
  if (context.disabled || context.readonly || !context.focused) return context;
  const { start, end } = context.selection;
  if (!forward && start === 0 && end === 0) return context;
  if (forward && start === end && start >= context.value.length) return context;

  const removeStart = start === end && !forward ? start - 1 : start;
  const removeEnd = start === end ? (forward ? start + 1 : start) : end;
  const nextValue = context.value.slice(0, removeStart) + context.value.slice(removeEnd);
  const caret = { start: removeStart, end: removeStart };

  if (context.cancelChar !== null && nextValue.includes(context.cancelChar)) {
    return { ...context, selection: caret };
  }
  return { ...context, value: nextValue, selection: caret };
}

function applyKeyMove(
  context: OtpInputMbtContext,
  key: "ArrowLeft" | "ArrowRight" | "Home" | "End",
): OtpInputMbtContext {
  if (context.disabled || !context.focused) return context;
  const { start, end } = context.selection;
  const len = context.value.length;
  const endSel = expectedEndSelection(len, context.length);
  const forward = context.rtl ? "ArrowLeft" : "ArrowRight";
  const backward = context.rtl ? "ArrowRight" : "ArrowLeft";

  let next: OtpModelSelection;
  if (key === "Home") {
    next = len > 0 ? { start: 0, end: 1 } : endSel;
  } else if (key === "End") {
    next = endSel;
  } else if (key === backward) {
    const step = start === end || end - start === 1 ? 1 : 0;
    const index = Math.max(0, start - step);
    next = len > 0 ? { start: index, end: index + 1 } : endSel;
  } else if (key === forward) {
    const index = start === end ? start : start + 1;
    next = index < len ? { start: index, end: index + 1 } : endSel;
  } else {
    next = context.selection;
  }
  return { ...context, selection: next };
}

function applyPaste(context: OtpInputMbtContext, rawText: string): OtpInputMbtContext {
  if (context.disabled || context.readonly || !context.focused) return context;
  const digits = normalizeModelDigits(rawText);
  if (digits === null) return context;
  const nextValue =
    digits.length >= context.length
      ? digits.slice(0, context.length)
      : (
          context.value.slice(0, context.selection.start) +
          digits +
          context.value.slice(context.selection.end)
        ).slice(0, context.length);
  if (nextValue === context.value) return context;
  if (context.cancelChar !== null && nextValue.includes(context.cancelChar)) {
    const caret = Math.min(nextValue.length, context.value.length);
    return { ...context, selection: slotAtCaret(caret, context.value.length, context.length) };
  }
  const completed = nextValue.length === context.length;
  return {
    ...context,
    value: nextValue,
    selection: expectedEndSelection(nextValue.length, context.length),
    completeCount: completed ? context.completeCount + 1 : context.completeCount,
  };
}

function applyControllerWrite(context: OtpInputMbtContext, rawValue: string): OtpInputMbtContext {
  const code = stripToAsciiDigits(rawValue, context.length);
  if (code === context.value) return context;
  if (context.cancelChar !== null && code.includes(context.cancelChar)) return context;
  const completed = code.length === context.length;
  return {
    ...context,
    value: code,
    selection: context.focused
      ? expectedEndSelection(code.length, context.length)
      : context.selection,
    completeCount: completed ? context.completeCount + 1 : context.completeCount,
  };
}

export function createOtpInputMbtModel(initialValue = "") {
  return setup({
    schemas: {
      context: types<OtpInputMbtContext>(),
      events: {
        FOCUS: types<{}>(),
        BLUR: types<{}>(),
        TYPE_CHAR: types<{ readonly char: string }>(),
        BACKSPACE: types<{}>(),
        DELETE: types<{}>(),
        PRESS_KEY: types<{ readonly key: "ArrowLeft" | "ArrowRight" | "Home" | "End" }>(),
        CLICK_SLOT: types<{ readonly index: number }>(),
        PASTE: types<{ readonly text: string }>(),
        CONTROLLER_SET: types<{ readonly value: string }>(),
        CONTROLLER_CLEAR: types<{}>(),
        FORM_RESET: types<{}>(),
        SET_DISABLED: types<{ readonly value: boolean }>(),
        SET_READONLY: types<{ readonly value: boolean }>(),
        SET_RTL: types<{ readonly value: boolean }>(),
        SET_MASK: types<{ readonly value: boolean | string }>(),
        SET_CANCEL_CHAR: types<{ readonly char: string | null }>(),
      },
    },
  }).createMachine({
    id: "jokiOtpInputWidget" as const,
    initial: "ready",
    context: {
      value: initialValue,
      defaultValue: DEFAULT_VALUE,
      length: DEFAULT_LENGTH,
      focused: false,
      selection: { start: 0, end: 0 },
      disabled: false,
      readonly: false,
      rtl: false,
      mask: false,
      cancelChar: null,
      completeCount: 0,
    },
    states: {
      ready: {
        on: {
          FOCUS: ({ context }) => ({
            context:
              context.disabled || context.focused
                ? context
                : {
                    ...context,
                    focused: true,
                    selection: expectedEndSelection(context.value.length, context.length),
                  },
          }),
          BLUR: ({ context }) => ({
            context: { ...context, focused: false },
          }),
          TYPE_CHAR: ({ context, event }) => ({
            context: applyTypeChar(context, event.char),
          }),
          BACKSPACE: ({ context }) => ({
            context: applyRemove(context, false),
          }),
          DELETE: ({ context }) => ({
            context: applyRemove(context, true),
          }),
          PRESS_KEY: ({ context, event }) => ({
            context: applyKeyMove(context, event.key),
          }),
          CLICK_SLOT: ({ context, event }) => {
            if (context.disabled) return { context };
            const selection =
              event.index >= context.value.length
                ? expectedEndSelection(context.value.length, context.length)
                : { start: event.index, end: event.index + 1 };
            return { context: { ...context, focused: true, selection } };
          },
          PASTE: ({ context, event }) => ({
            context: applyPaste(context, event.text),
          }),
          CONTROLLER_SET: ({ context, event }) => ({
            context: applyControllerWrite(context, event.value),
          }),
          CONTROLLER_CLEAR: ({ context }) => ({
            context: applyControllerWrite(context, ""),
          }),
          FORM_RESET: ({ context }) => {
            const target = context.defaultValue;
            const canceled = context.cancelChar !== null && target.includes(context.cancelChar);
            const value = canceled ? context.value : target;
            return {
              context: {
                ...context,
                value,
                selection: context.focused
                  ? expectedEndSelection(value.length, context.length)
                  : context.selection,
              },
            };
          },
          SET_DISABLED: ({ context, event }) => ({
            context: {
              ...context,
              disabled: event.value,
              focused: event.value ? false : context.focused,
            },
          }),
          SET_READONLY: ({ context, event }) => ({
            context: { ...context, readonly: event.value },
          }),
          SET_RTL: ({ context, event }) => ({
            context: { ...context, rtl: event.value },
          }),
          SET_MASK: ({ context, event }) => ({
            context: { ...context, mask: event.value },
          }),
          SET_CANCEL_CHAR: ({ context, event }) => ({
            context: { ...context, cancelChar: event.char },
          }),
        },
      },
    },
  });
}

export const controlledOtpInputMbtModel = createOtpInputMbtModel("");
export const uncontrolledOtpInputMbtModel = createOtpInputMbtModel(DEFAULT_VALUE);
