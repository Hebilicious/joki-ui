import { setup, types } from "xstate";
import {
  cleanCode,
  focusSelection,
  insertCode,
  keySelection,
  pastedCode,
  pressSelection,
  slotSelection,
  type OtpSelection,
} from "../../src/otp-input/otp-input-model.js";

export interface OtpInputMbtContext {
  readonly value: string;
  readonly defaultValue: string;
  readonly length: number;
  readonly focused: boolean;
  readonly selection: OtpSelection;
  readonly afterDelete: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly rtl: boolean;
  readonly cancelChar: string | null;
  readonly completeCount: number;
  readonly lastCompleted: string | null;
}

const DEFAULT_LENGTH = 4;
const DEFAULT_VALUE = "12";

function applyReplaceChar(
  context: OtpInputMbtContext,
  char: string,
): OtpInputMbtContext {
  if (context.disabled || context.readonly || !context.focused) return context;
  if (!/^[0-9]$/.test(char)) return { ...context, afterDelete: false };

  const { start, end } = context.selection;
  if (start === end && context.value.length >= context.length) {
    return { ...context, afterDelete: false };
  }
  const nextValue = (
    context.value.slice(0, start) +
    char +
    context.value.slice(end)
  ).slice(0, context.length);

  if (context.cancelChar !== null && nextValue.includes(context.cancelChar)) {
    const caret = start;
    const restoredSelection =
      slotSelection({ start: caret, end: caret }, context.selection, context.value.length, context.length) ??
      { start: caret, end: caret };
    return {
      ...context,
      afterDelete: false,
      selection: { start: restoredSelection.start, end: restoredSelection.end },
    };
  }

  const nextCaret = Math.min(context.length, start + 1);
  const raw: OtpSelection = { start: nextCaret, end: nextCaret };
  const snapped = slotSelection(raw, context.selection, nextValue.length, context.length);
  const nextSelection = snapped !== null ? { start: snapped.start, end: snapped.end } : raw;
  const completed = nextValue.length === context.length && nextValue !== context.value;

  return {
    ...context,
    value: nextValue,
    afterDelete: false,
    selection: nextSelection,
    completeCount: completed ? context.completeCount + 1 : context.completeCount,
    lastCompleted: completed ? nextValue : context.lastCompleted,
  };
}

function applyBackspace(context: OtpInputMbtContext): OtpInputMbtContext {
  if (context.disabled || context.readonly || !context.focused) return context;
  const { start, end } = context.selection;
  if (start === 0 && end === 0) return { ...context, afterDelete: true };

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

function applyPaste(context: OtpInputMbtContext, rawText: string): OtpInputMbtContext {
  if (context.disabled || context.readonly || !context.focused) return context;
  const code = pastedCode(rawText, "digits");
  if (code === null) return context;
  const nextValue = insertCode(context.value, context.selection, code, context.length);
  if (nextValue === context.value) return context;
  if (context.cancelChar !== null && nextValue.includes(context.cancelChar)) {
    return { ...context, afterDelete: false };
  }
  const endSelection = focusSelection(nextValue.length, context.length);
  const completed = nextValue.length === context.length && nextValue !== context.value;
  return {
    ...context,
    value: nextValue,
    afterDelete: false,
    selection: endSelection,
    completeCount: completed ? context.completeCount + 1 : context.completeCount,
    lastCompleted: completed ? nextValue : context.lastCompleted,
  };
}

function applyControllerWrite(context: OtpInputMbtContext, rawValue: string): OtpInputMbtContext {
  const code = cleanCode(rawValue, "digits", context.length);
  if (code === context.value) return context;
  if (context.cancelChar !== null && code.includes(context.cancelChar)) return context;
  const completed = code.length === context.length;
  return {
    ...context,
    value: code,
    selection: context.focused ? focusSelection(code.length, context.length) : context.selection,
    completeCount: completed ? context.completeCount + 1 : context.completeCount,
    lastCompleted: completed ? code : context.lastCompleted,
  };
}

export const otpInputMbtModel = setup({
  schemas: {
    context: types<OtpInputMbtContext>(),
    events: {
      FOCUS: types<{}>(),
      BLUR: types<{}>(),
      TYPE_CHAR: types<{ readonly char: string }>(),
      BACKSPACE: types<{}>(),
      PRESS_KEY: types<{ readonly key: "ArrowLeft" | "ArrowRight" | "Home" | "End" }>(),
      CLICK_SLOT: types<{ readonly index: number }>(),
      PASTE: types<{ readonly text: string }>(),
      CONTROLLER_SET: types<{ readonly value: string }>(),
      CONTROLLER_CLEAR: types<{}>(),
      FORM_RESET: types<{}>(),
      SET_DISABLED: types<{ readonly value: boolean }>(),
      SET_READONLY: types<{ readonly value: boolean }>(),
      SET_RTL: types<{ readonly value: boolean }>(),
    },
  },
}).createMachine({
  id: "jokiOtpInputWidget" as const,
  initial: "ready",
  context: {
    value: "",
    defaultValue: DEFAULT_VALUE,
    length: DEFAULT_LENGTH,
    focused: false,
    selection: { start: 0, end: 0 },
    afterDelete: false,
    disabled: false,
    readonly: false,
    rtl: false,
    cancelChar: null,
    completeCount: 0,
    lastCompleted: null,
  },
  states: {
    ready: {
      on: {
        FOCUS: ({ context }) => ({
          context: context.disabled
            ? context
            : {
                ...context,
                focused: true,
                selection: focusSelection(context.value.length, context.length),
              },
        }),
        BLUR: ({ context }) => ({
          context: { ...context, focused: false, afterDelete: false },
        }),
        TYPE_CHAR: ({ context, event }) => ({
          context: applyReplaceChar(context, event.char),
        }),
        BACKSPACE: ({ context }) => ({
          context: applyBackspace(context),
        }),
        PRESS_KEY: ({ context, event }) => {
          if (context.disabled || !context.focused) return { context };
          const next = keySelection(
            event.key,
            context.selection,
            context.value.length,
            context.length,
            context.rtl,
          );
          return {
            context: next === null ? context : { ...context, afterDelete: false, selection: next },
          };
        },
        CLICK_SLOT: ({ context, event }) => {
          if (context.disabled) return { context };
          return {
            context: {
              ...context,
              focused: true,
              afterDelete: false,
              selection: pressSelection(event.index, context.value.length, context.length),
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
          if (target === context.value) return { context };
          return {
            context: {
              ...context,
              value: target,
              selection: context.focused
                ? focusSelection(target.length, context.length)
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
      },
    },
  },
});
