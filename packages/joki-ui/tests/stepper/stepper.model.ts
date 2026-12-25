import { setup, types } from "xstate";
import { moveIndex } from "../../src/shared/roving-focus.js";

export const STEP_KEYS = ["address", "shipping", "payment", "review"] as const;
export type StepKey = (typeof STEP_KEYS)[number];

export interface StepperModelContext {
  readonly value: StepKey | null;
  readonly linear: boolean;
  readonly disabled: readonly StepKey[];
  readonly completed: readonly StepKey[];
  readonly focused: StepKey | null;
  readonly stop: StepKey | null;
}

export function currentOfModel(context: StepperModelContext): StepKey {
  return context.value ?? STEP_KEYS[0];
}

export function isReachableInModel(context: StepperModelContext, key: StepKey): boolean {
  if (context.disabled.includes(key)) return false;
  if (!context.linear) return true;
  const now = STEP_KEYS.indexOf(currentOfModel(context));
  const at = STEP_KEYS.indexOf(key);
  if (at <= now + 1) return true;
  return STEP_KEYS.slice(now + 1, at).every(
    (step) => context.disabled.includes(step) || context.completed.includes(step),
  );
}

export function stepFromModel(context: StepperModelContext, by: 1 | -1): StepKey | null {
  const now = STEP_KEYS.indexOf(currentOfModel(context));
  for (let at = now + by; at >= 0 && at < STEP_KEYS.length; at += by) {
    const candidate = STEP_KEYS[at]!;
    if (!context.disabled.includes(candidate)) return candidate;
  }
  return null;
}

function focusByStep(context: StepperModelContext, step: 1 | -1 | "first" | "last") {
  const next = STEP_KEYS[moveIndex(STEP_KEYS.indexOf(context.focused!), step, STEP_KEYS.length, true)]!;
  return { context: { ...context, focused: next, stop: next } };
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
      IMPERATIVE_SET: types<{ readonly step: StepKey }>(),
    },
  },
}).createMachine({
  id: "jokiStepperWidget" as const,
  initial: "outside",
  context: {
    value: null,
    linear: true,
    disabled: [],
    completed: [],
    focused: null,
    stop: null,
  },
  on: {
    FOCUS_STEP: ({ context, event }) => ({
      target: ".focused",
      context: { ...context, focused: event.step, stop: event.step },
    }),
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
    CLICK_NEXT: ({ context }) => ({
      target: ".outside",
      context: {
        ...context,
        value: stepFromModel(context, 1) ?? context.value,
        focused: null,
        stop: null,
      },
    }),
    CLICK_PREVIOUS: ({ context }) => ({
      target: ".outside",
      context: {
        ...context,
        value: stepFromModel(context, -1) ?? context.value,
        focused: null,
        stop: null,
      },
    }),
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
    IMPERATIVE_SET: ({ context, event }) => {
      if (event.step === currentOfModel(context) || !isReachableInModel(context, event.step)) {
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
    outside: {},
    focused: {
      on: {
        ARROW_RIGHT: ({ context }) => focusByStep(context, 1),
        ARROW_LEFT: ({ context }) => focusByStep(context, -1),
        HOME: ({ context }) => focusByStep(context, "first"),
        END: ({ context }) => focusByStep(context, "last"),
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
