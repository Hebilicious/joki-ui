import { setup, types } from "xstate";

import { moveIndex, type RovingStep } from "../../src/shared/roving-focus.js";
import type { TabsActivation } from "../../src/tabs/use-joki-tabs.js";

export const ENABLED_TABS = ["npm", "yarn", "bun"] as const;
export type EnabledTab = (typeof ENABLED_TABS)[number];

function stepTab(current: EnabledTab, step: RovingStep): EnabledTab {
  const index = ENABLED_TABS.indexOf(current);
  return ENABLED_TABS[moveIndex(index, step, ENABLED_TABS.length, true)]!;
}

export interface TabsModelInput {
  readonly activation: TabsActivation;
}

export interface TabsModelContext {
  readonly activation: TabsActivation;
  readonly chosen: EnabledTab;
  readonly focused: EnabledTab | undefined;
}

/**
 * Behavioral specification for a rendered `<JokiTabs>` with controlled `v-model` and a disabled tab (`pnpm`).
 *
 * Models the post-mount contract:
 * - While focus is inside the tablist (`focused`), the single tab stop (`tabindex="0"`) tracks the focused
 *   tab even when manual activation or an external `v-model` change selects another tab.
 * - When focus leaves the tablist (`LEAVE`), the tab stop returns to the selected tab.
 * - Arrow keys, Home, and End skip the disabled `pnpm` tab and wrap around (`loop: true`).
 * - External `v-model` updates to a known tab update selection; unknown values (`"deno"`) are ignored.
 */
export const tabsModel = setup({
  schemas: {
    input: types<TabsModelInput>(),
    context: types<TabsModelContext>(),
    events: {
      FOCUS_TAB: types<{ value: EnabledTab }>(),
      CLICK_TAB: types<{ value: EnabledTab }>(),
      ARROW_NEXT: types<{}>(),
      ARROW_PREV: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      ENTER_SELECT: types<{}>(),
      LEAVE: types<{}>(),
      MODEL_SET: types<{ value: EnabledTab }>(),
      MODEL_SET_UNKNOWN: types<{ value: "deno" }>(),
    },
  },
}).createMachine({
  id: "jokiTabsWidget" as const,
  initial: "outside",
  context: ({ input }) => ({ activation: input.activation, chosen: "npm", focused: undefined }),
  on: {
    FOCUS_TAB: ({ context, event }) => ({
      target: ".focused",
      context: { ...context, focused: event.value },
    }),
    CLICK_TAB: ({ context, event }) => ({
      target: ".focused",
      context: { ...context, chosen: event.value, focused: event.value },
    }),
    MODEL_SET: ({ context, event }) => ({
      context: { ...context, chosen: event.value },
    }),
  },
  states: {
    outside: {},
    focused: {
      on: {
        ARROW_NEXT: ({ context }) => {
          const next = stepTab(context.focused!, 1);
          return {
            context: {
              ...context,
              focused: next,
              chosen: context.activation === "automatic" ? next : context.chosen,
            },
          };
        },
        ARROW_PREV: ({ context }) => {
          const next = stepTab(context.focused!, -1);
          return {
            context: {
              ...context,
              focused: next,
              chosen: context.activation === "automatic" ? next : context.chosen,
            },
          };
        },
        HOME: ({ context }) => {
          const next = stepTab(context.focused!, "first");
          return {
            context: {
              ...context,
              focused: next,
              chosen: context.activation === "automatic" ? next : context.chosen,
            },
          };
        },
        END: ({ context }) => {
          const next = stepTab(context.focused!, "last");
          return {
            context: {
              ...context,
              focused: next,
              chosen: context.activation === "automatic" ? next : context.chosen,
            },
          };
        },
        ENTER_SELECT: ({ context }) => ({
          context: { ...context, chosen: context.focused! },
        }),
        LEAVE: ({ context }) => ({
          target: "outside",
          context: { ...context, focused: undefined },
        }),
      },
    },
  },
});
