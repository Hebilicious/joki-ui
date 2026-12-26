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
  readonly afterDelete: boolean;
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

function expectedSnapSelection(
  caret: number,
  previous: OtpModelSelection,
  valueLength: number,
  maxLength: number,
): OtpModelSelection {
  if (valueLength === 0) return { start: 0, end: 0 };
  if (caret === valueLength && valueLength < maxLength) return { start: caret, end: caret };
  if (caret >= maxLength) return { start: maxLength - 1, end: maxLength };
  if (caret === 0) return { start: 0, end: 1 };
  const backward = caret < previous.end;
  const wasInserting = previous.start === previous.end && previous.start < maxLength;
  const index = backward && !wasInserting ? caret - 1 : caret;
  return { start: index, end: index + 1 };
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
  if (normalized === null || normalized.length !== 1) return { ...context, afterDelete: false };

  const { start, end } = context.selection;
  if (start === end && context.value.length >= context.length) {
    return { ...context, afterDelete: false };
  }
  const nextValue = (
    context.value.slice(0, start) +
    normalized +
    context.value.slice(end)
  ).slice(0, context.length);

  if (context.cancelChar !== null && nextValue.includes(context.cancelChar)) {
    const snapped = expectedSnapSelection(
      start,
      context.selection,
      context.value.length,
      context.length,
    );
    return { ...context, afterDelete: false, selection: snapped };
  }

  const nextCaret = Math.min(context.length, start + 1);
  const nextSelection = expectedSnapSelection(
    nextCaret,
    context.selection,
    nextValue.length,
    context.length,
  );
  const completed = nextValue.length === context.length && nextValue !== context.value;
  return {
    ...context,
    value: nextValue,
    afterDelete: false,
    selection: nextSelection,
    completeCount: completed ? context.completeCount + 1 : context.completeCount,
  };
}

function applyBackspace(context: OtpInputMbtContext): OtpInputMbtContext {
  if (context.disabled || context.readonly || !context.focused) return context;
  const { start, end } = context.selection;
  if (start === 0 && end === 0) return context;

  const removeStart = start === end ? start - 1 : start;
  const removeEnd = start === end ? start : end;
  const nextValue = context.value.slice(0, removeStart) + context.value.slice(removeEnd);

  if (context.cancelChar !== null && nextValue.includes(context.cancelChar)) {
    return { ...context, afterDelete: true, selection: { start: removeStart, end: removeStart } };
  }
  return {
    ...context,
    value: nextValue,
    afterDelete: true,
    selection: { start: removeStart, end: removeStart },
  };
}

function applyDelete(context: OtpInputMbtContext): OtpInputMbtContext {
  if (context.disabled || context.readonly || !context.focused) return context;
  const { start, end } = context.selection;
  if (start === end && start >= context.value.length) return context;

  const removeStart = start;
  const removeEnd = start === end ? start + 1 : end;
  const nextValue = context.value.slice(0, removeStart) + context.value.slice(removeEnd);

  if (context.cancelChar !== null && nextValue.includes(context.cancelChar)) {
    return { ...context, afterDelete: true, selection: { start: removeStart, end: removeStart } };
  }
  return {
    ...context,
    value: nextValue,
    afterDelete: true,
    selection: { start: removeStart, end: removeStart },
  };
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
  return { ...context, afterDelete: false, selection: next };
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
    const restored = expectedSnapSelection(
      0,
      context.selection,
      context.value.length,
      context.length,
    );
    return { ...context, afterDelete: false, selection: restored };
  }
  const completed = nextValue.length === context.length;
  return {
    ...context,
    value: nextValue,
    afterDelete: false,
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
      afterDelete: false,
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
            context: { ...context, focused: false, afterDelete: false },
          }),
          TYPE_CHAR: ({ context, event }) => ({
            context: applyTypeChar(context, event.char),
          }),
          BACKSPACE: ({ context }) => ({
            context: applyBackspace(context),
          }),
          DELETE: ({ context }) => ({
            context: applyDelete(context),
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
            return {
              context: {
                ...context,
                focused: true,
                afterDelete: false,
                selection,
              },
            };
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
            if (target === context.value) {
              return {
                context: context.focused
                  ? {
                      ...context,
                      selection: expectedEndSelection(target.length, context.length),
                    }
                  : context,
              };
            }
            if (context.cancelChar !== null && target.includes(context.cancelChar)) {
              return {
                context: context.focused
                  ? {
                      ...context,
                      selection: expectedEndSelection(context.value.length, context.length),
                    }
                  : context,
              };
            }
            return {
              context: {
                ...context,
                value: target,
                selection: context.focused
                  ? expectedEndSelection(target.length, context.length)
                  : context.selection,
              },
            };
          },
          SET_DISABLED: ({ context, event }) => ({
            context: {
              ...context,
              disabled: event.value,
              focused: event.value ? false : context.focused,
              afterDelete: event.value ? false : context.afterDelete,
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
