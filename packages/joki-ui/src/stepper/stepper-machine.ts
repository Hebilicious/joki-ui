import { setup, types } from "xstate";

export interface StepperMachineInput {
  readonly initialValue: string | null;
}

export interface StepperMachineContext {
  readonly chosen: string | null;
  readonly standIn: string | null;
  readonly focused: string | null;
}

export const stepperMachine = setup({
  schemas: {
    input: types<StepperMachineInput>(),
    context: types<StepperMachineContext>(),
    events: {
      MOUNT: types<{}>(),
      SELECT: types<{ readonly value: string | null }>(),
      SYNC_VALUE: types<{ readonly value: string | null }>(),
      SET_STAND_IN: types<{ readonly value: string | null }>(),
      FOCUS: types<{ readonly value: string }>(),
      LEAVE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiStepper" as const,
  initial: "registering",
  context: ({ input }) => ({
    chosen: input.initialValue,
    standIn: null,
    focused: null,
  }),
  on: {
    SELECT: ({ context, event }) => ({
      context: {
        chosen: event.value,
        standIn: null,
        focused: context.focused === event.value ? context.focused : null,
      },
    }),
    SYNC_VALUE: ({ context, event }) => ({
      context: {
        chosen: event.value,
        standIn: null,
        focused: context.focused === event.value ? context.focused : null,
      },
    }),
    SET_STAND_IN: ({ context, event }) => ({
      context: {
        ...context,
        standIn: event.value,
      },
    }),
    FOCUS: ({ context, event }) => ({
      target: ".focused",
      context: {
        ...context,
        focused: event.value,
      },
    }),
  },
  states: {
    registering: {
      on: {
        MOUNT: () => ({
          target: "outside",
        }),
      },
    },
    outside: {},
    focused: {
      on: {
        LEAVE: ({ context }) => ({
          target: "outside",
          context: {
            ...context,
            focused: null,
          },
        }),
      },
    },
  },
});
