import { setup, types } from "xstate";

import { moveIndex, type RovingStep } from "../../src/shared/roving-focus.js";

export const ENABLED_ITEMS = [
  { key: "rename", label: "Rename" },
  { key: "archive", label: "Archive" },
  { key: "delete", label: "Delete" },
] as const;

export type EnabledItemKey = (typeof ENABLED_ITEMS)[number]["key"];

function stepItem(current: EnabledItemKey, step: RovingStep): EnabledItemKey {
  const index = ENABLED_ITEMS.findIndex((item) => item.key === current);
  return ENABLED_ITEMS[moveIndex(index, step, ENABLED_ITEMS.length, true)]!.key;
}

export interface MenuModelContext {
  readonly focused: EnabledItemKey | null;
  readonly lastChosen: EnabledItemKey | null;
  readonly focus: "initial" | "menu" | "trigger" | "elsewhere";
}

/**
 * Behavioral specification for a rendered `<JokiMenu>` (built on `useJokiPopover` + `focusMachine`).
 *
 * Exercises the `focus-machine.ts` arrow-vs-normal-open interleavings on the real widget:
 * - Opening with ArrowDown focuses the first enabled item ("Rename"); ArrowUp focuses the last ("Delete").
 * - Two arrows dispatched before render settles let the last arrow win (`ARROW` overrides `waiting.pending`).
 * - A subsequent normal trigger click or `v-model:open = true` uses default first-item focus ("Rename").
 * - ArrowDown/ArrowUp/Home/End loop over enabled items while skipping disabled "Duplicate".
 * - Clicking disabled "Duplicate" leaves the menu open and chooses nothing.
 * - Enter selects the focused item, closes the menu, and returns focus to the trigger.
 */
export const menuModel = setup({
  schemas: {
    context: types<MenuModelContext>(),
    events: {
      OPEN_CLICK: types<{}>(),
      OPEN_ARROW_DOWN: types<{}>(),
      OPEN_ARROW_UP: types<{}>(),
      OPEN_RAPID_DOWN_THEN_UP: types<{}>(),
      MODEL_OPEN: types<{}>(),
      ARROW_DOWN: types<{}>(),
      ARROW_UP: types<{}>(),
      SELECT_ENTER: types<{}>(),
      CLICK_DISABLED: types<{}>(),
      ESCAPE: types<{}>(),
      MODEL_CLOSE: types<{}>(),
      CLICK_ELSEWHERE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiMenuWidget" as const,
  initial: "closed",
  context: { focused: null, lastChosen: null, focus: "initial" },
  states: {
    closed: {
      on: {
        OPEN_CLICK: ({ context }) => ({
          target: "open",
          context: { ...context, focused: "rename", focus: "menu" },
        }),
        OPEN_ARROW_DOWN: ({ context }) => ({
          target: "open",
          context: { ...context, focused: "rename", focus: "menu" },
        }),
        OPEN_ARROW_UP: ({ context }) => ({
          target: "open",
          context: { ...context, focused: "delete", focus: "menu" },
        }),
        OPEN_RAPID_DOWN_THEN_UP: ({ context }) => ({
          target: "open",
          context: { ...context, focused: "delete", focus: "menu" },
        }),
        MODEL_OPEN: ({ context }) => ({
          target: "open",
          context: { ...context, focused: "rename", focus: "menu" },
        }),
      },
    },
    open: {
      on: {
        ARROW_DOWN: ({ context }) => ({
          context: { ...context, focused: stepItem(context.focused!, 1) },
        }),
        ARROW_UP: ({ context }) => ({
          context: { ...context, focused: stepItem(context.focused!, -1) },
        }),
        SELECT_ENTER: ({ context }) => ({
          target: "closed",
          context: { focused: null, lastChosen: context.focused, focus: "trigger" },
        }),
        ESCAPE: ({ context }) => ({
          target: "closed",
          context: { ...context, focused: null, focus: "trigger" },
        }),
        MODEL_CLOSE: ({ context }) => ({
          target: "closed",
          context: { ...context, focused: null, focus: "trigger" },
        }),
        CLICK_ELSEWHERE: ({ context }) => ({
          target: "closed",
          context: { ...context, focused: null, focus: "elsewhere" },
        }),
      },
    },
  },
});

export const CHECKABLE_ITEMS = ["sidebar", "wrap", "name", "date"] as const;
export type CheckableItemKey = (typeof CHECKABLE_ITEMS)[number];

function stepCheckable(current: CheckableItemKey, step: RovingStep): CheckableItemKey {
  const index = CHECKABLE_ITEMS.indexOf(current);
  return CHECKABLE_ITEMS[moveIndex(index, step, CHECKABLE_ITEMS.length, true)]!;
}

export interface CheckableMenuModelContext {
  readonly focused: CheckableItemKey | null;
  readonly sidebar: boolean;
  readonly wrap: boolean;
  readonly sort: "name" | "date";
  readonly focus: "initial" | "menu" | "trigger" | "elsewhere";
}

function applyCheckableActivation(context: CheckableMenuModelContext) {
  switch (context.focused) {
    case "sidebar":
      return {
        context: { ...context, sidebar: !context.sidebar },
      };
    case "wrap":
      return {
        target: "closed" as const,
        context: { ...context, wrap: !context.wrap, focused: null, focus: "trigger" as const },
      };
    case "name":
      return {
        context: { ...context, sort: "name" as const },
      };
    case "date":
      return {
        target: "closed" as const,
        context: { ...context, sort: "date" as const, focused: null, focus: "trigger" as const },
      };
    default:
      return { context };
  }
}

export const checkableMenuModel = setup({
  schemas: {
    context: types<CheckableMenuModelContext>(),
    events: {
      OPEN_CLICK: types<{}>(),
      OPEN_ARROW_UP: types<{}>(),
      ARROW_DOWN: types<{}>(),
      ARROW_UP: types<{}>(),
      ACTIVATE_SPACE: types<{}>(),
      ACTIVATE_ENTER: types<{}>(),
      CLICK_SIDEBAR: types<{}>(),
      ESCAPE: types<{}>(),
      CLICK_ELSEWHERE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiCheckableMenuWidget" as const,
  initial: "closed",
  context: { focused: null, sidebar: true, wrap: true, sort: "name", focus: "initial" },
  states: {
    closed: {
      on: {
        OPEN_CLICK: ({ context }) => ({
          target: "open",
          context: { ...context, focused: "sidebar", focus: "menu" },
        }),
        OPEN_ARROW_UP: ({ context }) => ({
          target: "open",
          context: { ...context, focused: "date", focus: "menu" },
        }),
      },
    },
    open: {
      on: {
        ARROW_DOWN: ({ context }) => ({
          context: { ...context, focused: stepCheckable(context.focused!, 1) },
        }),
        ARROW_UP: ({ context }) => ({
          context: { ...context, focused: stepCheckable(context.focused!, -1) },
        }),
        ACTIVATE_SPACE: ({ context }) => applyCheckableActivation(context),
        ACTIVATE_ENTER: ({ context }) => applyCheckableActivation(context),
        CLICK_SIDEBAR: ({ context }) => ({
          context: { ...context, focused: "sidebar", sidebar: !context.sidebar, focus: "menu" },
        }),
        ESCAPE: ({ context }) => ({
          target: "closed",
          context: { ...context, focused: null, focus: "trigger" },
        }),
        CLICK_ELSEWHERE: ({ context }) => ({
          target: "closed",
          context: { ...context, focused: null, focus: "elsewhere" },
        }),
      },
    },
  },
});

export interface ActionMenuModelContext {
  readonly itemStatus: "idle" | "pending" | "failed";
  readonly runs: number;
  readonly aborts: number;
  readonly errorText: string;
  readonly focus: "initial" | "menu" | "trigger" | "elsewhere";
}

export const actionMenuModel = setup({
  schemas: {
    context: types<ActionMenuModelContext>(),
    events: {
      OPEN_CLICK: types<{}>(),
      ACTIVATE_SYNC: types<{}>(),
      ACTIVATE_ASYNC: types<{}>(),
      REPRESS_PENDING: types<{}>(),
      RESOLVE: types<{}>(),
      REJECT: types<{}>(),
      ESCAPE: types<{}>(),
      CLICK_ELSEWHERE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiActionMenuWidget" as const,
  initial: "closed",
  context: {
    itemStatus: "idle",
    runs: 0,
    aborts: 0,
    errorText: "",
    focus: "initial",
  },
  states: {
    closed: {
      on: {
        OPEN_CLICK: ({ context }) => ({
          target: "open",
          context: { ...context, itemStatus: "idle", errorText: "", focus: "menu" },
        }),
      },
    },
    open: {
      initial: "ready",
      on: {
        ESCAPE: ({ context }) => ({
          target: "closed",
          context: {
            ...context,
            itemStatus: "idle",
            aborts: context.aborts + (context.itemStatus === "pending" ? 1 : 0),
            errorText: "",
            focus: "trigger",
          },
        }),
        CLICK_ELSEWHERE: ({ context }) => ({
          target: "closed",
          context: {
            ...context,
            itemStatus: "idle",
            aborts: context.aborts + (context.itemStatus === "pending" ? 1 : 0),
            errorText: "",
            focus: "elsewhere",
          },
        }),
      },
      states: {
        ready: {
          on: {
            ACTIVATE_SYNC: ({ context }) => ({
              target: "#jokiActionMenuWidget.closed",
              context: {
                ...context,
                itemStatus: "idle",
                runs: context.runs + 1,
                errorText: "",
                focus: "trigger",
              },
            }),
            ACTIVATE_ASYNC: ({ context }) => ({
              target: "pending",
              context: {
                ...context,
                itemStatus: "pending",
                runs: context.runs + 1,
                errorText: "",
                focus: "menu",
              },
            }),
          },
        },
        pending: {
          on: {
            REPRESS_PENDING: () => ({}),
            RESOLVE: ({ context }) => ({
              target: "#jokiActionMenuWidget.closed",
              context: {
                ...context,
                itemStatus: "idle",
                errorText: "",
                focus: "trigger",
              },
            }),
            REJECT: ({ context }) => ({
              target: "ready",
              context: {
                ...context,
                itemStatus: "failed",
                errorText: "boom",
                focus: "menu",
              },
            }),
          },
        },
      },
    },
  },
});
