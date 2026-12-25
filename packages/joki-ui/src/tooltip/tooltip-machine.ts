import { setup, types } from "xstate";
import type { HoverFocusLeaveEvent, HoverPointerEnterEvent, HoverPointerLeaveEvent } from "../shared/hover-intent.js";

export interface TooltipInteractionInput {
  readonly onEnterTrigger: (event: HoverPointerEnterEvent) => void;
  readonly onLeaveTrigger: (event: HoverPointerLeaveEvent) => void;
  readonly onFocusTrigger: () => void;
  readonly onBlurTrigger: (event: HoverFocusLeaveEvent) => void;
  readonly onPressClose: () => void;
}

interface TooltipInteractionContext {
  readonly input: TooltipInteractionInput;
  readonly closeOnPress: boolean;
  readonly touch: boolean;
}

type TooltipInteractionEvent =
  | { readonly type: "POINTER_DOWN"; readonly closeOnPress: boolean; readonly touch: boolean }
  | { readonly type: "POINTER_UP" }
  | { readonly type: "POINTER_CANCEL" }
  | { readonly type: "TRIGGER_CLICK"; readonly closeOnPress: boolean }
  | { readonly type: "TRIGGER_ENTER"; readonly event: HoverPointerEnterEvent }
  | { readonly type: "TRIGGER_LEAVE"; readonly event: HoverPointerLeaveEvent }
  | { readonly type: "TRIGGER_FOCUS" }
  | { readonly type: "TRIGGER_BLUR"; readonly event: HoverFocusLeaveEvent };

type Payload<Type extends TooltipInteractionEvent["type"]> = Omit<
  Extract<TooltipInteractionEvent, { type: Type }>,
  "type"
>;

const TOUCH_COMPAT_FOCUS_WINDOW_MS = 500;
const noop = () => ({});

export const tooltipInteractionMachine = setup({
  schemas: {
    input: types<TooltipInteractionInput>(),
    context: types<TooltipInteractionContext>(),
    events: {
      POINTER_DOWN: types<Payload<"POINTER_DOWN">>(),
      POINTER_UP: types<{}>(),
      POINTER_CANCEL: types<{}>(),
      TRIGGER_CLICK: types<Payload<"TRIGGER_CLICK">>(),
      TRIGGER_ENTER: types<Payload<"TRIGGER_ENTER">>(),
      TRIGGER_LEAVE: types<Payload<"TRIGGER_LEAVE">>(),
      TRIGGER_FOCUS: types<{}>(),
      TRIGGER_BLUR: types<Payload<"TRIGGER_BLUR">>(),
    },
  },
  delays: {
    touchCompatWindow: TOUCH_COMPAT_FOCUS_WINDOW_MS,
  },
  actions: {
    enterTrigger: ({
      context,
      event,
    }: {
      context: TooltipInteractionContext;
      event: { readonly event: HoverPointerEnterEvent };
    }) => context.input.onEnterTrigger(event.event),
    leaveTrigger: ({
      context,
      event,
    }: {
      context: TooltipInteractionContext;
      event: { readonly event: HoverPointerLeaveEvent };
    }) => context.input.onLeaveTrigger(event.event),
    focusTrigger: ({ context }: { context: TooltipInteractionContext }) => context.input.onFocusTrigger(),
    blurTrigger: ({
      context,
      event,
    }: {
      context: TooltipInteractionContext;
      event: { readonly event: HoverFocusLeaveEvent };
    }) => context.input.onBlurTrigger(event.event),
    pressClose: ({ context }: { context: TooltipInteractionContext }) => context.input.onPressClose(),
  },
}).createMachine({
  id: "jokiTooltipInteraction" as const,
  initial: "ready",
  context: ({ input }) => ({
    input,
    closeOnPress: true,
    touch: false,
  }),
  on: {
    POINTER_DOWN: (args, enq) => {
      if (args.event.closeOnPress) enq(args.actions.pressClose, args);
      return {
        target: ".pressing",
        context: {
          ...args.context,
          closeOnPress: args.event.closeOnPress,
          touch: args.event.touch,
        },
      };
    },
    POINTER_UP: noop,
    POINTER_CANCEL: () => ({ target: ".ready" }),
    TRIGGER_LEAVE: (args, enq) => {
      enq(args.actions.leaveTrigger, args);
      return { target: ".ready" };
    },
    TRIGGER_BLUR: (args, enq) => {
      enq(args.actions.blurTrigger, args);
      return { target: ".ready" };
    },
    TRIGGER_CLICK: noop,
    TRIGGER_ENTER: noop,
    TRIGGER_FOCUS: noop,
  },
  states: {
    ready: {
      on: {
        TRIGGER_ENTER: (args, enq) => {
          enq(args.actions.enterTrigger, args);
          return {};
        },
        TRIGGER_FOCUS: (args, enq) => {
          enq(args.actions.focusTrigger, args);
          return {};
        },
        TRIGGER_CLICK: (args, enq) => {
          if (args.event.closeOnPress) enq(args.actions.pressClose, args);
          return {};
        },
      },
    },
    pressing: {
      on: {
        POINTER_DOWN: noop,
        POINTER_UP: ({ context }) => ({
          target: context.touch ? "touchSettling" : context.closeOnPress ? "suppressed" : "ready",
        }),
        TRIGGER_CLICK: (args, enq) => {
          if (args.event.closeOnPress) enq(args.actions.pressClose, args);
          return {
            target: !args.context.touch && args.event.closeOnPress ? "suppressed" : "ready",
          };
        },
      },
    },
    touchSettling: {
      after: {
        touchCompatWindow: () => ({ target: "ready" }),
      },
      on: {
        TRIGGER_CLICK: (args, enq) => {
          if (args.event.closeOnPress) enq(args.actions.pressClose, args);
          return { target: "ready" };
        },
        TRIGGER_ENTER: (args, enq) => {
          enq(args.actions.enterTrigger, args);
          return { target: "ready" };
        },
      },
    },
    suppressed: {},
  },
});
