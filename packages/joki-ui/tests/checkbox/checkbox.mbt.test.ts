import { cleanup, render, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick, ref, shallowRef } from "vue";

import type { CheckedState } from "../../src/shared/toggle-control.js";
import ControlledCheckbox from "./fixtures/ControlledCheckbox.vue";
import ControlledCheckboxGroup from "./fixtures/ControlledCheckboxGroup.vue";
import {
  checkboxGroupModel,
  checkboxModel,
  expectedParentState,
  type GroupItem,
} from "./checkbox.model.ts";

interface CheckboxObservation {
  readonly ariaChecked: string | null;
  readonly dataState: string | undefined;
  readonly indicatorState: string | null;
  readonly formSubmitsValue: boolean;
  readonly submits: number;
}

function toAriaChecked(state: CheckedState): string {
  if (state === "indeterminate") return "mixed";
  return state ? "true" : "false";
}

function toDataState(state: CheckedState): string {
  if (state === "indeterminate") return "indeterminate";
  return state ? "checked" : "unchecked";
}

function createCheckboxSut() {
  return createSut(checkboxModel, {
    create: () => {
      const model = shallowRef<CheckedState>(false);
      const disabled = shallowRef(false);
      const readonly = shallowRef(false);

      const view = render(
        withProps(ControlledCheckbox, () => ({
          modelValue: model.value,
          disabled: disabled.value,
          readonly: readonly.value,
          "onUpdate:modelValue": (next: CheckedState) => {
            model.value = next;
          },
        })),
      );

      const control = () => screen.getByRole("checkbox", { name: "Subscribe" });
      const label = () => screen.getByText("Subscribe");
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
            await waitFor(() => expect(control().getAttribute("aria-checked")).toBe("false"));
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): CheckboxObservation => {
          const el = control();
          const indicator = el.querySelector<HTMLElement>(".indicator");
          const data = new FormData(form());
          return {
            ariaChecked: el.getAttribute("aria-checked"),
            dataState: el.dataset.state,
            indicatorState: indicator?.dataset.state ?? null,
            formSubmitsValue: data.get("subscribe") === "yes",
            submits: Number(screen.getByTestId("submits").textContent),
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): CheckboxObservation => {
      const { checked, disabled, submits } = snapshot.context;
      return {
        ariaChecked: toAriaChecked(checked),
        dataState: toDataState(checked),
        indicatorState: checked === false ? null : toDataState(checked),
        formSubmitsValue: checked === true && !disabled,
        submits,
      };
    },
  });
}

interface CheckboxGroupObservation {
  readonly parentAriaChecked: string | null;
  readonly parentDataState: string | undefined;
  readonly children: readonly [string | null, string | null, string | null];
  readonly submitted: readonly string[];
}

const ITEM_NAMES: Readonly<Record<GroupItem, string>> = {
  a: "Item A",
  b: "Item B",
  c: "Item C",
};

function createCheckboxGroupSut() {
  return createSut(checkboxGroupModel, {
    create: () => {
      const model = ref<string[]>(["a"]);
      const disabled = shallowRef(false);
      const readonly = shallowRef(false);
      const disableC = shallowRef(false);

      const view = render(
        withProps(ControlledCheckboxGroup, () => ({
          modelValue: model.value,
          disabled: disabled.value,
          readonly: readonly.value,
          disableC: disableC.value,
          "onUpdate:modelValue": (next: string[]) => {
            model.value = next;
          },
        })),
      );

      const parent = () => screen.getByRole("checkbox", { name: "All items" });
      const child = (item: GroupItem) => screen.getByRole("checkbox", { name: ITEM_NAMES[item] });
      const form = () => view.container.querySelector("form")!;

      return {
        events: {
          TOGGLE_CHILD: async ({ item }) => {
            const el = child(item);
            if (el.hasAttribute("disabled")) el.click();
            else await userEvent.click(el);
          },
          TOGGLE_PARENT: async () => {
            const el = parent();
            if (el.hasAttribute("disabled")) el.click();
            else await userEvent.click(el);
          },
          MODEL_SET: async ({ value }) => {
            model.value = [...value];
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
          SET_DISABLE_C: async ({ value }) => {
            disableC.value = value;
            await nextTick();
          },
          FORM_RESET: async () => {
            form().reset();
            await waitFor(() => expect(model.value).toEqual(["a"]));
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): CheckboxGroupObservation => {
          const parentEl = parent();
          const data = new FormData(form()).getAll("items").map(String);
          return {
            parentAriaChecked: parentEl.getAttribute("aria-checked"),
            parentDataState: parentEl.dataset.state,
            children: [
              child("a").getAttribute("aria-checked"),
              child("b").getAttribute("aria-checked"),
              child("c").getAttribute("aria-checked"),
            ],
            submitted: data,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): CheckboxGroupObservation => {
      const { value, disabled, disableC } = snapshot.context;
      const parentState = expectedParentState(value);
      const submitted = disabled
        ? []
        : value.filter((item) => !(item === "c" && disableC));
      return {
        parentAriaChecked: toAriaChecked(parentState),
        parentDataState: toDataState(parentState),
        children: [
          String(value.includes("a")),
          String(value.includes("b")),
          String(value.includes("c")),
        ],
        submitted,
      };
    },
  });
}

describe("JokiCheckbox model-based tests", () => {
  test("covers tri-state toggle, Space, Enter submission, disabled/readonly guards, external v-model, and reset", async () => {
    const { coverage } = await testPaths(checkboxModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([snapshot.context.checked, snapshot.context.disabled, snapshot.context.readonly]),
      events: {
        MODEL_SET: [
          { case: "checked", generate: fc.constant({ value: true as CheckedState }) },
          { case: "indeterminate", generate: fc.constant({ value: "indeterminate" as CheckedState }) },
          { case: "unchecked", generate: fc.constant({ value: false as CheckedState }) },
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
          "indeterminate toggles to checked via Space, Enter submits, reset returns to false": [
            ({ event }) => event.type === "MODEL_SET" && event.value === "indeterminate",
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
            ({ event }) => event.type === "MODEL_SET" && event.value === true,
            ({ event }) => event.type === "CLICK_LABEL",
          ],
        },
      },
      sut: createCheckboxSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of standalone tri-state checkbox match the model", async () => {
    const { coverage } = await propertyTest(checkboxModel, {
      seed: 2026,
      numRuns: 20,
      maxCommands: 12,
      events: {
        CLICK: fc.constant({}),
        CLICK_LABEL: fc.constant({}),
        PRESS_SPACE: fc.constant({}),
        PRESS_ENTER: fc.constant({}),
        MODEL_SET: fc.record({ value: fc.constantFrom<CheckedState>(false, true, "indeterminate") }),
        SET_DISABLED: fc.record({ value: fc.boolean() }),
        SET_READONLY: fc.record({ value: fc.boolean() }),
        FORM_RESET: fc.constant({}),
      },
      sut: createCheckboxSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});

describe("JokiCheckboxGroup model-based tests", () => {
  test("covers parent toggle with mixed state, disabled child preservation, readonly/disabled guards, and reset", async () => {
    const { coverage } = await testPaths(checkboxGroupModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([
          snapshot.context.value,
          snapshot.context.disabled,
          snapshot.context.readonly,
          snapshot.context.disableC,
        ]),
      events: {
        TOGGLE_CHILD: [
          { case: "a", generate: fc.constant({ item: "a" as GroupItem }) },
          { case: "b", generate: fc.constant({ item: "b" as GroupItem }) },
          { case: "c", generate: fc.constant({ item: "c" as GroupItem }) },
        ],
        MODEL_SET: [
          { case: "empty", generate: fc.constant({ value: [] as readonly GroupItem[] }) },
          { case: "c-only", generate: fc.constant({ value: ["c"] as readonly GroupItem[] }) },
          { case: "ab", generate: fc.constant({ value: ["a", "b"] as readonly GroupItem[] }) },
        ],
        SET_DISABLED: [
          { case: "disable", generate: fc.constant({ value: true }) },
          { case: "enable", generate: fc.constant({ value: false }) },
        ],
        SET_READONLY: [
          { case: "readonly", generate: fc.constant({ value: true }) },
          { case: "editable", generate: fc.constant({ value: false }) },
        ],
        SET_DISABLE_C: [
          { case: "disable-c", generate: fc.constant({ value: true }) },
          { case: "enable-c", generate: fc.constant({ value: false }) },
        ],
      },
      cover: {
        requirements: {
          "parent checks all enabled from mixed, unchecks while keeping disabled child, and reset restores": [
            ({ event }) => event.type === "SET_DISABLE_C" && event.value,
            ({ event }) => event.type === "MODEL_SET" && event.value.length === 1 && event.value[0] === "c",
            ({ event }) => event.type === "TOGGLE_PARENT",
            ({ event }) => event.type === "TOGGLE_PARENT",
            ({ event }) => event.type === "FORM_RESET",
          ],
          "mixed parent with only disabled child unchecked unchecks enabled children": [
            ({ event }) => event.type === "SET_DISABLE_C" && event.value,
            ({ event }) => event.type === "MODEL_SET" && event.value.length === 2,
            ({ event }) => event.type === "TOGGLE_PARENT",
          ],
          "readonly blocks parent and child toggles": [
            ({ event }) => event.type === "SET_READONLY" && event.value,
            ({ event }) => event.type === "TOGGLE_CHILD" && event.item === "b",
            ({ event }) => event.type === "TOGGLE_PARENT",
          ],
        },
      },
      sut: createCheckboxGroupSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of checkbox group and parent checkbox match the model", async () => {
    const { coverage } = await propertyTest(checkboxGroupModel, {
      seed: 2027,
      numRuns: 20,
      maxCommands: 12,
      events: {
        TOGGLE_CHILD: fc.record({ item: fc.constantFrom<GroupItem>("a", "b", "c") }),
        TOGGLE_PARENT: fc.constant({}),
        MODEL_SET: fc.record({
          value: fc.subarray<GroupItem>(["a", "b", "c"]),
        }),
        SET_DISABLED: fc.record({ value: fc.boolean() }),
        SET_READONLY: fc.record({ value: fc.boolean() }),
        SET_DISABLE_C: fc.record({ value: fc.boolean() }),
        FORM_RESET: fc.constant({}),
      },
      sut: createCheckboxGroupSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
