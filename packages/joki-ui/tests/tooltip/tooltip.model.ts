import { setup, types } from "xstate";

export interface TooltipModelContext {
  readonly focus: "initial" | "trigger" | "elsewhere";
  readonly suppressed: boolean;
}

export const tooltipModel = setup({
  schemas: {
    context: types<TooltipModelContext>(),
    events: {
      HOVER_ENTER: types<{}>(),
      HOVER_LEAVE: types<{}>(),
      TOUCH_ENTER: types<{}>(),
      TRIGGER_FOCUS: types<{}>(),
      TRIGGER_BLUR: types<{}>(),
      POINTER_PRESS: types<{}>(),
      ESCAPE: types<{}>(),
      MODEL_OPEN: types<{}>(),
      MODEL_CLOSE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiTooltipWidget" as const,
  initial: "closed",
  context: { focus: "initial", suppressed: false },
  states: {
    closed: {
      on: {
        HOVER_ENTER: ({ context }) =>
          context.suppressed ? { context } : { target: "openHover", context },
        HOVER_LEAVE: ({ context }) => ({ context: { ...context, suppressed: false } }),
        TOUCH_ENTER: ({ context }) => ({ context }),
        TRIGGER_FOCUS: ({ context }) =>
          context.focus === "trigger"
            ? { context }
            : { target: "openFocus", context: { focus: "trigger" as const, suppressed: false } },
        TRIGGER_BLUR: () => ({ context: { focus: "elsewhere" as const, suppressed: false } }),
        POINTER_PRESS: () => ({ context: { focus: "trigger" as const, suppressed: true } }),
        MODEL_OPEN: ({ context }) => ({ target: "openExternal", context }),
      },
    },
    openHover: {
      on: {
        HOVER_LEAVE: ({ context }) => ({ target: "closed", context: { ...context, suppressed: false } }),
        TOUCH_ENTER: ({ context }) => ({ context }),
        TRIGGER_FOCUS: ({ context }) =>
          context.focus === "trigger"
            ? { context }
            : { target: "openFocus", context: { focus: "trigger" as const, suppressed: false } },
        TRIGGER_BLUR: () => ({ context: { focus: "elsewhere" as const, suppressed: false } }),
        POINTER_PRESS: () => ({ target: "closed", context: { focus: "trigger" as const, suppressed: true } }),
        ESCAPE: ({ context }) => ({ target: "closed", context }),
        MODEL_CLOSE: ({ context }) => ({ target: "closed", context }),
      },
    },
    openFocus: {
      on: {
        HOVER_LEAVE: ({ context }) => ({ context: { ...context, suppressed: false } }),
        TOUCH_ENTER: ({ context }) => ({ context }),
        TRIGGER_BLUR: () => ({ target: "closed", context: { focus: "elsewhere" as const, suppressed: false } }),
        POINTER_PRESS: () => ({ target: "closed", context: { focus: "trigger" as const, suppressed: true } }),
        ESCAPE: ({ context }) => ({ target: "closed", context }),
        MODEL_CLOSE: ({ context }) => ({ target: "closed", context }),
      },
    },
    openExternal: {
      on: {
        HOVER_LEAVE: ({ context }) => ({ context: { ...context, suppressed: false } }),
        TOUCH_ENTER: ({ context }) => ({ context }),
        TRIGGER_FOCUS: ({ context }) =>
          context.focus === "trigger"
            ? { context }
            : { context: { focus: "trigger" as const, suppressed: false } },
        TRIGGER_BLUR: () => ({ context: { focus: "elsewhere" as const, suppressed: false } }),
        POINTER_PRESS: () => ({ target: "closed", context: { focus: "trigger" as const, suppressed: true } }),
        ESCAPE: ({ context }) => ({ target: "closed", context }),
        MODEL_CLOSE: ({ context }) => ({ target: "closed", context }),
      },
    },
  },
});
