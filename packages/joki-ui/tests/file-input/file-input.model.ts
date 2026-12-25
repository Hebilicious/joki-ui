import { setup, types } from "xstate";

export interface FileInputModelContext {
  readonly files: readonly string[];
  readonly multiple: boolean;
  readonly maxFiles: number;
  readonly disabled: boolean;
  readonly dragging: "none" | "accept" | "reject";
}

function acceptForName(name: string): boolean {
  return name.endsWith(".png") || name.endsWith(".pdf");
}

function sizeForName(name: string): number {
  return name.startsWith("big") ? 500 : 10;
}

function applyBatch(
  context: FileInputModelContext,
  names: readonly string[],
): FileInputModelContext {
  if (context.disabled) return context;
  const room = context.multiple ? Math.max(0, context.maxFiles - context.files.length) : 1;
  const accepted: string[] = [];
  for (const name of names) {
    if (!acceptForName(name) || sizeForName(name) > 100) continue;
    if (accepted.length >= room) continue;
    accepted.push(name);
  }
  if (!context.multiple && accepted.length === 0) return context;
  const current = context.multiple ? context.files : [];
  return { ...context, files: [...current, ...accepted], dragging: "none" };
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
  initial: "ready",
  context: {
    files: [],
    multiple: true,
    maxFiles: 2,
    disabled: false,
    dragging: "none",
  },
  states: {
    ready: {
      on: {
        DROP_VALID: ({ context, event }) => ({
          context: applyBatch(context, [event.name]),
        }),
        DROP_INVALID: ({ context }) => ({
          context: { ...applyBatch(context, ["c.txt", "big.png"]), dragging: "none" },
        }),
        DRAG_ENTER_VALID: ({ context }) => {
          if (context.disabled) return {};
          const room = context.multiple ? Math.max(0, context.maxFiles - context.files.length) : 1;
          return {
            context: { ...context, dragging: room >= 1 ? "accept" : "reject" },
          };
        },
        DRAG_ENTER_INVALID: ({ context }) => {
          if (context.disabled) return {};
          return {
            context: { ...context, dragging: "reject" },
          };
        },
        DRAG_LEAVE: ({ context }) => ({
          context: { ...context, dragging: "none" },
        }),
        REMOVE_FIRST_CLICK: ({ context }) => {
          if (context.disabled || context.files.length === 0) return {};
          return {
            context: { ...context, files: context.files.slice(1) },
          };
        },
        REMOVE_FIRST_KEY: ({ context }) => {
          if (context.disabled || context.files.length === 0) return {};
          return {
            context: { ...context, files: context.files.slice(1) },
          };
        },
        SET_DISABLED: ({ context, event }) => ({
          context: {
            ...context,
            disabled: event.value,
            dragging: event.value ? "none" : context.dragging,
          },
        }),
        SET_MULTIPLE: ({ context, event }) => ({
          context: { ...context, multiple: event.value },
        }),
        FORM_RESET: ({ context }) => ({
          context: { ...context, files: [] },
        }),
      },
    },
  },
});
