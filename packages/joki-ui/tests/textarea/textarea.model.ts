import { setup, types } from "xstate";
import type { TextareaSubmitOn } from "../../src/textarea/use-joki-textarea.js";

export type ParentMode = "accept" | "reject" | "uppercase" | "trim";

export interface TextareaModelContext {
  readonly model: string;
  readonly domValue: string;
  readonly mode: ParentMode;
  readonly submitOn: TextareaSubmitOn;
  readonly disabled: boolean;
  readonly composing: boolean;
  readonly submits: number;
}

function applyUserText(context: TextareaModelContext, next: string): TextareaModelContext {
  if (context.disabled) return context;
  if (context.mode === "reject") return { ...context, domValue: context.model };
  if (context.mode === "uppercase") {
    const upper = next.toUpperCase();
    return { ...context, model: upper, domValue: upper };
  }
  if (context.mode === "trim") {
    return { ...context, model: next.trim(), domValue: next };
  }
  return { ...context, model: next, domValue: next };
}

function applyComposingText(context: TextareaModelContext, next: string): TextareaModelContext {
  if (context.disabled) return context;
  if (context.mode === "reject") return { ...context, domValue: next };
  if (context.mode === "uppercase") return { ...context, model: next.toUpperCase(), domValue: next };
  if (context.mode === "trim") return { ...context, model: next.trim(), domValue: next };
  return { ...context, model: next, domValue: next };
}

export const textareaModel = setup({
  schemas: {
    context: types<TextareaModelContext>(),
    events: {
      TYPE_APPEND: types<{ text: string }>(),
      COMPOSITION_START: types<{}>(),
      COMPOSITION_UPDATE: types<{ text: string }>(),
      COMPOSITION_END: types<{}>(),
      PRESS_ENTER: types<{ shift?: boolean; mod?: boolean; composing?: boolean }>(),
      MODEL_SET: types<{ value: string }>(),
      SET_MODE: types<{ mode: ParentMode }>(),
      SET_SUBMIT_ON: types<{ submitOn: TextareaSubmitOn }>(),
      SET_DISABLED: types<{ value: boolean }>(),
      FORM_RESET: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiTextareaWidget" as const,
  initial: "ready",
  context: {
    model: "",
    domValue: "",
    mode: "accept",
    submitOn: "none",
    disabled: false,
    composing: false,
    submits: 0,
  },
  states: {
    ready: {
      on: {
        TYPE_APPEND: ({ context, event }) => ({
          context: context.composing ? context : applyUserText(context, `${context.domValue}${event.text}`),
        }),
        COMPOSITION_START: ({ context }) => ({
          context: context.disabled ? context : { ...context, composing: true },
        }),
        COMPOSITION_UPDATE: ({ context, event }) => ({
          context: !context.composing || context.disabled ? context : applyComposingText(context, `${context.domValue}${event.text}`),
        }),
        COMPOSITION_END: ({ context }) => ({
          context: !context.composing
            ? context
            : { ...applyUserText(context, context.domValue), composing: false },
        }),
        PRESS_ENTER: ({ context, event }) => {
          if (context.disabled || context.composing || event.composing) return { context };
          const submits =
            (context.submitOn === "enter" && !event.shift && !event.mod) ||
            (context.submitOn === "mod+enter" && Boolean(event.mod) && !event.shift);
          if (submits) {
            return { context: { ...context, submits: context.submits + 1 } };
          }
          if (event.mod) return { context };
          return { context: applyUserText(context, `${context.domValue}\n`) };
        },
        MODEL_SET: ({ context, event }) => ({
          context: {
            ...context,
            model: event.value,
            domValue:
              context.composing || (context.mode === "trim" && context.domValue.trim() === event.value)
                ? context.domValue
                : event.value,
          },
        }),
        SET_MODE: ({ context, event }) => ({
          context: { ...context, mode: event.mode },
        }),
        SET_SUBMIT_ON: ({ context, event }) => ({
          context: { ...context, submitOn: event.submitOn },
        }),
        SET_DISABLED: ({ context, event }) => ({
          context: { ...context, disabled: event.value },
        }),
        FORM_RESET: ({ context }) => ({
          context:
            context.mode === "reject"
              ? { ...context, composing: false }
              : { ...context, model: "", domValue: "", composing: false },
        }),
      },
    },
  },
});
