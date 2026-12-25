import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledRadio from "./fixtures/ControlledRadio.vue";
import { radioModel, type EnabledRadio } from "./radio.model.ts";

interface RadioObservation {
  readonly state: "outside" | "focused";
  readonly checkedRadio: string | null;
  readonly checkedInput: string | null;
  readonly tabStops: readonly string[];
  readonly focusedRadio: string | null;
}

const NAMES: Readonly<Record<EnabledRadio, string>> = {
  free: "Free",
  pro: "Pro",
  enterprise: "Enterprise",
};

function createRadioSut(readonly: boolean) {
  return createSut(radioModel, {
    create: () => {
      const model = shallowRef<string | null>(null);
      const view = render(
        withProps(ControlledRadio, () => ({
          readonly,
          modelValue: model.value,
          "onUpdate:modelValue": (next: string | null) => {
            model.value = next;
          },
        })),
      );

      const radioEl = (value: EnabledRadio) => screen.getByRole("radio", { name: NAMES[value] });
      const outsideEl = () => screen.getByRole("button", { name: "Outside" });

      return {
        events: {
          FOCUS_RADIO: async ({ value }) => {
            radioEl(value).focus();
            await nextTick();
          },
          CLICK_RADIO: async ({ value }) => {
            await userEvent.click(radioEl(value));
          },
          ARROW_DOWN: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          ARROW_RIGHT: async () => {
            await userEvent.keyboard("{ArrowRight}");
          },
          ARROW_UP: async () => {
            await userEvent.keyboard("{ArrowUp}");
          },
          ARROW_LEFT: async () => {
            await userEvent.keyboard("{ArrowLeft}");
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
          await nextTick();
        },
        read: (): RadioObservation => {
          const radios = [...view.container.querySelectorAll<HTMLElement>('[role="radio"]')];
          const checked = radios.find((el) => el.getAttribute("aria-checked") === "true");
          const inputs = [...view.container.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
          const checkedInput = inputs.find((input) => input.checked)?.value ?? null;
          const tabStops = radios
            .filter((el) => !el.matches(":disabled") && el.tabIndex === 0)
            .map((el) => el.dataset.value ?? "");
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const focused = radios.includes(active as HTMLElement) ? (active?.dataset.value ?? null) : null;
          return {
            state: focused !== null ? "focused" : "outside",
            checkedRadio: checked?.dataset.value ?? null,
            checkedInput,
            tabStops,
            focusedRadio: focused,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): RadioObservation => {
      const { chosen, focused } = snapshot.context;
      const inGroup = snapshot.matches("focused");
      return {
        state: inGroup ? "focused" : "outside",
        checkedRadio: chosen,
        checkedInput: chosen,
        tabStops: [inGroup && focused !== undefined ? focused : (chosen ?? "free")],
        focusedRadio: inGroup ? (focused ?? null) : null,
      };
    },
  });
}

describe("JokiRadioGroup model-based tests", () => {
  test("interactive group: covers both arrow axes, disabled skip, Space/Enter, leave tab-stop handoff, and v-model updates", async () => {
    const { coverage } = await testPaths(radioModel, {
      input: { readonly: false },
      samples: 1,
      events: {
        FOCUS_RADIO: [
          { case: "free", generate: fc.constant({ value: "free" as const }) },
          { case: "pro", generate: fc.constant({ value: "pro" as const }) },
        ],
        CLICK_RADIO: [{ case: "enterprise", generate: fc.constant({ value: "enterprise" as const }) }],
        MODEL_SET: [{ case: "pro", generate: fc.constant({ value: "pro" as const }) }],
      },
      cover: {
        requirements: {
          "focus unchecked radio, Enter leaves unchecked, Space checks it": [
            ({ event }) => event.type === "FOCUS_RADIO" && event.value === "free",
            ({ event, snapshots }) => event.type === "ENTER" && snapshots.at(-1)!.context.chosen === null,
            ({ event, snapshots }) => event.type === "SPACE" && snapshots.at(-1)!.context.chosen === "free",
          ],
          "both arrow axes skip disabled team and wrap": [
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event, snapshots }) => event.type === "ARROW_RIGHT" && snapshots.at(-1)!.context.chosen === "enterprise",
            ({ event }) => event.type === "ARROW_UP",
            ({ event }) => event.type === "ARROW_LEFT",
          ],
          "click selects and focuses from outside": ({ event, snapshots }) =>
            event.type === "CLICK_RADIO" && snapshots[0]!.matches("outside"),
          "v-model set and clear stay synced with hidden inputs and leave snaps tabstop": [
            ({ event }) => event.type === "MODEL_SET",
            ({ event }) => event.type === "LEAVE",
            ({ event }) => event.type === "MODEL_CLEAR",
          ],
        },
      },
      sut: createRadioSut(false),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("readonly group: arrows move focus without checking and leave snaps tabstop back to v-model choice", async () => {
    const { coverage } = await testPaths(radioModel, {
      input: { readonly: true },
      samples: 1,
      events: {
        FOCUS_RADIO: [{ case: "free", generate: fc.constant({ value: "free" as const }) }],
        CLICK_RADIO: [{ case: "enterprise", generate: fc.constant({ value: "enterprise" as const }) }],
        MODEL_SET: [{ case: "pro", generate: fc.constant({ value: "pro" as const }) }],
      },
      cover: {
        requirements: {
          "readonly arrows move focus without changing checked value": [
            ({ event }) => event.type === "MODEL_SET",
            ({ event }) => event.type === "FOCUS_RADIO",
            ({ event, snapshots }) =>
              event.type === "ARROW_DOWN" &&
              snapshots.at(-1)!.context.focused === "pro" &&
              snapshots.at(-1)!.context.chosen === "pro",
            ({ event, snapshots }) =>
              event.type === "ARROW_RIGHT" &&
              snapshots.at(-1)!.context.focused === "enterprise" &&
              snapshots.at(-1)!.context.chosen === "pro",
            ({ event }) => event.type === "LEAVE",
          ],
          "readonly Space, Enter, backward arrows, click and model clear": [
            ({ event }) => event.type === "CLICK_RADIO",
            ({ event }) => event.type === "SPACE",
            ({ event }) => event.type === "ENTER",
            ({ event }) => event.type === "ARROW_UP",
            ({ event }) => event.type === "ARROW_LEFT",
            ({ event }) => event.type === "MODEL_CLEAR",
          ],
        },
      },
      sut: createRadioSut(true),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of focus, both arrow axes, Space, Enter, clicks, leaves, and v-model updates match the model", async () => {
    const { coverage } = await propertyTest(radioModel, {
      input: { readonly: false },
      seed: 2026,
      numRuns: 20,
      maxCommands: 12,
      events: {
        FOCUS_RADIO: fc.record({ value: fc.constantFrom<EnabledRadio>("free", "pro", "enterprise") }),
        CLICK_RADIO: fc.record({ value: fc.constantFrom<EnabledRadio>("free", "pro", "enterprise") }),
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_RIGHT: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_LEFT: { generate: fc.constant({}), offModel: "unsendable" },
        SPACE: { generate: fc.constant({}), offModel: "unsendable" },
        ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        LEAVE: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_SET: fc.record({ value: fc.constantFrom<EnabledRadio>("free", "pro", "enterprise") }),
        MODEL_CLEAR: fc.constant({}),
      },
      sut: createRadioSut(false),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
