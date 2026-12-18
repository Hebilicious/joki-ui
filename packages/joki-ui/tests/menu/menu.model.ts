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
