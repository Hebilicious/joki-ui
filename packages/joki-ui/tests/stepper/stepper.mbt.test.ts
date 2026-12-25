import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import type { StepperController, StepperStatus } from "../../src/index.js";
import ControlledStepper, { type MbtStepConfig } from "./fixtures/ControlledStepper.vue";
import {
  currentOfModel,
  isReachableInModel,
  STEP_KEYS,
  stepFromModel,
  stepperModel,
  type StepKey,
} from "./stepper.model.ts";

const LABELS: Record<StepKey, string> = {
  address: "Address",
  shipping: "Shipping",
  payment: "Payment",
  review: "Review",
};

interface StepperObservation {
  readonly current: string | null;
  readonly statuses: readonly StepperStatus[];
  readonly disabledTriggers: readonly string[];
  readonly tabStops: readonly string[];
  readonly focusedTrigger: string | null;
  readonly visiblePanels: readonly string[];
  readonly hasPrevious: boolean;
  readonly hasNext: boolean;
}

function buildSteps(
  disabled: readonly StepKey[],
  completed: readonly StepKey[],
): readonly MbtStepConfig[] {
  return STEP_KEYS.map((value) => ({
    value,
    label: LABELS[value],
    disabled: disabled.includes(value),
    completed: completed.includes(value),
  }));
}

function createStepperSut() {
  return createSut(stepperModel, {
    create: () => {
      const linear = shallowRef(true);
      const loop = shallowRef(true);
      const disabled = shallowRef<readonly StepKey[]>([]);
      const completed = shallowRef<readonly StepKey[]>([]);
      let controller: StepperController | undefined;

      const view = render(
        withProps(ControlledStepper, () => ({
          steps: buildSteps(disabled.value, completed.value),
          linear: linear.value,
          loop: loop.value,
          onReady: (api: StepperController) => {
            controller = api;
          },
        })),
      );

      const triggerEl = (key: StepKey) =>
        view.container.querySelector<HTMLElement>(`[data-trigger="${key}"]`)!;
      const nextBtn = () => screen.getByRole("button", { name: "Next" });
      const prevBtn = () => screen.getByRole("button", { name: "Back" });
      const outsideBtn = () => screen.getByRole("button", { name: "Outside" });

      return {
        events: {
          CLICK_STEP: async ({ step }) => {
            const el = triggerEl(step);
            await userEvent.click(el, { force: true });
          },
          CLICK_NEXT: async () => {
            const btn = nextBtn();
            if (btn.getAttribute("aria-disabled") === "true") return;
            await userEvent.click(btn);
          },
          CLICK_PREVIOUS: async () => {
            const btn = prevBtn();
            if (btn.getAttribute("aria-disabled") === "true") return;
            await userEvent.click(btn);
          },
          FOCUS_STEP: async ({ step }) => {
            triggerEl(step).focus();
            await nextTick();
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
          ENTER: async () => {
            await userEvent.keyboard("{Enter}");
          },
          LEAVE: async () => {
            outsideBtn().focus();
            await nextTick();
          },
          SET_LINEAR: async ({ linear: next }) => {
            linear.value = next;
          },
          TOGGLE_COMPLETED_SHIPPING: async () => {
            completed.value = completed.value.includes("shipping") ? [] : ["shipping"];
          },
          TOGGLE_DISABLED_PAYMENT: async () => {
            disabled.value = disabled.value.includes("payment") ? [] : ["payment"];
          },
          CONTROLLER_SET: async ({ step }) => {
            controller?.setValue(step);
          },
        },
        settle: async () => {
          await nextTick();
          await Promise.resolve();
          await nextTick();
        },
        read: (): StepperObservation => {
          const triggers = STEP_KEYS.map((key) => triggerEl(key));
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          const focusedEl = active !== null && triggers.includes(active) ? active : null;
          const currentEl = triggers.find((el) => el.getAttribute("aria-current") === "step");
          return {
            current: currentEl?.dataset.trigger ?? null,
            statuses: triggers.map((el) => el.dataset.state as StepperStatus),
            disabledTriggers: triggers
              .filter((el) => el.getAttribute("aria-disabled") === "true")
              .map((el) => el.dataset.trigger ?? ""),
            tabStops: triggers
              .filter((el) => el.getAttribute("tabindex") === "0")
              .map((el) => el.dataset.trigger ?? ""),
            focusedTrigger: focusedEl?.dataset.trigger ?? null,
            visiblePanels: [...view.container.querySelectorAll<HTMLElement>("[data-panel]:not([hidden])")].map(
              (el) => el.dataset.panel ?? "",
            ),
            hasPrevious: prevBtn().getAttribute("aria-disabled") !== "true",
            hasNext: nextBtn().getAttribute("aria-disabled") !== "true",
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): StepperObservation => {
      const ctx = snapshot.context;
      const current = currentOfModel(ctx);
      const now = current === null ? -1 : ctx.order.indexOf(current);
      const statuses: StepperStatus[] = ctx.order.map((key, index) => {
        if (key === current) return "current";
        if (ctx.completed.includes(key)) return "complete";
        return now !== -1 && index < now ? "complete" : "upcoming";
      });
      const stop = ctx.stop ?? current;
      return {
        current,
        statuses,
        disabledTriggers: ctx.order.filter((key) => !isReachableInModel(ctx, key)),
        tabStops: stop !== null ? [stop] : [],
        focusedTrigger: snapshot.matches("focused") ? ctx.focused : null,
        visiblePanels: current !== null ? [current] : [],
        hasPrevious: stepFromModel(ctx, -1) !== null,
        hasNext: stepFromModel(ctx, 1) !== null,
      };
    },
  });
}

describe("JokiStepper model-based tests", () => {
  test("covers linear/non-linear transitions, completed/disabled overrides, roving keys, prev/next, and controller", async () => {
    const { coverage } = await testPaths(stepperModel, {
      samples: 1,
      events: {
        CLICK_STEP: [
          { case: "shipping", generate: fc.constant({ step: "shipping" as const }) },
          { case: "payment", generate: fc.constant({ step: "payment" as const }) },
          { case: "review", generate: fc.constant({ step: "review" as const }) },
        ],
        FOCUS_STEP: [
          { case: "address", generate: fc.constant({ step: "address" as const }) },
          { case: "shipping", generate: fc.constant({ step: "shipping" as const }) },
        ],
        CONTROLLER_SET: [
          { case: "review", generate: fc.constant({ step: "review" as const }) },
          { case: "address", generate: fc.constant({ step: "address" as const }) },
        ],
        SET_LINEAR: [
          { case: "non-linear", generate: fc.constant({ linear: false }) },
          { case: "linear", generate: fc.constant({ linear: true }) },
        ],
      },
      cover: {
        requirements: {
          "roving arrows, Home/End, Enter on reachable vs unreachable, completed jump, disabled skip, prev/next, and controller": [
            ({ event }) => event.type === "FOCUS_STEP" && event.step === "address",
            ({ event }) => event.type === "ARROW_RIGHT",
            ({ event }) => event.type === "ARROW_RIGHT",
            ({ event }) => event.type === "ENTER",
            ({ event }) => event.type === "ARROW_LEFT",
            ({ event }) => event.type === "ENTER",
            ({ event }) => event.type === "END",
            ({ event }) => event.type === "HOME",
            ({ event }) => event.type === "FOCUS_STEP" && event.step === "shipping",
            ({ event }) => event.type === "LEAVE",
            ({ event }) => event.type === "CLICK_NEXT",
            ({ event }) => event.type === "CLICK_PREVIOUS",
            ({ event }) => event.type === "TOGGLE_COMPLETED_SHIPPING",
            ({ event }) => event.type === "CLICK_STEP" && event.step === "payment",
            ({ event }) => event.type === "SET_LINEAR" && event.linear === false,
            ({ event }) => event.type === "TOGGLE_DISABLED_PAYMENT",
            ({ event }) => event.type === "CONTROLLER_SET" && event.step === "review",
            ({ event }) => event.type === "CLICK_PREVIOUS",
            ({ event }) => event.type === "SET_LINEAR" && event.linear === true,
          ],
        },
      },
      sut: createStepperSut(),
    });

    assertTestCoverage(coverage, { transitions: 1, stateNodes: 1, sutComparisons: 1 });
  });

  test("random keyboard, click, mode, and controller interleavings preserve stepper invariants", async () => {
    const { coverage } = await propertyTest(stepperModel, {
      seed: 2097,
      numRuns: 14,
      maxCommands: 10,
      events: {
        CLICK_STEP: fc.record({ step: fc.constantFrom<StepKey>(...STEP_KEYS) }),
        CLICK_NEXT: fc.constant({}),
        CLICK_PREVIOUS: fc.constant({}),
        FOCUS_STEP: {
          generate: fc.record({ step: fc.constantFrom<StepKey>(...STEP_KEYS) }),
          offModel: "unsendable" as const,
        },
        ARROW_RIGHT: { generate: fc.constant({}), offModel: "unsendable" as const },
        ARROW_LEFT: { generate: fc.constant({}), offModel: "unsendable" as const },
        HOME: { generate: fc.constant({}), offModel: "unsendable" as const },
        END: { generate: fc.constant({}), offModel: "unsendable" as const },
        ENTER: { generate: fc.constant({}), offModel: "unsendable" as const },
        LEAVE: { generate: fc.constant({}), offModel: "unsendable" as const },
        SET_LINEAR: fc.record({ linear: fc.boolean() }),
        TOGGLE_COMPLETED_SHIPPING: fc.constant({}),
        TOGGLE_DISABLED_PAYMENT: fc.constant({}),
        CONTROLLER_SET: fc.record({ step: fc.constantFrom<StepKey>(...STEP_KEYS) }),
      },
      sut: createStepperSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
