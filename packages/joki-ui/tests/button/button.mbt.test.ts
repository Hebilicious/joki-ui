import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { describe, test, vi } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ButtonMbt from "./fixtures/ButtonMbt.vue";
import { buttonModel } from "./button.model.ts";

interface ButtonObservation {
  readonly pending: boolean;
  readonly disabled: boolean;
  readonly nativeDisabled: boolean;
  readonly ariaDisabled: boolean;
  readonly hasError: boolean;
  readonly actionCount: number;
  readonly announcedText: string;
}

function createButtonSut() {
  return createSut(buttonModel, {
    create: () => {
      vi.useFakeTimers();
      for (const el of document.querySelectorAll('[role="status"][aria-live="polite"]')) {
        el.textContent = "";
      }

      const disabled = shallowRef(false);
      const focusableWhenDisabled = shallowRef(false);
      let actionCount = 0;
      let resolveCurrent: (() => void) | undefined;
      let rejectCurrent: ((error: Error) => void) | undefined;

      const view = render(
        withProps(ButtonMbt, () => ({
          disabled: disabled.value,
          focusableWhenDisabled: focusableWhenDisabled.value,
          onPress: () => {
            actionCount += 1;
            for (const el of document.querySelectorAll('[role="status"][aria-live="polite"]')) {
              el.textContent = "";
            }
            return new Promise<void>((resolve, reject) => {
              resolveCurrent = resolve;
              rejectCurrent = reject;
            });
          },
        })),
      );

      const buttonEl = () => screen.getByRole("button", { name: /Run/ });

      return {
        events: {
          PRESS: async () => {
            buttonEl().click();
          },
          TICK_ANNOUNCE: async () => {
            vi.advanceTimersByTime(1150);
          },
          RESOLVE: async () => {
            const resolve = resolveCurrent;
            resolveCurrent = undefined;
            rejectCurrent = undefined;
            resolve?.();
          },
          REJECT: async () => {
            const reject = rejectCurrent;
            resolveCurrent = undefined;
            rejectCurrent = undefined;
            reject?.(new Error("failed"));
          },
          SET_DISABLED: async (event) => {
            disabled.value = event.value;
          },
          SET_FOCUSABLE: async (event) => {
            focusableWhenDisabled.value = event.value;
          },
        },
        settle: async () => {
          await Promise.resolve();
          await nextTick();
          await nextTick();
        },
        read: (): ButtonObservation => {
          const el = buttonEl();
          const announcer = document.querySelector<HTMLElement>('[role="status"][aria-live="polite"]');
          return {
            pending: el.getAttribute("aria-busy") === "true" && el.hasAttribute("data-pending"),
            disabled: el.hasAttribute("data-disabled"),
            nativeDisabled: el.hasAttribute("disabled"),
            ariaDisabled: el.getAttribute("aria-disabled") === "true",
            hasError: screen.getByTestId("slot-error").textContent !== "",
            actionCount,
            announcedText: announcer?.textContent ?? "",
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
          vi.useRealTimers();
        },
      };
    },
    projectModel: (snapshot): ButtonObservation => {
      const pending = snapshot.matches("pending");
      const { disabled, focusableWhenDisabled, hasError, actionCount, announcedText } = snapshot.context;
      const nativeDisabled = disabled && !focusableWhenDisabled;
      const ariaDisabled = (disabled && focusableWhenDisabled) || (!disabled && pending);
      return {
        pending,
        disabled,
        nativeDisabled,
        ariaDisabled,
        hasError,
        actionCount,
        announcedText,
      };
    },
  });
}

describe("JokiButton model-based tests", () => {
  test("covers press, delayed announcement, fast settle cancellation, rejection, re-entry refusal, and disabled/focusable toggling", async () => {
    const { coverage } = await testPaths(buttonModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([
          snapshot.value,
          snapshot.context.disabled,
          snapshot.context.focusableWhenDisabled,
          snapshot.context.hasError,
          snapshot.context.announcedText,
        ]),
      events: {
        SET_DISABLED: [
          { case: "disable", generate: fc.constant({ value: true }) },
          { case: "enable", generate: fc.constant({ value: false }) },
        ],
        SET_FOCUSABLE: [
          { case: "focusable", generate: fc.constant({ value: true }) },
          { case: "unfocusable", generate: fc.constant({ value: false }) },
        ],
      },
      cover: {
        requirements: {
          "fast settle cancels announcement": [
            ({ event }) => event.type === "PRESS",
            ({ event }) => event.type === "RESOLVE",
            ({ event }) => event.type === "TICK_ANNOUNCE",
          ],
          "slow action announces after delay and clears on reject": [
            ({ event }) => event.type === "PRESS",
            ({ event }) => event.type === "TICK_ANNOUNCE",
            ({ event }) => event.type === "REJECT",
          ],
          "presses while pending are refused": [
            ({ event }) => event.type === "PRESS",
            ({ event }) => event.type === "PRESS",
            ({ event }) => event.type === "RESOLVE",
          ],
          "disabled with focusableWhenDisabled refuses presses": [
            ({ event }) => event.type === "SET_DISABLED" && event.value,
            ({ event }) => event.type === "SET_FOCUSABLE" && event.value,
            ({ event }) => event.type === "PRESS",
          ],
          "disabling mid-pending still allows settlement": [
            ({ event }) => event.type === "PRESS",
            ({ event }) => event.type === "SET_DISABLED" && event.value,
            ({ event }) => event.type === "RESOLVE",
          ],
        },
      },
      sut: createButtonSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of press, timer tick, resolve, reject, disabled, and focusableWhenDisabled match the model", async () => {
    const { coverage } = await propertyTest(buttonModel, {
      seed: 2026,
      numRuns: 20,
      maxCommands: 12,
      events: {
        PRESS: fc.constant({}),
        TICK_ANNOUNCE: fc.constant({}),
        RESOLVE: { generate: fc.constant({}), offModel: "ignored" },
        REJECT: { generate: fc.constant({}), offModel: "ignored" },
        SET_DISABLED: fc.record({ value: fc.boolean() }),
        SET_FOCUSABLE: fc.record({ value: fc.boolean() }),
      },
      sut: createButtonSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
