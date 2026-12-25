import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ProfileHoverCard from "./fixtures/ProfileHoverCard.vue";
import { hoverCardModel, type HoverCardModelFocus } from "./hover-card.model.ts";

interface HoverCardObservation {
  readonly open: boolean;
  readonly modelOpen: boolean;
  readonly expanded: string | null;
  readonly focus: HoverCardModelFocus | "other";
}

function mouseEvent(type: "pointerenter" | "pointerleave"): PointerEvent {
  return new PointerEvent(type, {
    bubbles: true,
    pointerType: "mouse",
    clientX: 5,
    clientY: 5,
  });
}

function createHoverCardSut() {
  return createSut(hoverCardModel, {
    create: () => {
      const open = shallowRef(false);
      const view = render(
        withProps(ProfileHoverCard, () => ({
          open: open.value,
          openDelay: 0,
          closeDelay: 0,
          "onUpdate:open": (next: boolean) => {
            open.value = next;
          },
        })),
      );

      const beforeEl = () => screen.getByRole("button", { name: "Before" });
      const triggerEl = () => screen.getByRole("link", { name: "@ada" });
      const afterEl = () => screen.getByRole("button", { name: "After" });

      beforeEl().focus();

      return {
        events: {
          HOVER_ENTER: async () => {
            triggerEl().dispatchEvent(mouseEvent("pointerenter"));
          },
          HOVER_LEAVE: async () => {
            triggerEl().dispatchEvent(mouseEvent("pointerleave"));
          },
          TAB_TO_TRIGGER: async () => {
            if (document.activeElement !== beforeEl()) return;
            await userEvent.tab();
          },
          TAB_INTO_CARD: async () => {
            if (document.activeElement !== triggerEl()) return;
            await userEvent.tab();
          },
          SHIFT_TAB_TO_TRIGGER: async () => {
            const panel = screen.queryByRole("region", { name: "Ada Lovelace" });
            if (panel === null || !panel.contains(document.activeElement)) return;
            await userEvent.tab({ shift: true });
          },
          TAB_OUT_OF_CARD: async () => {
            const panel = screen.queryByRole("region", { name: "Ada Lovelace" });
            if (panel === null || !panel.contains(document.activeElement)) return;
            await userEvent.tab();
            await userEvent.tab();
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
          CLICK_BEFORE: async () => {
            await userEvent.click(beforeEl());
          },
          MODEL_OPEN: async () => {
            open.value = true;
            await nextTick();
          },
          MODEL_CLOSE: async () => {
            open.value = false;
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): HoverCardObservation => {
          const trigger = triggerEl();
          const panel = screen.queryByRole("region", { name: "Ada Lovelace" });
          const active = document.activeElement;
          const focus: HoverCardObservation["focus"] =
            panel !== null && panel.contains(active)
              ? "inside"
              : active === trigger
                ? "trigger"
                : active === beforeEl()
                  ? "before"
                  : active === afterEl()
                    ? "after"
                    : "other";
          return {
            open: panel !== null,
            modelOpen: open.value,
            expanded: trigger.getAttribute("aria-expanded"),
            focus,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): HoverCardObservation => {
      const isOpen = snapshot.matches("open");
      return {
        open: isOpen,
        modelOpen: isOpen,
        expanded: isOpen ? "true" : "false",
        focus: snapshot.context.focus,
      };
    },
  });
}

describe("JokiHoverCard model-based tests", () => {
  test("covers hover open/leave, keyboard promotion, Tab flow in and out, Escape from anywhere, outside click, and v-model", async () => {
    const { coverage } = await testPaths(hoverCardModel, {
      serializeState: (snapshot) =>
        JSON.stringify({ value: snapshot.value, focus: snapshot.context.focus, opener: snapshot.context.opener }),
      cover: {
        requirements: {
          "hover open leaves focus on Before and hover leave closes": [
            ({ event }) => event.type === "HOVER_ENTER",
            ({ event }) => event.type === "HOVER_LEAVE",
          ],
          "hover open promoted by Tab to trigger stays open on hover leave": [
            ({ event }) => event.type === "HOVER_ENTER",
            ({ event }) => event.type === "TAB_TO_TRIGGER",
            ({ event }) => event.type === "HOVER_LEAVE",
          ],
          "Tab flows into card, Shift+Tab returns to trigger, Tab back in and Escape returns focus to trigger": [
            ({ event }) => event.type === "TAB_TO_TRIGGER",
            ({ event }) => event.type === "TAB_INTO_CARD",
            ({ event }) => event.type === "SHIFT_TAB_TO_TRIGGER",
            ({ event }) => event.type === "TAB_INTO_CARD",
            ({ event }) => event.type === "ESCAPE",
          ],
          "Tab out of card closes onto After": [
            ({ event }) => event.type === "TAB_TO_TRIGGER",
            ({ event }) => event.type === "TAB_INTO_CARD",
            ({ event }) => event.type === "TAB_OUT_OF_CARD",
          ],
          "Escape while hover-opened with focus on Before dismisses and keeps focus on Before": [
            ({ event }) => event.type === "HOVER_ENTER",
            ({ event }) => event.type === "ESCAPE",
          ],
          "outside click closes and focuses Before": [
            ({ event }) => event.type === "TAB_TO_TRIGGER",
            ({ event }) => event.type === "CLICK_BEFORE",
          ],
          "controlled v-model opens and closes": [
            ({ event }) => event.type === "MODEL_OPEN",
            ({ event }) => event.type === "MODEL_CLOSE",
          ],
        },
      },
      sut: createHoverCardSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("ignores Escape and controlled close while closed", async () => {
    await testPaths(hoverCardModel, {
      serializeState: (snapshot) =>
        JSON.stringify({ value: snapshot.value, focus: snapshot.context.focus, opener: snapshot.context.opener }),
      checkUnhandled: {
        ESCAPE: true,
        MODEL_CLOSE: true,
      },
      sut: createHoverCardSut(),
    });
  });

  test("random interleavings of hover, keyboard Tab flow, Escape, outside clicks, and v-model match the model", async () => {
    const { coverage } = await propertyTest(hoverCardModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        HOVER_ENTER: { generate: fc.constant({}), offModel: "ignored" },
        HOVER_LEAVE: { generate: fc.constant({}), offModel: "ignored" },
        TAB_TO_TRIGGER: { generate: fc.constant({}), offModel: "ignored" },
        TAB_INTO_CARD: { generate: fc.constant({}), offModel: "unsendable" },
        SHIFT_TAB_TO_TRIGGER: { generate: fc.constant({}), offModel: "unsendable" },
        TAB_OUT_OF_CARD: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        CLICK_BEFORE: { generate: fc.constant({}), offModel: "unsendable" },
        MODEL_OPEN: { generate: fc.constant({}), offModel: "ignored" },
        MODEL_CLOSE: { generate: fc.constant({}), offModel: "ignored" },
      },
      sut: createHoverCardSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
