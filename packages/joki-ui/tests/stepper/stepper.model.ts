import { setup, types } from "xstate";

export const STEP_KEYS = ["address", "shipping", "payment", "review"] as const;
export type StepKey = (typeof STEP_KEYS)[number];

export interface StepperModelContext {
  readonly order: readonly StepKey[];
  readonly value: StepKey | null;
  readonly linear: boolean;
  readonly loop: boolean;
  readonly disabled: readonly StepKey[];
  readonly completed: readonly StepKey[];
  readonly focused: StepKey | null;
  readonly stop: StepKey | null;
}

export function currentOfModel(context: StepperModelContext): StepKey | null {
  if (context.value !== null && context.order.includes(context.value)) {
    return context.value;
  }
  return context.order[0] ?? null;
}

export function isReachableInModel(context: StepperModelContext, key: StepKey): boolean {
  if (context.disabled.includes(key)) return false;
  if (!context.linear) return true;
  const current = currentOfModel(context);
  const now = current === null ? -1 : context.order.indexOf(current);
  const at = context.order.indexOf(key);
  if (now === -1 || at === -1) return false;
  if (at <= now + 1) return true;
  return context.order
    .slice(now + 1, at)
    .every((step) => context.disabled.includes(step) || context.completed.includes(step));
}

export function stepFromModel(context: StepperModelContext, by: 1 | -1): StepKey | null {
  const current = currentOfModel(context);
  const now = current === null ? -1 : context.order.indexOf(current);
  if (now === -1) return null;
  for (let at = now + by; at >= 0 && at < context.order.length; at += by) {
    const candidate = context.order[at]!;
    if (!context.disabled.includes(candidate)) return candidate;
  }
  return null;
}

function stepRoving(order: readonly StepKey[], current: StepKey, by: 1 | -1, loop: boolean): StepKey {
  const index = order.indexOf(current);
  const next = index + by;
  if (loop) return order[(next + order.length) % order.length]!;
  return order[Math.min(Math.max(next, 0), order.length - 1)]!;
}

export const stepperModel = setup({
  schemas: {
    context: types<StepperModelContext>(),
    events: {
      CLICK_STEP: types<{ readonly step: StepKey }>(),
      CLICK_NEXT: types<{}>(),
      CLICK_PREVIOUS: types<{}>(),
      FOCUS_STEP: types<{ readonly step: StepKey }>(),
      ARROW_RIGHT: types<{}>(),
      ARROW_LEFT: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      ENTER: types<{}>(),
      LEAVE: types<{}>(),
      SET_LINEAR: types<{ readonly linear: boolean }>(),
      TOGGLE_COMPLETED_SHIPPING: types<{}>(),
      TOGGLE_DISABLED_PAYMENT: types<{}>(),
      CONTROLLER_SET: types<{ readonly step: StepKey }>(),
    },
  },
}).createMachine({
  id: "jokiStepperWidget" as const,
  initial: "outside",
  context: {
    order: [...STEP_KEYS],
    value: null,
    linear: true,
    loop: true,
    disabled: [],
    completed: [],
    focused: null,
    stop: null,
  },
  on: {
    CLICK_STEP: ({ context, event }) => {
      const current = currentOfModel(context);
      const activates = isReachableInModel(context, event.step) && event.step !== current;
      return {
        target: ".focused",
        context: {
          ...context,
          value: activates ? event.step : context.value,
          focused: event.step,
          stop: event.step,
        },
      };
    },
    CLICK_NEXT: ({ context }) => {
      const target = stepFromModel(context, 1);
      if (target === null) return {};
      return {
        target: ".outside",
        context: {
          ...context,
          value: target,
          focused: null,
          stop: null,
        },
      };
    },
    CLICK_PREVIOUS: ({ context }) => {
      const target = stepFromModel(context, -1);
      if (target === null) return {};
      return {
        target: ".outside",
        context: {
          ...context,
          value: target,
          focused: null,
          stop: null,
        },
      };
    },
    SET_LINEAR: ({ context, event }) => ({
      context: { ...context, linear: event.linear },
    }),
    TOGGLE_COMPLETED_SHIPPING: ({ context }) => ({
      context: {
        ...context,
        completed: context.completed.includes("shipping") ? [] : ["shipping"],
      },
    }),
    TOGGLE_DISABLED_PAYMENT: ({ context }) => ({
      context: {
        ...context,
        disabled: context.disabled.includes("payment") ? [] : ["payment"],
      },
    }),
    CONTROLLER_SET: ({ context, event }) => {
      const current = currentOfModel(context);
      if (
        event.step === current ||
        !context.order.includes(event.step) ||
        !isReachableInModel(context, event.step)
      ) {
        return {};
      }
      return {
        context: {
          ...context,
          value: event.step,
          stop: context.stop === event.step ? context.stop : null,
        },
      };
    },
  },
  states: {
    outside: {
      on: {
        FOCUS_STEP: ({ context, event }) => ({
          target: "focused",
          context: { ...context, focused: event.step, stop: event.step },
        }),
      },
    },
    focused: {
      on: {
        FOCUS_STEP: ({ context, event }) => ({
          context: { ...context, focused: event.step, stop: event.step },
        }),
        ARROW_RIGHT: ({ context }) => {
          const next = stepRoving(context.order, context.focused!, 1, context.loop);
          return {
            context: { ...context, focused: next, stop: next },
          };
        },
        ARROW_LEFT: ({ context }) => {
          const next = stepRoving(context.order, context.focused!, -1, context.loop);
          return {
            context: { ...context, focused: next, stop: next },
          };
        },
        HOME: ({ context }) => {
          const next = context.order[0]!;
          return {
            context: { ...context, focused: next, stop: next },
          };
        },
        END: ({ context }) => {
          const next = context.order[context.order.length - 1]!;
          return {
            context: { ...context, focused: next, stop: next },
          };
        },
        ENTER: ({ context }) => {
          const target = context.focused!;
          if (!isReachableInModel(context, target)) return {};
          const current = currentOfModel(context);
          return {
            context: {
              ...context,
              value: target === current ? context.value : target,
              stop: target,
            },
          };
        },
        LEAVE: ({ context }) => ({
          target: "outside",
          context: { ...context, focused: null, stop: null },
        }),
      },
    },
  },
});
