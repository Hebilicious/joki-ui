import { setup, types } from "xstate";

export const FOCUSABLE_ITEMS = ["bold", "undo", "redo", "font", "help"] as const;
export type ToolbarItemKey = (typeof FOCUSABLE_ITEMS)[number];

function stepItem(current: ToolbarItemKey, step: 1 | -1): ToolbarItemKey {
  const index = FOCUSABLE_ITEMS.indexOf(current);
  return FOCUSABLE_ITEMS[(index + step + FOCUSABLE_ITEMS.length) % FOCUSABLE_ITEMS.length]!;
}

export interface ToolbarModelContext {
  readonly groupDisabled: boolean;
  readonly boldPressed: boolean;
  readonly focused: ToolbarItemKey | undefined;
  readonly remembered: ToolbarItemKey | undefined;
  readonly lastFont: string | null;
}

function focusItem(context: ToolbarModelContext, target: ToolbarItemKey) {
  return {
    context: {
      ...context,
      focused: target,
      remembered: target,
    },
  };
}

export const toolbarModel = setup({
  schemas: {
    context: types<ToolbarModelContext>(),
    events: {
      FOCUS_ITEM: types<{ item: ToolbarItemKey }>(),
      ARROW_RIGHT: types<{}>(),
      ARROW_LEFT: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      SPACE: types<{}>(),
      ARROW_DOWN: types<{}>(),
      ESCAPE: types<{}>(),
      PICK_SERIF: types<{}>(),
      LEAVE: types<{}>(),
      SET_GROUP_DISABLED: types<{ disabled: boolean }>(),
    },
  },
}).createMachine({
  id: "jokiToolbarWidget" as const,
  initial: "outside",
  context: {
    groupDisabled: false,
    boldPressed: false,
    focused: undefined,
    remembered: undefined,
    lastFont: null,
  },
  on: {
    SET_GROUP_DISABLED: ({ context, event }) => ({
      context: { ...context, groupDisabled: event.disabled },
    }),
  },
  states: {
    outside: {
      on: {
        FOCUS_ITEM: ({ context, event }) => ({
          target: "toolbar",
          context: { ...context, focused: event.item, remembered: event.item },
        }),
      },
    },
    toolbar: {
      on: {
        FOCUS_ITEM: ({ context, event }) => focusItem(context, event.item),
        ARROW_RIGHT: ({ context }) => focusItem(context, stepItem(context.focused!, 1)),
        ARROW_LEFT: ({ context }) => focusItem(context, stepItem(context.focused!, -1)),
        HOME: ({ context }) => focusItem(context, FOCUSABLE_ITEMS[0]),
        END: ({ context }) => focusItem(context, FOCUSABLE_ITEMS[FOCUSABLE_ITEMS.length - 1]!),
        SPACE: ({ context }) => ({
          context: {
            ...context,
            boldPressed: context.focused === "bold" ? !context.boldPressed : context.boldPressed,
          },
        }),
        ARROW_DOWN: ({ context }) => {
          if (context.focused === "font" && !context.groupDisabled) {
            return { target: "menu" };
          }
          return {};
        },
        LEAVE: ({ context }) => ({
          target: "outside",
          context: { ...context, focused: undefined },
        }),
      },
    },
    menu: {
      on: {
        ESCAPE: {
          target: "toolbar",
        },
        PICK_SERIF: ({ context }) => ({
          target: "toolbar",
          context: { ...context, lastFont: "Serif" },
        }),
      },
    },
  },
});
