import { setup, types } from "xstate";
import type { DragStatus } from "./file-rules.js";

export interface FileInputMachineContext {
  readonly drags: Readonly<Record<string, DragStatus>>;
  readonly disabled: boolean;
  readonly formDisabled: boolean;
}

const isMachineDisabled = (context: FileInputMachineContext): boolean => context.disabled || context.formDisabled;

function updateDrags(
  drags: Readonly<Record<string, DragStatus>>,
  key: string,
  status: DragStatus | null,
): Readonly<Record<string, DragStatus>> {
  const { [key]: current, ...rest } = drags;
  if (current === (status ?? undefined)) return drags;
  return status !== null ? { ...rest, [key]: status } : rest;
}

function transitionFor(context: FileInputMachineContext) {
  const drags = isMachineDisabled(context) ? {} : context.drags;
  return {
    target: Object.keys(drags).length > 0 ? ("dragging" as const) : ("idle" as const),
    context: { ...context, drags },
  };
}

export const fileInputMachine = setup({
  schemas: {
    input: types<{ readonly disabled: boolean }>(),
    context: types<FileInputMachineContext>(),
    events: {
      SET_DRAG: types<{ readonly key: string; readonly status: DragStatus | null }>(),
      CLEAR_DRAGS: types<{}>(),
      SET_DISABLED: types<{ readonly disabled: boolean }>(),
      SET_FORM_DISABLED: types<{ readonly disabled: boolean }>(),
    },
  },
}).createMachine({
  id: "jokiFileInput" as const,
  initial: "idle",
  context: ({ input }) => ({
    drags: {},
    disabled: input.disabled,
    formDisabled: false,
  }),
  states: {
    idle: {
      on: {
        SET_DRAG: ({ context, event }) =>
          isMachineDisabled(context) || event.status === null
            ? {}
            : transitionFor({ ...context, drags: updateDrags(context.drags, event.key, event.status) }),
        CLEAR_DRAGS: () => ({}),
        SET_DISABLED: ({ context, event }) => ({ context: { ...context, disabled: event.disabled } }),
        SET_FORM_DISABLED: ({ context, event }) => ({ context: { ...context, formDisabled: event.disabled } }),
      },
    },
    dragging: {
      on: {
        SET_DRAG: ({ context, event }) =>
          transitionFor({ ...context, drags: updateDrags(context.drags, event.key, event.status) }),
        CLEAR_DRAGS: ({ context }) => transitionFor({ ...context, drags: {} }),
        SET_DISABLED: ({ context, event }) => transitionFor({ ...context, disabled: event.disabled }),
        SET_FORM_DISABLED: ({ context, event }) => transitionFor({ ...context, formDisabled: event.disabled }),
      },
    },
  },
});
