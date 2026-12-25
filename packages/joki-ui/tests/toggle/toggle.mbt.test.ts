import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledToggleGroup from "./fixtures/ControlledToggleGroup.vue";
import {
  ALL_TOGGLES,
  toggleGroupModel,
  type EnabledToggleKey,
  type ToggleGroupModelInput,
  type ToggleKey,
} from "./toggle.model.ts";

interface ToggleGroupObservation {
  readonly state: "outside" | "focused";
  readonly pressedItems: readonly string[];
  readonly tabStops: readonly string[];
  readonly focusedItem: string | null;
}

const NAMES: Readonly<Record<ToggleKey, string>> = {
  bold: "Bold",
  italic: "Italic",
  strike: "Strikethrough",
  underline: "Underline",
};

const KEY_BY_NAME: Readonly<Record<string, ToggleKey>> = {
  Bold: "bold",
  Italic: "italic",
  Strikethrough: "strike",
  Underline: "underline",
};

function keyOfElement(el: Element): ToggleKey | undefined {
  return KEY_BY_NAME[el.textContent?.trim() ?? ""];
}

function createToggleGroupSut(input: ToggleGroupModelInput) {
  return createSut(toggleGroupModel, {
    create: () => {
      const model = shallowRef<string[]>([]);
      const view = render(
        withProps(ControlledToggleGroup, () => ({
          multiple: input.multiple,
          deselectable: input.deselectable,
          loop: input.loop,
          modelValue: model.value,
          "onUpdate:modelValue": (next: string[]) => {
            model.value = next;
          },
        })),
      );

      const itemEl = (key: ToggleKey) => screen.getByRole("button", { name: NAMES[key] });
      const outsideEl = () => screen.getByRole("button", { name: "Outside" });

      return {
        events: {
          FOCUS_ITEM: async ({ value }) => {
            itemEl(value).focus();
            await nextTick();
          },
          CLICK_ITEM: async ({ value }) => {
            await userEvent.click(itemEl(value), value === "strike" ? { force: true } : undefined);
          },
          ARROW_RIGHT: async () => {
            await userEvent.keyboard("{ArrowRight}");
          },
          ARROW_LEFT: async () => {
            await userEvent.keyboard("{ArrowLeft}");
          },
          HOME: async () => {
            await userEvent.keyboard("{Home}");
          },
          END: async () => {
            await userEvent.keyboard("{End}");
          },
          SPACE: async () => {
            await userEvent.keyboard(" ");
          },
          ENTER: async () => {
            await userEvent.keyboard("{Enter}");
          },
          LEAVE: async () => {
            outsideEl().focus();
            await nextTick();
          },
          MODEL_SET: async ({ value }) => {
            model.value = [...value];
            await nextTick();
          },
          MODEL_CLEAR: async () => {
            model.value = [];
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): ToggleGroupObservation => {
          const groupEl = view.container.querySelector('[role="group"]')!;
          const toggles = [...groupEl.querySelectorAll<HTMLElement>("[aria-pressed]")];
          const pressedItems = toggles
            .filter((el) => el.getAttribute("aria-pressed") === "true")
            .map((el) => keyOfElement(el) ?? "");
          const tabStops = toggles
            .filter((el) => el.tabIndex === 0)
            .map((el) => keyOfElement(el) ?? "");
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const focused = active !== null && toggles.includes(active) ? (keyOfElement(active) ?? null) : null;
          return {
            state: focused !== null ? "focused" : "outside",
            pressedItems,
            tabStops,
            focusedItem: focused,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): ToggleGroupObservation => {
      const { pressed, focused, remembered } = snapshot.context;
      const inGroup = snapshot.matches("focused");
      const preferred = pressed.find((key) => key !== "strike");
      const stop = remembered ?? preferred ?? ALL_TOGGLES[0];
      return {
        state: inGroup ? "focused" : "outside",
        pressedItems: [...pressed],
        tabStops: [stop],
        focusedItem: inGroup ? (focused ?? null) : null,
      };
    },
  });
}

describe("JokiToggleGroup model-based tests", () => {
  test("single deselectable mode: covers arrows, disabled focusability, Home/End, Space/Enter, Tab memory, and v-model", async () => {
    const input: ToggleGroupModelInput = { multiple: false, deselectable: true, loop: true };
    const { coverage } = await testPaths(toggleGroupModel, {
      input,
      samples: 1,
      events: {
        FOCUS_ITEM: [{ case: "bold", generate: fc.constant({ value: "bold" as const }) }],
        CLICK_ITEM: [
          { case: "italic", generate: fc.constant({ value: "italic" as const }) },
          { case: "strike", generate: fc.constant({ value: "strike" as const }) },
        ],
        MODEL_SET: [{ case: "underline", generate: fc.constant({ value: ["underline"] as const }) }],
      },
      cover: {
        requirements: {
          "roving arrows visit disabled strike without pressing, Home/End jump, Space/Enter toggle": [
            ({ event }) => event.type === "FOCUS_ITEM",
            ({ event }) => event.type === "ARROW_RIGHT",
            ({ event, snapshots }) => event.type === "ARROW_RIGHT" && snapshots.at(-1)!.context.focused === "strike",
            ({ event, snapshots }) => event.type === "SPACE" && snapshots.at(-1)!.context.pressed.length === 0,
            ({ event }) => event.type === "END",
            ({ event, snapshots }) => event.type === "ENTER" && snapshots.at(-1)!.context.pressed[0] === "underline",
            ({ event }) => event.type === "HOME",
            ({ event }) => event.type === "ARROW_LEFT",
          ],
          "leave preserves remembered tab stop while v-model updates": [
            ({ event }) => event.type === "CLICK_ITEM" && event.value === "italic",
            ({ event }) => event.type === "LEAVE",
            ({ event }) => event.type === "MODEL_SET",
            ({ event }) => event.type === "MODEL_CLEAR",
          ],
        },
      },
      sut: createToggleGroupSut(input),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("single non-deselectable mode prevents unpressing the active toggle", async () => {
    const input: ToggleGroupModelInput = { multiple: false, deselectable: false, loop: true };
    const { coverage } = await propertyTest(toggleGroupModel, {
      input,
      seed: 2027,
      numRuns: 14,
      maxCommands: 10,
      events: {
        FOCUS_ITEM: fc.record({ value: fc.constantFrom<ToggleKey>("bold", "italic", "strike", "underline") }),
        CLICK_ITEM: fc.record({ value: fc.constantFrom<ToggleKey>("bold", "italic", "strike", "underline") }),
        ARROW_RIGHT: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_LEFT: { generate: fc.constant({}), offModel: "unsendable" },
        HOME: { generate: fc.constant({}), offModel: "unsendable" },
        END: { generate: fc.constant({}), offModel: "unsendable" },
        SPACE: { generate: fc.constant({}), offModel: "unsendable" },
        ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        LEAVE: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_SET: fc.record({ value: fc.constantFrom<readonly EnabledToggleKey[]>(["bold"], ["italic"], ["underline"]) }),
        MODEL_CLEAR: fc.constant({}),
      },
      sut: createToggleGroupSut(input),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("multiple mode random interleavings keep pressed values ordered and remembered tab stop intact", async () => {
    const input: ToggleGroupModelInput = { multiple: true, deselectable: false, loop: true };
    const { coverage } = await propertyTest(toggleGroupModel, {
      input,
      seed: 2028,
      numRuns: 16,
      maxCommands: 12,
      events: {
        FOCUS_ITEM: fc.record({ value: fc.constantFrom<ToggleKey>("bold", "italic", "strike", "underline") }),
        CLICK_ITEM: fc.record({ value: fc.constantFrom<ToggleKey>("bold", "italic", "strike", "underline") }),
        ARROW_RIGHT: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_LEFT: { generate: fc.constant({}), offModel: "unsendable" },
        HOME: { generate: fc.constant({}), offModel: "unsendable" },
        END: { generate: fc.constant({}), offModel: "unsendable" },
        SPACE: { generate: fc.constant({}), offModel: "unsendable" },
        ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        LEAVE: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_SET: fc.record({
          value: fc.constantFrom<readonly EnabledToggleKey[]>(["bold"], ["italic", "underline"], ["bold", "underline"]),
        }),
        MODEL_CLEAR: fc.constant({}),
      },
      sut: createToggleGroupSut(input),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
