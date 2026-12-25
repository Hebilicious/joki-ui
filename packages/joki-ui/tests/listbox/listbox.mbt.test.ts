import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ToppingsListbox from "./fixtures/ToppingsListbox.vue";
import type { ToppingItem } from "./fixtures/toppings.ts";
import {
  LISTBOX_PRESETS,
  MULTI_ITEMS,
  multiListboxModel,
  singleListboxModel,
  singleTabStop,
  type ListboxPreset,
  type OptionValue,
} from "./listbox.model.ts";

interface SingleObservation {
  readonly focused: boolean;
  readonly selected: string | null;
  readonly highlighted: string | null;
  readonly tabStop: string | null;
}

function valueOfOption(el: Element | null, items: readonly ToppingItem[]): string | null {
  if (el === null) return null;
  const label = (el.textContent ?? "").replace("✓", "").trim();
  return items.find((item) => item.label === label)?.value ?? null;
}

function createSingleSut() {
  return createSut(singleListboxModel, {
    create: () => {
      const preset = shallowRef<ListboxPreset>("full");
      const chosen = shallowRef<string | null>("cheese");
      const view = render(
        withProps(ToppingsListbox, () => ({
          items: LISTBOX_PRESETS[preset.value],
          initial: chosen.value,
          controlled: true,
          onChange: (next: unknown) => {
            chosen.value = next as string | null;
          },
        })),
      );

      const optionByValue = (value: OptionValue): HTMLElement | null => {
        const item = LISTBOX_PRESETS[preset.value].find((entry) => entry.value === value);
        if (item === undefined) return null;
        return screen.queryByRole("option", { name: item.label });
      };

      return {
        events: {
          FOCUS_STOP: async () => {
            screen.getByRole("listbox", { name: "Toppings" }).focus();
          },
          ARROW_DOWN: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          ARROW_UP: async () => {
            await userEvent.keyboard("{ArrowUp}");
          },
          HOME: async () => {
            await userEvent.keyboard("{Home}");
          },
          END: async () => {
            await userEvent.keyboard("{End}");
          },
          CLICK: async ({ value }) => {
            const el = optionByValue(value);
            if (el !== null) await userEvent.click(el, { force: true });
          },
          BLUR: async () => {
            screen.getByRole("button", { name: "Before" }).focus();
          },
          MODEL_SET: async ({ value }) => {
            chosen.value = value;
            await nextTick();
          },
          OPTIONS_CHANGED: async ({ preset: nextPreset }) => {
            preset.value = nextPreset;
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): SingleObservation => {
          const items = LISTBOX_PRESETS[preset.value];
          const box = screen.getByRole("listbox", { name: "Toppings" });
          const highlightedEl = box.querySelector<HTMLElement>('[role="option"][data-highlighted]');
          const stopEl = box.querySelector<HTMLElement>('[role="option"][tabindex="0"]');
          return {
            focused: box.contains(document.activeElement),
            selected: chosen.value,
            highlighted: valueOfOption(highlightedEl, items),
            tabStop: valueOfOption(stopEl, items),
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): SingleObservation => {
      const ctx = snapshot.context;
      return {
        focused: snapshot.matches("focused") && ctx.highlighted !== null,
        selected: ctx.selected,
        highlighted: snapshot.matches("focused") ? ctx.highlighted : null,
        tabStop: singleTabStop(ctx),
      };
    },
  });
}

interface MultiObservation {
  readonly selected: readonly string[];
  readonly highlighted: string | null;
}

function createMultiSut() {
  return createSut(multiListboxModel, {
    create: () => {
      const chosen = shallowRef<readonly string[]>([]);
      const view = render(
        withProps(ToppingsListbox, () => ({
          items: MULTI_ITEMS,
          multiple: true,
          initial: chosen.value,
          controlled: true,
          onChange: (next: unknown) => {
            chosen.value = [...(next as readonly string[])];
          },
        })),
      );

      const optionByValue = (value: OptionValue): HTMLElement => {
        const item = MULTI_ITEMS.find((entry) => entry.value === value)!;
        return screen.getByRole("option", { name: item.label });
      };

      return {
        events: {
          CLICK: async ({ value }) => {
            await userEvent.click(optionByValue(value), { force: true });
          },
          SHIFT_CLICK: async ({ value }) => {
            await userEvent.keyboard("{Shift>}");
            await userEvent.click(optionByValue(value), { force: true });
            await userEvent.keyboard("{/Shift}");
          },
          ARROW_DOWN: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          SHIFT_ARROW_DOWN: async () => {
            await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
          },
          SHIFT_ARROW_UP: async () => {
            await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
          },
          SPACE: async () => {
            await userEvent.keyboard(" ");
          },
          CTRL_A: async () => {
            await userEvent.keyboard("{Control>}a{/Control}");
          },
          MODEL_SET: async ({ values }) => {
            chosen.value = [...values];
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): MultiObservation => {
          const box = screen.getByRole("listbox", { name: "Toppings" });
          const highlightedEl = box.querySelector<HTMLElement>('[role="option"][data-highlighted]');
          return {
            selected: [...chosen.value].sort(),
            highlighted: valueOfOption(highlightedEl, MULTI_ITEMS),
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): MultiObservation => ({
      selected: [...snapshot.context.selected].sort(),
      highlighted: snapshot.matches("focused") ? snapshot.context.highlighted : null,
    }),
  });
}

describe("JokiListbox model-based tests", () => {
  test("single listbox stays consistent across focus, navigation, blur, controlled v-model, and dynamic options", async () => {
    const { coverage } = await testPaths(singleListboxModel, {
      samples: 1,
      events: {
        CLICK: [
          { case: "garlic", generate: fc.constant({ value: "garlic" as const }) },
          { case: "olive", generate: fc.constant({ value: "olive" as const }) },
        ],
        MODEL_SET: [
          { case: "onion", generate: fc.constant({ value: "onion" as const }) },
          { case: "none", generate: fc.constant({ value: null }) },
        ],
        OPTIONS_CHANGED: [
          { case: "trimmed", generate: fc.constant({ preset: "trimmed" as const }) },
          { case: "full", generate: fc.constant({ preset: "full" as const }) },
        ],
      },
      cover: {
        requirements: {
          "external v-model while idle moves tab stop to newly selected option": [
            ({ event, snapshots }) => event.type === "MODEL_SET" && event.value === "onion" && snapshots[0]!.matches("idle"),
            ({ event, snapshots }) => event.type === "FOCUS_STOP" && snapshots.at(-1)!.context.highlighted === "onion",
          ],
          "blur preserves remembered stop and refocus lands back on it": [
            ({ event }) => event.type === "CLICK" && event.value === "garlic",
            ({ event }) => event.type === "BLUR",
            ({ event, snapshots }) => event.type === "FOCUS_STOP" && snapshots.at(-1)!.context.highlighted === "garlic",
          ],
          "removing focused option recovers highlight to first enabled option": [
            ({ event }) => event.type === "CLICK" && event.value === "garlic",
            ({ event, snapshots }) =>
              event.type === "OPTIONS_CHANGED" &&
              event.preset === "trimmed" &&
              snapshots.at(-1)!.context.highlighted === "basil",
          ],
          "stepping down from a clicked disabled option lands on Onion": [
            ({ event }) => event.type === "CLICK" && event.value === "olive",
            ({ event, snapshots }) => event.type === "ARROW_DOWN" && snapshots.at(-1)!.context.highlighted === "onion",
          ],
        },
      },
      sut: createSingleSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("multiple listbox stays consistent across toggle, Shift ranges, Ctrl+A, and external v-model reset", async () => {
    const { coverage } = await testPaths(multiListboxModel, {
      samples: 1,
      events: {
        CLICK: [
          { case: "cheese", generate: fc.constant({ value: "cheese" as const }) },
          { case: "onion", generate: fc.constant({ value: "onion" as const }) },
        ],
        SHIFT_CLICK: [{ case: "onion", generate: fc.constant({ value: "onion" as const }) }],
        MODEL_SET: [{ case: "garlic", generate: fc.constant({ values: ["garlic"] as const }) }],
      },
      cover: {
        requirements: {
          "Shift+Click extends range from anchor and skips disabled Olive": [
            ({ event }) => event.type === "CLICK" && event.value === "cheese",
            ({ event, snapshots }) =>
              event.type === "SHIFT_CLICK" &&
              event.value === "onion" &&
              snapshots.at(-1)!.context.selected.includes("garlic") &&
              !snapshots.at(-1)!.context.selected.includes("olive"),
          ],
          "Shift+ArrowDown extends then Shift+ArrowUp contracts": [
            ({ event }) => event.type === "CLICK" && event.value === "cheese",
            ({ event }) => event.type === "SHIFT_ARROW_DOWN",
            ({ event }) => event.type === "SHIFT_ARROW_UP",
          ],
          "Ctrl+A selects all enabled then clears": [
            ({ event }) => event.type === "CLICK" && event.value === "cheese",
            ({ event }) => event.type === "CTRL_A",
            ({ event, snapshots }) => event.type === "CTRL_A" && snapshots.at(-1)!.context.selected.length === 0,
          ],
          "external v-model update clears range anchor": [
            ({ event }) => event.type === "CLICK" && event.value === "cheese",
            ({ event, snapshots }) => event.type === "MODEL_SET" && snapshots.at(-1)!.context.anchor === null,
          ],
        },
      },
      sut: createMultiSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random single-listbox interleavings match the model", async () => {
    const { coverage } = await propertyTest(singleListboxModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        FOCUS_STOP: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        HOME: { generate: fc.constant({}), offModel: "unsendable" },
        END: { generate: fc.constant({}), offModel: "unsendable" },
        CLICK: {
          generate: fc.record({
            value: fc.constantFrom<OptionValue>("basil", "cheese", "garlic", "olive", "onion"),
          }),
          offModel: "unsendable",
        },
        BLUR: { generate: fc.constant({}), offModel: "unsendable" },
        MODEL_SET: {
          generate: fc.record({
            value: fc.constantFrom<OptionValue | null>("basil", "cheese", "onion", null),
          }),
        },
        OPTIONS_CHANGED: {
          generate: fc.record({
            preset: fc.constantFrom<ListboxPreset>("full", "trimmed"),
          }),
        },
      },
      sut: createSingleSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
