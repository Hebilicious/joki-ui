import { setup, types } from "xstate";

export type HoverCardModelFocus = "before" | "trigger" | "inside" | "after";
export type HoverCardModelOpener = "hover" | "focus" | "external" | null;

export interface HoverCardModelContext {
  readonly focus: HoverCardModelFocus;
  readonly opener: HoverCardModelOpener;
}

export const hoverCardModel = setup({
  schemas: {
    context: types<HoverCardModelContext>(),
    events: {
      HOVER_ENTER: types<{}>(),
      HOVER_LEAVE: types<{}>(),
      TAB_TO_TRIGGER: types<{}>(),
      TAB_INTO_CARD: types<{}>(),
      SHIFT_TAB_TO_TRIGGER: types<{}>(),
      TAB_OUT_OF_CARD: types<{}>(),
      ESCAPE: types<{}>(),
      CLICK_BEFORE: types<{}>(),
      MODEL_OPEN: types<{}>(),
      MODEL_CLOSE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiHoverCardWidget" as const,
  initial: "closed",
  context: { focus: "before", opener: null },
  states: {
    closed: {
      on: {
        HOVER_ENTER: ({ context }) => ({
          target: "open",
          context: { focus: context.focus, opener: "hover" as const },
        }),
        TAB_TO_TRIGGER: ({ context }) =>
          context.focus === "before"
            ? { target: "open", context: { focus: "trigger" as const, opener: "focus" as const } }
            : {},
        MODEL_OPEN: ({ context }) => ({
          target: "open",
          context: { focus: context.focus, opener: "external" as const },
        }),
      },
    },
    open: {
      on: {
        HOVER_LEAVE: ({ context }) =>
          context.opener === "hover" && context.focus !== "inside"
            ? { target: "closed", context: { focus: context.focus, opener: null } }
            : {},
        TAB_TO_TRIGGER: ({ context }) =>
          context.focus === "before"
            ? { context: { focus: "trigger" as const, opener: "focus" as const } }
            : {},
        TAB_INTO_CARD: ({ context }) =>
          context.focus === "trigger"
            ? { context: { ...context, focus: "inside" as const } }
            : {},
        SHIFT_TAB_TO_TRIGGER: ({ context }) =>
          context.focus === "inside"
            ? { context: { focus: "trigger" as const, opener: "focus" as const } }
            : {},
        TAB_OUT_OF_CARD: ({ context }) =>
          context.focus === "inside"
            ? { target: "closed", context: { focus: "after" as const, opener: null } }
            : {},
        ESCAPE: ({ context }) => ({
          target: "closed",
          context: {
            focus: context.focus === "inside" ? ("trigger" as const) : context.focus,
            opener: null,
          },
        }),
        CLICK_BEFORE: () => ({
          target: "closed",
          context: { focus: "before" as const, opener: null },
        }),
        MODEL_CLOSE: ({ context }) => ({
          target: "closed",
          context: {
            focus: context.focus === "inside" ? ("trigger" as const) : context.focus,
            opener: null,
          },
        }),
      },
    },
  },
});
