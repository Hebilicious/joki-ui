import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import type { TabsActivation } from "../../src/tabs/use-joki-tabs.js";
import ControlledTabs from "./fixtures/ControlledTabs.vue";
import { tabsModel, type EnabledTab } from "./tabs.model.ts";

interface TabsObservation {
  readonly state: "outside" | "focused";
  readonly selectedTab: string | null;
  readonly shownPanel: string | null;
  readonly tabStops: readonly string[];
  readonly focusedTab: string | null;
}

function createTabsSut(activation: TabsActivation) {
  return createSut(tabsModel, {
    create: () => {
      const model = shallowRef<string | undefined>("npm");
      const view = render(
        withProps(ControlledTabs, () => ({
          activation,
          modelValue: model.value,
          "onUpdate:modelValue": (next: string | undefined) => {
            model.value = next;
          },
        })),
      );

      const tabEl = (name: string) => screen.getByRole("tab", { name });
      const outsideEl = () => screen.getByRole("button", { name: "Outside" });

      return {
        events: {
          FOCUS_TAB: async ({ value }) => {
            tabEl(value).focus();
            await nextTick();
          },
          CLICK_TAB: async ({ value }) => {
            await userEvent.click(tabEl(value));
          },
          ARROW_NEXT: async () => {
            await userEvent.keyboard("{ArrowRight}");
          },
          ARROW_PREV: async () => {
            await userEvent.keyboard("{ArrowLeft}");
          },
          HOME: async () => {
            await userEvent.keyboard("{Home}");
          },
          END: async () => {
            await userEvent.keyboard("{End}");
          },
          ENTER_SELECT: async () => {
            await userEvent.keyboard("{Enter}");
          },
          LEAVE: async () => {
            outsideEl().focus();
            await nextTick();
          },
          MODEL_SET: async ({ value }) => {
            model.value = value;
            await nextTick();
          },
          MODEL_SET_UNKNOWN: async ({ value }) => {
            model.value = value;
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): TabsObservation => {
          const tabs = [...view.container.querySelectorAll<HTMLElement>('[role="tab"]')];
          const selected = tabs.find((el) => el.getAttribute("aria-selected") === "true");
          const tabStops = tabs.filter((el) => el.tabIndex === 0).map((el) => el.dataset.value ?? "");
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const focused = tabs.includes(active as HTMLElement) ? (active?.dataset.value ?? null) : null;
          const shownPanelEl = screen.getByRole("tabpanel");
          const shownPanelTabId = shownPanelEl.getAttribute("aria-labelledby");
          const shownPanelOwner = tabs.find((el) => el.id === shownPanelTabId)?.dataset.value ?? null;
          return {
            state: focused !== null ? "focused" : "outside",
            selectedTab: selected?.dataset.value ?? null,
            shownPanel: shownPanelOwner,
            tabStops,
            focusedTab: focused,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): TabsObservation => {
      const { chosen, focused } = snapshot.context;
      const inList = snapshot.matches("focused");
      return {
        state: inList ? "focused" : "outside",
        selectedTab: chosen,
        shownPanel: chosen,
        tabStops: [inList && focused !== undefined ? focused : chosen],
        focusedTab: inList ? (focused ?? null) : null,
      };
    },
  });
}

describe("JokiTabs model-based tests", () => {
  test("manual activation: covers focus/selection divergence, tab-stop handoff on leave, and controlled v-model updates", async () => {
    const { coverage } = await testPaths(tabsModel, {
      input: { activation: "manual" },
      samples: 1,
      events: {
        FOCUS_TAB: [
          { case: "npm", generate: fc.constant({ value: "npm" as const }) },
          { case: "yarn", generate: fc.constant({ value: "yarn" as const }) },
        ],
        CLICK_TAB: [{ case: "bun", generate: fc.constant({ value: "bun" as const }) }],
        MODEL_SET: [
          { case: "yarn", generate: fc.constant({ value: "yarn" as const }) },
          { case: "bun", generate: fc.constant({ value: "bun" as const }) },
        ],
      },
      cover: {
        requirements: {
          "focus moves without selecting, external v-model changes selection, leave snaps tabstop to selection": [
            ({ event }) => event.type === "FOCUS_TAB" && event.value === "npm",
            ({ event }) => event.type === "ARROW_NEXT",
            ({ event, snapshots }) =>
              event.type === "MODEL_SET" &&
              event.value === "bun" &&
              snapshots.at(-1)!.context.focused === "yarn" &&
              snapshots.at(-1)!.context.chosen === "bun",
            ({ event }) => event.type === "LEAVE",
          ],
          "navigate across Home, End, ArrowPrev and commit with Enter": [
            ({ event }) => event.type === "END",
            ({ event }) => event.type === "ARROW_PREV",
            ({ event }) => event.type === "HOME",
            ({ event }) => event.type === "ENTER_SELECT",
          ],
          "click selects and focuses from outside": ({ event, snapshots }) =>
            event.type === "CLICK_TAB" && snapshots[0]!.matches("outside"),
        },
      },
      sut: createTabsSut("manual"),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("ignores unknown controlled v-model values and Leave while already outside", async () => {
    await testPaths(tabsModel, {
      input: { activation: "manual" },
      serializeState: (snapshot) => JSON.stringify(snapshot.value),
      cases: {
        FOCUS_TAB: [{ value: "npm" }],
        CLICK_TAB: [{ value: "yarn" }],
        MODEL_SET: [{ value: "bun" }],
        MODEL_SET_UNKNOWN: [{ value: "deno" }],
      },
      checkUnhandled: {
        MODEL_SET_UNKNOWN: true,
        LEAVE: true,
      },
      sut: createTabsSut("manual"),
    });
  });

  test("automatic activation: arrow navigation selects immediately alongside focus", async () => {
    const { coverage } = await testPaths(tabsModel, {
      input: { activation: "automatic" },
      samples: 1,
      events: {
        FOCUS_TAB: [{ case: "npm", generate: fc.constant({ value: "npm" as const }) }],
        CLICK_TAB: [{ case: "bun", generate: fc.constant({ value: "bun" as const }) }],
        MODEL_SET: [{ case: "yarn", generate: fc.constant({ value: "yarn" as const }) }],
      },
      cover: {
        requirements: {
          "arrow right skips disabled pnpm and selects yarn": [
            ({ event }) => event.type === "FOCUS_TAB",
            ({ event, snapshots }) => event.type === "ARROW_NEXT" && snapshots.at(-1)!.context.chosen === "yarn",
          ],
          "Home, End, ArrowPrev wrap and select": [
            ({ event }) => event.type === "END",
            ({ event }) => event.type === "ARROW_PREV",
            ({ event }) => event.type === "HOME",
          ],
          "leave preserves selection": ({ event }) => event.type === "LEAVE",
          "enter and click and model set": ({ event }) => event.type === "ENTER_SELECT",
          "external v-model updates selection": ({ event }) => event.type === "MODEL_SET",
          "click selects tab": ({ event }) => event.type === "CLICK_TAB",
        },
      },
      sut: createTabsSut("automatic"),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of focus, roving keys, clicks, leaves, and controlled v-model updates match the model", async () => {
    const { coverage } = await propertyTest(tabsModel, {
      input: { activation: "manual" },
      seed: 2026,
      numRuns: 20,
      maxCommands: 12,
      events: {
        FOCUS_TAB: fc.record({ value: fc.constantFrom<EnabledTab>("npm", "yarn", "bun") }),
        CLICK_TAB: fc.record({ value: fc.constantFrom<EnabledTab>("npm", "yarn", "bun") }),
        ARROW_NEXT: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_PREV: { generate: fc.constant({}), offModel: "unsendable" },
        HOME: { generate: fc.constant({}), offModel: "unsendable" },
        END: { generate: fc.constant({}), offModel: "unsendable" },
        ENTER_SELECT: { generate: fc.constant({}), offModel: "unsendable" },
        LEAVE: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_SET: fc.record({ value: fc.constantFrom<EnabledTab>("npm", "yarn", "bun") }),
        MODEL_SET_UNKNOWN: { generate: fc.constant({ value: "deno" as const }), offModel: "ignored" },
      },
      sut: createTabsSut("manual"),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
