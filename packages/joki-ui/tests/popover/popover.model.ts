import { setup, types } from "xstate";

export interface PopoverModelContext {
  readonly focus: "inside" | "trigger" | "elsewhere" | "initial";
}

/**
 * Behavioral specification for a rendered `<JokiPopover>` with controlled `v-model:open`.
 *
 * Exercises `focus-machine.ts` and `use-joki-popover.ts` through the real widget:
 * - Trigger click or controlled `v-model:open = true` opens the panel and moves focus to its first
 *   focusable control ("Copy link").
 * - Escape, trigger toggle, or controlled `v-model:open = false` while focus is inside closes the
 *   panel and returns focus to the trigger.
 * - Clicking "Elsewhere" dismisses the panel and leaves focus on "Elsewhere" rather than pulling
 *   focus back to the trigger.
 * - Opening and immediately closing via `v-model:open` before render settles cancels the pending
 *   focus transfer (`focusMachine`'s `waiting --CLOSE--> idle` transition).
 */
export const popoverModel = setup({
  schemas: {
    context: types<PopoverModelContext>(),
    events: {
      TRIGGER_CLICK: types<{}>(),
      MODEL_OPEN: types<{}>(),
      MODEL_CLOSE: types<{}>(),
      MODEL_OPEN_THEN_CLOSE_SYNC: types<{}>(),
      ESCAPE: types<{}>(),
      CLICK_INSIDE: types<{}>(),
      CLICK_ELSEWHERE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiPopoverWidget" as const,
  initial: "closed",
  context: { focus: "initial" },
  states: {
    closed: {
      on: {
        TRIGGER_CLICK: () => ({ target: "open", context: { focus: "inside" as const } }),
        MODEL_OPEN: () => ({ target: "open", context: { focus: "inside" as const } }),
        MODEL_OPEN_THEN_CLOSE_SYNC: ({ context }) => ({ context }),
      },
    },
    open: {
      on: {
        TRIGGER_CLICK: () => ({ target: "closed", context: { focus: "trigger" as const } }),
        MODEL_CLOSE: () => ({ target: "closed", context: { focus: "trigger" as const } }),
        ESCAPE: () => ({ target: "closed", context: { focus: "trigger" as const } }),
        CLICK_INSIDE: () => ({ context: { focus: "inside" as const } }),
        CLICK_ELSEWHERE: () => ({ target: "closed", context: { focus: "elsewhere" as const } }),
      },
    },
  },
});
