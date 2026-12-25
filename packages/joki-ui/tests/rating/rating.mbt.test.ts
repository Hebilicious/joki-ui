import { cleanup, render, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { afterEach, describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import RatingForm from "./fixtures/RatingForm.vue";
import { MODEL_DEFAULT, MODEL_MAX, MODEL_SCORES, ratingModel } from "./rating.model.ts";

interface RatingObservation {
  readonly role: string | null;
  readonly rootState: string | null;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly checkedValue: number | null;
  readonly fills: readonly number[];
  readonly itemStates: readonly (string | null)[];
  readonly highlightedItems: readonly boolean[];
  readonly submitted: string | null;
}

afterEach(() => {
  cleanup();
});

function createRatingSut() {
  return createSut(ratingModel, {
    create: async () => {
      const deselectable = shallowRef(false);
      const disabled = shallowRef(false);
      const readonly = shallowRef(false);

      const view = render(
        withProps(RatingForm, () => ({
          controlled: false,
          defaultValue: MODEL_DEFAULT,
          max: MODEL_MAX,
          step: 0.5,
          name: "score",
          deselectable: deselectable.value,
          disabled: disabled.value,
          readonly: readonly.value,
        })),
      );

      const rootEl = () => view.container.querySelector<HTMLElement>(".rating-root")!;
      const formEl = () => view.container.querySelector<HTMLFormElement>("form")!;
      const radioByScore = (score: number) =>
        view.container.querySelector<HTMLButtonElement>(`[role="radio"][data-value="${score}"]`)!;
      const tabStopRadio = () =>
        view.container.querySelector<HTMLButtonElement>('[role="radio"][tabindex="0"]');

      const sendKey = (key: string) => {
        const stop = tabStopRadio();
        if (!stop) return;
        stop.focus();
        stop.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      };

      return {
        events: {
          CLICK: async ({ score }: { readonly score: number }) => {
            radioByScore(score).click();
          },
          HOVER: async ({ score }: { readonly score: number }) => {
            radioByScore(score).dispatchEvent(
              new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }),
            );
          },
          LEAVE: async () => {
            rootEl().dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
          },
          ARROW_NEXT: async () => {
            sendKey("ArrowRight");
          },
          ARROW_PREV: async () => {
            sendKey("ArrowLeft");
          },
          HOME: async () => {
            sendKey("Home");
          },
          END: async () => {
            sendKey("End");
          },
          RESET: async () => {
            formEl().reset();
            await new Promise<void>((resolve) => setTimeout(resolve));
          },
          TOGGLE_DESELECTABLE: async () => {
            deselectable.value = !deselectable.value;
          },
          TOGGLE_DISABLED: async () => {
            disabled.value = !disabled.value;
          },
          TOGGLE_READONLY: async () => {
            readonly.value = !readonly.value;
          },
        },
        settle: async () => {
          await Promise.resolve();
          await nextTick();
          await Promise.resolve();
          await nextTick();
        },
        read: (): RatingObservation => {
          const root = rootEl();
          const itemEls = [...view.container.querySelectorAll<HTMLElement>(".rating-item")];
          const checked = view.container.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]');
          const submittedRaw = new FormData(formEl()).get("score");
          return {
            role: root.getAttribute("role"),
            rootState: root.getAttribute("data-state"),
            disabled: root.hasAttribute("data-disabled"),
            readonly: root.hasAttribute("data-readonly"),
            checkedValue: checked?.dataset.value ? Number(checked.dataset.value) : null,
            fills: itemEls.map((el) => Number(el.style.getPropertyValue("--joki-rating-fill"))),
            itemStates: itemEls.map((el) => el.getAttribute("data-state")),
            highlightedItems: itemEls.map((el) => el.hasAttribute("data-highlighted")),
            submitted: typeof submittedRaw === "string" ? submittedRaw : null,
          };
        },
        dispose: async () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): RatingObservation => {
      const { value, highlighted, disabled, readonly } = snapshot.context;
      const shown = highlighted ?? value ?? 0;
      const fills = Array.from({ length: MODEL_MAX }, (_, idx) =>
        Math.min(1, Math.max(0, Number((shown - idx).toFixed(4)))),
      );
      return {
        role: readonly ? "img" : "radiogroup",
        rootState: highlighted !== null ? "previewing" : "idle",
        disabled,
        readonly,
        checkedValue: value,
        fills,
        itemStates: fills.map((fill) => (fill === 1 ? "filled" : fill > 0 ? "partial" : "empty")),
        highlightedItems: Array.from(
          { length: MODEL_MAX },
          (_, idx) => highlighted !== null && idx + 1 <= Math.ceil(highlighted),
        ),
        submitted: disabled || value === null ? null : String(value),
      };
    },
  });
}

describe("JokiRating model-based tests", () => {
  const scoreArb = fc.constantFrom(...MODEL_SCORES);
  const events = {
    CLICK: { generate: fc.record({ score: scoreArb }), offModel: "ignored" as const },
    HOVER: { generate: fc.record({ score: scoreArb }), offModel: "ignored" as const },
    LEAVE: { generate: fc.constant({}), offModel: "ignored" as const },
    ARROW_NEXT: { generate: fc.constant({}), offModel: "ignored" as const },
    ARROW_PREV: { generate: fc.constant({}), offModel: "ignored" as const },
    HOME: { generate: fc.constant({}), offModel: "ignored" as const },
    END: { generate: fc.constant({}), offModel: "ignored" as const },
    RESET: { generate: fc.constant({}), offModel: "ignored" as const },
    TOGGLE_DESELECTABLE: { generate: fc.constant({}), offModel: "ignored" as const },
    TOGGLE_DISABLED: { generate: fc.constant({}), offModel: "ignored" as const },
    TOGGLE_READONLY: { generate: fc.constant({}), offModel: "ignored" as const },
  };

  test("covers hover preview, click/deselect, keyboard navigation, reset, disabled, and readonly transitions", async () => {
    const { coverage } = await testPaths(ratingModel, {
      events,
      serializeState: (snapshot) =>
        JSON.stringify({
          value: snapshot.value,
          score: snapshot.context.value,
          highlighted: snapshot.context.highlighted,
          deselectable: snapshot.context.deselectable,
          disabled: snapshot.context.disabled,
          readonly: snapshot.context.readonly,
        }),
      cover: {
        requirements: {
          "hover previews without committing, click commits, and leave returns to idle": [
            ({ event }) => event.type === "HOVER",
            ({ event }) => event.type === "CLICK",
            ({ event }) => event.type === "LEAVE",
          ],
          "keyboard navigation clears active hover preview and updates committed score": [
            ({ event }) => event.type === "HOVER",
            ({ event }) => event.type === "ARROW_NEXT",
            ({ event }) => event.type === "HOME",
            ({ event }) => event.type === "END",
          ],
          "deselectable clears the checked score and reset restores default": [
            ({ event }) => event.type === "TOGGLE_DESELECTABLE",
            ({ event }) => event.type === "CLICK",
            ({ event }) => event.type === "RESET",
          ],
          "disabled and readonly lock hover preview and ignore clicks": [
            ({ event }) => event.type === "HOVER",
            ({ event }) => event.type === "TOGGLE_DISABLED",
            ({ event }) => event.type === "HOVER",
            ({ event }) => event.type === "TOGGLE_DISABLED",
            ({ event }) => event.type === "TOGGLE_READONLY",
            ({ event }) => event.type === "CLICK",
          ],
        },
      },
      sut: createRatingSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of clicks, hover, keyboard, reset, deselectable, disabled, and readonly match the model", async () => {
    const { coverage } = await propertyTest(ratingModel, {
      seed: 2026,
      numRuns: 20,
      maxCommands: 14,
      events,
      sut: createRatingSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
