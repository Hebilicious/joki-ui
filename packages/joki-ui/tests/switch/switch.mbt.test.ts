import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledSwitch from "./fixtures/ControlledSwitch.vue";
import { switchModel } from "./switch.model.ts";

interface SwitchObservation {
  readonly ariaChecked: string | null;
  readonly dataState: string | undefined;
  readonly thumbState: string | undefined;
  readonly formSubmitsValue: boolean;
  readonly submits: number;
}

function createSwitchSut() {
  return createSut(switchModel, {
    create: () => {
      const model = shallowRef(false);
      const disabled = shallowRef(false);
      const readonly = shallowRef(false);

      const view = render(
        withProps(ControlledSwitch, () => ({
          modelValue: model.value,
          disabled: disabled.value,
          readonly: readonly.value,
          "onUpdate:modelValue": (next: boolean) => {
            model.value = next;
          },
        })),
      );

      const control = () => screen.getByRole("switch", { name: "Notifications" });
      const label = () => screen.getByText("Notifications");
      const form = () => view.container.querySelector("form")!;

      return {
        events: {
          CLICK: async () => {
            const el = control();
            if (el.hasAttribute("disabled")) el.click();
            else await userEvent.click(el);
          },
          CLICK_LABEL: async () => {
            if (control().hasAttribute("disabled")) label().click();
            else await userEvent.click(label());
          },
          PRESS_SPACE: async () => {
            const el = control();
            if (el.hasAttribute("disabled")) return;
            el.focus();
            await userEvent.keyboard(" ");
          },
          PRESS_ENTER: async () => {
            const el = control();
            if (el.hasAttribute("disabled")) return;
            el.focus();
            await userEvent.keyboard("{Enter}");
          },
          MODEL_SET: async ({ value }) => {
            model.value = value;
            await nextTick();
          },
          SET_DISABLED: async ({ value }) => {
            disabled.value = value;
            await nextTick();
          },
          SET_READONLY: async ({ value }) => {
            readonly.value = value;
            await nextTick();
          },
          FORM_RESET: async () => {
            form().reset();
            await new Promise<void>((resolve) => setTimeout(resolve));
            await nextTick();
          },
        },
        settle: async () => {
          await new Promise<void>((resolve) => setTimeout(resolve));
          await nextTick();
          await nextTick();
        },
        read: (): SwitchObservation => {
          const el = control();
          const thumb = el.querySelector<HTMLElement>(".thumb");
          const data = new FormData(form());
          return {
            ariaChecked: el.getAttribute("aria-checked"),
            dataState: el.dataset.state,
            thumbState: thumb?.dataset.state,
            formSubmitsValue: data.get("notifications") === "yes",
            submits: Number(screen.getByTestId("submits").textContent),
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): SwitchObservation => {
      const { checked, disabled, submits } = snapshot.context;
      return {
        ariaChecked: String(checked),
        dataState: checked ? "checked" : "unchecked",
        thumbState: checked ? "checked" : "unchecked",
        formSubmitsValue: checked && !disabled,
        submits,
      };
    },
  });
}

describe("JokiSwitch model-based tests", () => {
  test("covers pointer, label, Space, Enter submission, disabled/readonly guards, external v-model, and reset", async () => {
    const { coverage } = await testPaths(switchModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([snapshot.context.checked, snapshot.context.disabled, snapshot.context.readonly]),
      events: {
        MODEL_SET: [
          { case: "on", generate: fc.constant({ value: true }) },
          { case: "off", generate: fc.constant({ value: false }) },
        ],
        SET_DISABLED: [
          { case: "disable", generate: fc.constant({ value: true }) },
          { case: "enable", generate: fc.constant({ value: false }) },
        ],
        SET_READONLY: [
          { case: "readonly", generate: fc.constant({ value: true }) },
          { case: "editable", generate: fc.constant({ value: false }) },
        ],
      },
      cover: {
        requirements: {
          "Space toggles on, Enter submits without toggling, reset returns to false": [
            ({ event }) => event.type === "PRESS_SPACE",
            ({ event }) => event.type === "PRESS_ENTER",
            ({ event }) => event.type === "FORM_RESET",
          ],
          "readonly blocks Space and click while Enter still submits": [
            ({ event }) => event.type === "SET_READONLY" && event.value,
            ({ event }) => event.type === "CLICK",
            ({ event }) => event.type === "PRESS_SPACE",
            ({ event }) => event.type === "PRESS_ENTER",
          ],
          "disabled excludes from form data while external v-model still updates": [
            ({ event }) => event.type === "SET_DISABLED" && event.value,
            ({ event }) => event.type === "MODEL_SET" && event.value,
            ({ event }) => event.type === "CLICK_LABEL",
          ],
        },
      },
      sut: createSwitchSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of pointer, keyboard, v-model, disabled/readonly, and reset match the model", async () => {
    const { coverage } = await propertyTest(switchModel, {
      seed: 2026,
      numRuns: 20,
      maxCommands: 12,
      events: {
        CLICK: fc.constant({}),
        CLICK_LABEL: fc.constant({}),
        PRESS_SPACE: fc.constant({}),
        PRESS_ENTER: fc.constant({}),
        MODEL_SET: fc.record({ value: fc.boolean() }),
        SET_DISABLED: fc.record({ value: fc.boolean() }),
        SET_READONLY: fc.record({ value: fc.boolean() }),
        FORM_RESET: fc.constant({}),
      },
      sut: createSwitchSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
