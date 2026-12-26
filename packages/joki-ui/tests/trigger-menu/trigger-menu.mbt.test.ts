import { cleanup, render, screen } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick } from "vue";
import type { SnapshotFrom } from "xstate";

import type { TriggerDefinition } from "../../src/index.js";
import AdapterTriggerMenuFixture from "./fixtures/AdapterTriggerMenuFixture.vue";
import { PEOPLE, type DemoItem } from "./fixtures/demo-data.js";
import { createHarnessEditor } from "./fixtures/harness-editor.js";
import TriggerMenuFixture from "./fixtures/TriggerMenuFixture.vue";
import { matchingPeople, triggerMenuModel, type QueryChar } from "./trigger-menu.model.ts";

interface TriggerMenuObservation {
  readonly open: boolean;
  readonly value: string;
  readonly optionCount: number;
  readonly highlightedLabel: string | null;
  readonly activeDescendantLabel: string | null;
  readonly focusInField: boolean;
}

function projectTriggerMenuModel(snapshot: SnapshotFrom<typeof triggerMenuModel>): TriggerMenuObservation {
  const isOpen = snapshot.matches("open");
  const items = isOpen ? matchingPeople(snapshot.context.query) : [];
  const activeItem = isOpen && snapshot.context.activeIndex >= 0 ? items[snapshot.context.activeIndex] : undefined;
  return {
    open: isOpen,
    value: snapshot.context.value,
    optionCount: isOpen ? items.length : 0,
    highlightedLabel: activeItem?.label ?? null,
    activeDescendantLabel: isOpen && snapshot.context.navigated ? (activeItem?.label ?? null) : null,
    focusInField: true,
  };
}

function readObservation(el: Element, value: string): TriggerMenuObservation {
  const listbox = screen.queryByRole("listbox");
  const highlighted = document.querySelector('[role="option"][data-highlighted]');
  const activeId = el.getAttribute("aria-activedescendant");
  const activeEl = activeId ? document.getElementById(activeId) : null;
  return {
    open: listbox !== null,
    value,
    optionCount: listbox !== null ? screen.queryAllByRole("option").length : 0,
    highlightedLabel: highlighted?.textContent?.trim() ?? null,
    activeDescendantLabel: activeEl?.textContent?.trim() ?? null,
    focusInField: document.activeElement === el,
  };
}

const PROPERTY_EVENTS = {
  TYPE_TRIGGER: { generate: fc.constant({}), offModel: "unsendable" as const },
  TYPE_CHAR: {
    generate: fc.record({ char: fc.constantFrom<QueryChar>("a", "l", "z") }),
    offModel: "unsendable" as const,
  },
  BACKSPACE: { generate: fc.constant({}), offModel: "unsendable" as const },
  TYPE_SPACE: { generate: fc.constant({}), offModel: "unsendable" as const },
  ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" as const },
  ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" as const },
  COMMIT_ENTER: { generate: fc.constant({}), offModel: "unsendable" as const },
  COMMIT_TAB: { generate: fc.constant({}), offModel: "unsendable" as const },
  ESCAPE: { generate: fc.constant({}), offModel: "ignored" as const },
  REOPEN_SHORTCUT: { generate: fc.constant({}), offModel: "unsendable" as const },
};

function createTriggerMenuSut() {
  return createSut(triggerMenuModel, {
    create: () => {
      const view = render(TriggerMenuFixture);
      const field = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
      field().focus();

      return {
        events: {
          TYPE_TRIGGER: async () => {
            const el = field();
            if (document.activeElement !== el) el.focus();
            const prefix = el.value === "" || el.value.endsWith(" ") ? "" : " ";
            await userEvent.keyboard(`${prefix}@`);
          },
          TYPE_CHAR: async ({ char }) => {
            await userEvent.keyboard(char);
          },
          BACKSPACE: async () => {
            await userEvent.keyboard("{Backspace}");
          },
          TYPE_SPACE: async () => {
            await userEvent.keyboard(" ");
          },
          ARROW_DOWN: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          ARROW_UP: async () => {
            await userEvent.keyboard("{ArrowUp}");
          },
          COMMIT_ENTER: async () => {
            await userEvent.keyboard("{Enter}");
          },
          COMMIT_TAB: async () => {
            await userEvent.keyboard("{Tab}");
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
          REOPEN_SHORTCUT: async () => {
            await userEvent.keyboard("{Control>} {/Control}");
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: () => {
          const el = field();
          return readObservation(el, el.value);
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: projectTriggerMenuModel,
  });
}

function createAdapterTriggerMenuSut() {
  const triggers: readonly TriggerDefinition<DemoItem>[] = [{ char: "@", items: PEOPLE }];
  return createSut(triggerMenuModel, {
    create: () => {
      const harness = createHarnessEditor({ label: "Message" });
      const view = render(AdapterTriggerMenuFixture, {
        props: { mode: "injected", adapter: harness.adapter, triggers },
      });
      harness.mount(view.container);
      harness.setCaret(0);
      harness.element.focus();

      return {
        events: {
          TYPE_TRIGGER: async () => {
            if (document.activeElement !== harness.element) harness.element.focus();
            const current = harness.value();
            const prefix = current === "" || current.endsWith(" ") ? "" : " ";
            harness.setText(`${current}${prefix}@`, { user: true });
          },
          TYPE_CHAR: async ({ char }) => {
            harness.setText(`${harness.value()}${char}`, { user: true });
          },
          BACKSPACE: async () => {
            harness.setText(harness.value().slice(0, -1), { user: true });
          },
          TYPE_SPACE: async () => {
            harness.setText(`${harness.value()} `, { user: true });
          },
          ARROW_DOWN: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          ARROW_UP: async () => {
            await userEvent.keyboard("{ArrowUp}");
          },
          COMMIT_ENTER: async () => {
            await userEvent.keyboard("{Enter}");
          },
          COMMIT_TAB: async () => {
            await userEvent.keyboard("{Tab}");
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
          REOPEN_SHORTCUT: async () => {
            await userEvent.keyboard("{Control>} {/Control}");
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: () => readObservation(harness.element, harness.value()),
        dispose: () => {
          view.unmount();
          harness.dispose();
          cleanup();
        },
      };
    },
    projectModel: projectTriggerMenuModel,
  });
}

describe("JokiTriggerMenu model-based tests", () => {
  test("covers opening, filtering, empty-hidden recovery, arrows, Enter/Tab insertion, Escape dismissal, and Ctrl+Space reopen", async () => {
    const { coverage } = await testPaths(triggerMenuModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify({
          state: snapshot.value,
          query: snapshot.context.query.length > 2 ? "__long__" : snapshot.context.query,
          activeIndex: snapshot.context.activeIndex,
          navigated: snapshot.context.navigated,
          dismissed: snapshot.context.dismissedAt !== null,
        }),
      events: {
        TYPE_CHAR: [
          { case: "a", generate: fc.constant({ char: "a" as const }) },
          { case: "z", generate: fc.constant({ char: "z" as const }) },
        ],
      },
      cover: {
        requirements: {
          "type trigger, filter, arrow down, commit with Enter": [
            ({ event }) => event.type === "TYPE_TRIGGER",
            ({ event }) => event.type === "TYPE_CHAR" && event.char === "a",
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event }) => event.type === "COMMIT_ENTER",
          ],
          "type trigger, commit with Tab": [
            ({ event }) => event.type === "TYPE_TRIGGER",
            ({ event }) => event.type === "COMMIT_TAB",
          ],
          "type non-matching char hides list and Backspace reopens": [
            ({ event }) => event.type === "TYPE_TRIGGER",
            ({ event }) => event.type === "TYPE_CHAR" && event.char === "z",
            ({ event }) => event.type === "BACKSPACE",
          ],
          "Escape dismisses, typing stays closed, Ctrl+Space reopens": [
            ({ event }) => event.type === "TYPE_TRIGGER",
            ({ event }) => event.type === "ESCAPE",
            ({ event }) => event.type === "TYPE_CHAR" && event.char === "a",
            ({ event }) => event.type === "REOPEN_SHORTCUT",
          ],
          "space closes an open menu": [
            ({ event }) => event.type === "TYPE_TRIGGER",
            ({ event }) => event.type === "TYPE_SPACE",
          ],
        },
      },
      sut: createTriggerMenuSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of typing, navigation, dismissal, reopen, and insertion match the model", async () => {
    const { coverage } = await propertyTest(triggerMenuModel, {
      seed: 2026,
      numRuns: 12,
      maxCommands: 10,
      events: PROPERTY_EVENTS,
      sut: createTriggerMenuSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings over an injected TextEditorAdapter match the model", async () => {
    const { coverage } = await propertyTest(triggerMenuModel, {
      seed: 2027,
      numRuns: 10,
      maxCommands: 10,
      events: PROPERTY_EVENTS,
      sut: createAdapterTriggerMenuSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
