import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledSegmented from "./fixtures/ControlledSegmented.vue";
import { segmentedModel, type EnabledSegment } from "./segmented-control.model.ts";

interface SegmentedObservation {
  readonly state: "outside" | "focused";
  readonly checkedItem: string | null;
  readonly tabStops: readonly string[];
  readonly focusedItem: string | null;
  readonly indicatorState: string | null;
  readonly indicatorDirection: string | null;
  readonly hasIndicatorWidth: boolean;
}

const NAMES: Readonly<Record<EnabledSegment, string>> = {
  list: "List",
  grid: "Grid",
  calendar: "Calendar",
};

function createSegmentedSut(readonly: boolean) {
  return createSut(segmentedModel, {
    create: () => {
      const model = shallowRef<string | null>(null);
      const view = render(
        withProps(ControlledSegmented, () => ({
          readonly,
          modelValue: model.value,
          "onUpdate:modelValue": (next: string | null) => {
            model.value = next;
          },
        })),
      );

      const itemEl = (value: EnabledSegment) => screen.getByRole("radio", { name: NAMES[value] });
      const outsideEl = () => screen.getByRole("button", { name: "Outside" });

      return {
        events: {
          FOCUS_ITEM: async ({ value }) => {
            itemEl(value).focus();
            await nextTick();
          },
          CLICK_ITEM: async ({ value }) => {
            await userEvent.click(itemEl(value));
          },
          ARROW_RIGHT: async () => {
            await userEvent.keyboard("{ArrowRight}");
          },
          ARROW_LEFT: async () => {
            await userEvent.keyboard("{ArrowLeft}");
          },
          ARROW_DOWN: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          ARROW_UP: async () => {
            await userEvent.keyboard("{ArrowUp}");
          },
          SPACE: async () => {
            await userEvent.keyboard(" ");
          },
          LEAVE: async () => {
            outsideEl().focus();
            await nextTick();
          },
          MODEL_SET: async ({ value }) => {
            model.value = value;
            await nextTick();
          },
          MODEL_CLEAR: async () => {
            model.value = null;
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await Promise.resolve();
          await nextTick();
        },
        read: (): SegmentedObservation => {
          const radios = [...view.container.querySelectorAll<HTMLElement>('[role="radio"]')];
          const checked = radios.find((el) => el.getAttribute("aria-checked") === "true");
          const tabStops = radios
            .filter((el) => !el.matches(":disabled") && el.tabIndex === 0)
            .map((el) => el.dataset.value ?? "");
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const focused = radios.includes(active as HTMLElement) ? (active?.dataset.value ?? null) : null;
          const ind = view.container.querySelector<HTMLElement>(".indicator")!;
          return {
            state: focused !== null ? "focused" : "outside",
            checkedItem: checked?.dataset.value ?? null,
            tabStops,
            focusedItem: focused,
            indicatorState: ind.getAttribute("data-state"),
            indicatorDirection: ind.getAttribute("data-activation-direction"),
            hasIndicatorWidth: ind.style.getPropertyValue("--joki-indicator-width") !== "",
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): SegmentedObservation => {
      const { chosen, focused, direction } = snapshot.context;
      const inGroup = snapshot.matches("focused");
      return {
        state: inGroup ? "focused" : "outside",
        checkedItem: chosen,
        tabStops: [inGroup && focused !== undefined ? focused : (chosen ?? "list")],
        focusedItem: inGroup ? (focused ?? null) : null,
        indicatorState: chosen !== null ? "visible" : "hidden",
        indicatorDirection: direction,
        hasIndicatorWidth: chosen !== null,
      };
    },
  });
}

describe("JokiSegmentedControl model-based tests", () => {
  test("covers selection, indicator visibility/direction, disabled skip, arrows, Space, leave, and v-model updates", async () => {
    const { coverage } = await testPaths(segmentedModel, {
      input: { readonly: false },
      samples: 1,
      events: {
        FOCUS_ITEM: [{ case: "list", generate: fc.constant({ value: "list" as const }) }],
        CLICK_ITEM: [{ case: "calendar", generate: fc.constant({ value: "calendar" as const }) }],
        MODEL_SET: [{ case: "grid", generate: fc.constant({ value: "grid" as const }) }],
      },
      cover: {
        requirements: {
          "focus unchecked, Space selects without direction, arrows move right/down/left/up skipping disabled board": [
            ({ event }) => event.type === "FOCUS_ITEM",
            ({ event, snapshots }) => event.type === "SPACE" && snapshots.at(-1)!.context.chosen === "list",
            ({ event, snapshots }) =>
              event.type === "ARROW_RIGHT" && snapshots.at(-1)!.context.direction === "right",
            ({ event, snapshots }) =>
              event.type === "ARROW_DOWN" && snapshots.at(-1)!.context.chosen === "calendar",
            ({ event, snapshots }) =>
              event.type === "ARROW_LEFT" && snapshots.at(-1)!.context.direction === "left",
            ({ event }) => event.type === "ARROW_UP",
          ],
          "click from outside, v-model set/clear hide and show indicator, leave resets tabstop": [
            ({ event }) => event.type === "CLICK_ITEM",
            ({ event }) => event.type === "LEAVE",
            ({ event }) => event.type === "MODEL_SET",
            ({ event, snapshots }) => event.type === "MODEL_CLEAR" && snapshots.at(-1)!.context.chosen === null,
          ],
        },
      },
      sut: createSegmentedSut(false),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of focus, clicks, arrows, Space, leave and v-model match the model", async () => {
    const { coverage } = await propertyTest(segmentedModel, {
      input: { readonly: false },
      seed: 2026,
      numRuns: 18,
      maxCommands: 10,
      events: {
        FOCUS_ITEM: fc.record({ value: fc.constantFrom<EnabledSegment>("list", "grid", "calendar") }),
        CLICK_ITEM: fc.record({ value: fc.constantFrom<EnabledSegment>("list", "grid", "calendar") }),
        ARROW_RIGHT: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_LEFT: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        SPACE: { generate: fc.constant({}), offModel: "unsendable" },
        LEAVE: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_SET: fc.record({ value: fc.constantFrom<EnabledSegment>("list", "grid", "calendar") }),
        MODEL_CLEAR: fc.constant({}),
      },
      sut: createSegmentedSut(false),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
