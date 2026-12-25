import { setup, types } from "xstate";
import type { DragStatus } from "./file-rules.js";

export interface FileInputMachineContext {
  readonly drags: Readonly<Record<string, DragStatus>>;
  readonly activeItemKey: string | null;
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

const hasDrags = (drags: Readonly<Record<string, DragStatus>>): boolean => Object.keys(drags).length > 0;

export const fileInputMachine = setup({
  schemas: {
    input: types<{ readonly disabled: boolean }>(),
    context: types<FileInputMachineContext>(),
    events: {
      SET_DRAG: types<{ readonly key: string; readonly status: DragStatus | null }>(),
      CLEAR_DRAGS: types<{}>(),
      SET_ACTIVE_ITEM: types<{ readonly key: string | null }>(),
      SET_DISABLED: types<{ readonly disabled: boolean }>(),
      SET_FORM_DISABLED: types<{ readonly disabled: boolean }>(),
    },
  },
}).createMachine({
  id: "jokiFileInput" as const,
  initial: "idle",
  context: ({ input }) => ({
    drags: {},
    activeItemKey: null,
    disabled: input.disabled,
    formDisabled: false,
  }),
  on: {
    SET_ACTIVE_ITEM: ({ context, event }) =>
      context.activeItemKey === event.key ? {} : { context: { ...context, activeItemKey: event.key } },
  },
  states: {
    idle: {
      on: {
        SET_DRAG: ({ context, event }) => {
          if (isMachineDisabled(context) || event.status === null) return {};
          const drags = updateDrags(context.drags, event.key, event.status);
          return {
            target: hasDrags(drags) ? "dragging" : "idle",
            context: { ...context, drags },
          };
        },
        CLEAR_DRAGS: () => ({}),
        SET_DISABLED: ({ context, event }) => ({
          context: { ...context, disabled: event.disabled },
        }),
        SET_FORM_DISABLED: ({ context, event }) => ({
          context: { ...context, formDisabled: event.disabled },
        }),
      },
    },
    dragging: {
      on: {
        SET_DRAG: ({ context, event }) => {
          const nextStatus = isMachineDisabled(context) ? null : event.status;
          const drags = updateDrags(context.drags, event.key, nextStatus);
          return {
            target: hasDrags(drags) ? "dragging" : "idle",
            context: { ...context, drags },
          };
        },
        CLEAR_DRAGS: ({ context }) => ({
          target: "idle",
          context: { ...context, drags: {} },
        }),
        SET_DISABLED: ({ context, event }) => {
          const next = { ...context, disabled: event.disabled };
          return isMachineDisabled(next)
            ? { target: "idle", context: { ...next, drags: {} } }
            : { context: next };
        },
        SET_FORM_DISABLED: ({ context, event }) => {
          const next = { ...context, formDisabled: event.disabled };
          return isMachineDisabled(next)
            ? { target: "idle", context: { ...next, drags: {} } }
            : { context: next };
        },
      },
    },
  },
});
