import { setup, types } from "xstate";

export const MBT_ACCEPT = "image/*,.pdf";
export const MBT_MAX_FILES = 2;
export const MBT_MAX_SIZE = 100;

export interface FileInputModelContext {
  readonly files: readonly string[];
  readonly multiple: boolean;
  readonly maxFiles: number;
  readonly disabled: boolean;
  readonly dragStatus: "none" | "accept" | "reject";
}

function acceptsByName(name: string): boolean {
  return name.endsWith(".png") || name.endsWith(".pdf");
}

function sizeByName(name: string): number {
  return name.startsWith("big") ? 500 : 10;
}

function applyBatch(context: FileInputModelContext, names: readonly string[]): FileInputModelContext {
  if (context.disabled) return context;
  const room = context.multiple ? Math.max(0, context.maxFiles - context.files.length) : 1;
  const accepted: string[] = [];
  for (const name of names) {
    if (!acceptsByName(name) || sizeByName(name) > MBT_MAX_SIZE) continue;
    if (accepted.length >= room) continue;
    accepted.push(name);
  }
  if (!context.multiple && accepted.length === 0) return { ...context, dragStatus: "none" };
  const current = context.multiple ? context.files : [];
  return { ...context, files: [...current, ...accepted], dragStatus: "none" };
}

function dragEnterValid(context: FileInputModelContext) {
  if (context.disabled) return {};
  const room = context.multiple ? Math.max(0, context.maxFiles - context.files.length) : 1;
  return {
    target: "dragging" as const,
    context: { ...context, dragStatus: room >= 1 ? ("accept" as const) : ("reject" as const) },
  };
}

function dragEnterInvalid(context: FileInputModelContext) {
  if (context.disabled) return {};
  return {
    target: "dragging" as const,
    context: { ...context, dragStatus: "reject" as const },
  };
}

export const fileInputModel = setup({
  schemas: {
    context: types<FileInputModelContext>(),
    events: {
      DROP_VALID: types<{ readonly name: string }>(),
      DROP_INVALID: types<{}>(),
      DRAG_ENTER_VALID: types<{}>(),
      DRAG_ENTER_INVALID: types<{}>(),
      DRAG_LEAVE: types<{}>(),
      REMOVE_FIRST_CLICK: types<{}>(),
      REMOVE_FIRST_KEY: types<{}>(),
      SET_DISABLED: types<{ readonly value: boolean }>(),
      SET_MULTIPLE: types<{ readonly value: boolean }>(),
      FORM_RESET: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiFileInputWidget" as const,
  initial: "idle",
  context: {
    files: [],
    multiple: true,
    maxFiles: MBT_MAX_FILES,
    disabled: false,
    dragStatus: "none",
  },
  states: {
    idle: {
      on: {
        DROP_VALID: ({ context, event }) => ({ context: applyBatch(context, [event.name]) }),
        DROP_INVALID: ({ context }) => ({ context: applyBatch(context, ["c.txt", "big.png"]) }),
        DRAG_ENTER_VALID: ({ context }) => dragEnterValid(context),
        DRAG_ENTER_INVALID: ({ context }) => dragEnterInvalid(context),
        DRAG_LEAVE: () => ({}),
        REMOVE_FIRST_CLICK: ({ context }) =>
          context.disabled || context.files.length === 0
            ? {}
            : { context: { ...context, files: context.files.slice(1) } },
        REMOVE_FIRST_KEY: ({ context }) =>
          context.disabled || context.files.length === 0
            ? {}
            : { context: { ...context, files: context.files.slice(1) } },
        SET_DISABLED: ({ context, event }) => ({ context: { ...context, disabled: event.value } }),
        SET_MULTIPLE: ({ context, event }) => ({ context: { ...context, multiple: event.value } }),
        FORM_RESET: ({ context }) => ({ context: { ...context, files: [] } }),
      },
    },
    dragging: {
      on: {
        DROP_VALID: ({ context, event }) => ({
          target: "idle",
          context: applyBatch(context, [event.name]),
        }),
        DROP_INVALID: ({ context }) => ({
          target: "idle",
          context: applyBatch(context, ["c.txt", "big.png"]),
        }),
        DRAG_ENTER_VALID: ({ context }) => dragEnterValid(context),
        DRAG_ENTER_INVALID: ({ context }) => dragEnterInvalid(context),
        DRAG_LEAVE: ({ context }) => ({
          target: "idle",
          context: { ...context, dragStatus: "none" },
        }),
        REMOVE_FIRST_CLICK: ({ context }) =>
          context.disabled || context.files.length === 0
            ? {}
            : { context: { ...context, files: context.files.slice(1) } },
        REMOVE_FIRST_KEY: ({ context }) =>
          context.disabled || context.files.length === 0
            ? {}
            : { context: { ...context, files: context.files.slice(1) } },
        SET_DISABLED: ({ context, event }) =>
          event.value
            ? { target: "idle", context: { ...context, disabled: true, dragStatus: "none" } }
            : { context: { ...context, disabled: false } },
        SET_MULTIPLE: ({ context, event }) => ({ context: { ...context, multiple: event.value } }),
        FORM_RESET: ({ context }) => ({ context: { ...context, files: [] } }),
      },
    },
  },
});
