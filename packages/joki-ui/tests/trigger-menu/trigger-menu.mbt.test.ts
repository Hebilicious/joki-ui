import { cleanup, render, screen } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import type { EditorChange, TextEditorAdapter, TextRange, TriggerDefinition } from "../../src/index.js";
import AdapterTriggerMenuFixture from "./fixtures/AdapterTriggerMenuFixture.vue";
import { PEOPLE, type DemoItem } from "./fixtures/demo-data.js";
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
        read: (): TriggerMenuObservation => {
          const el = field();
          const listbox = screen.queryByRole("listbox");
          const highlighted = document.querySelector('[role="option"][data-highlighted]');
          const activeId = el.getAttribute("aria-activedescendant");
          const activeEl = activeId ? document.getElementById(activeId) : null;
          return {
            open: listbox !== null,
            value: el.value,
            optionCount: listbox !== null ? screen.queryAllByRole("option").length : 0,
            highlightedLabel: highlighted?.textContent?.trim() ?? null,
            activeDescendantLabel: activeEl?.textContent?.trim() ?? null,
            focusInField: document.activeElement === el,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): TriggerMenuObservation => {
      const isOpen = snapshot.matches("open");
      const items = isOpen ? matchingPeople(snapshot.context.query) : [];
      const activeItem =
        isOpen && snapshot.context.activeIndex >= 0 ? items[snapshot.context.activeIndex] : undefined;
      return {
        open: isOpen,
        value: snapshot.context.value,
        optionCount: isOpen ? items.length : 0,
        highlightedLabel: activeItem?.label ?? null,
        activeDescendantLabel: isOpen && snapshot.context.navigated ? (activeItem?.label ?? null) : null,
        focusInField: true,
      };
    },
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
      events: {
        TYPE_TRIGGER: { generate: fc.constant({}), offModel: "unsendable" },
        TYPE_CHAR: {
          generate: fc.record({ char: fc.constantFrom<QueryChar>("a", "l", "z") }),
          offModel: "unsendable",
        },
        BACKSPACE: { generate: fc.constant({}), offModel: "unsendable" },
        TYPE_SPACE: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        COMMIT_ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        COMMIT_TAB: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        REOPEN_SHORTCUT: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createTriggerMenuSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings over an injected TextEditorAdapter match the model", async () => {
    const triggers: readonly TriggerDefinition<DemoItem>[] = [{ char: "@", items: PEOPLE }];
    const adapterSut = createSut(triggerMenuModel, {
      create: () => {
        const listeners = new Set<(change: EditorChange) => void>();
        const el = document.createElement("div");
        el.setAttribute("contenteditable", "true");
        el.setAttribute("role", "textbox");
        el.setAttribute("tabindex", "0");
        el.setAttribute("aria-label", "Message");
        const mountedEl = shallowRef<HTMLElement | undefined>(undefined);
        let value = "";
        let sel: TextRange | null = { start: 0, end: 0 };

        const emit = (change: EditorChange) => {
          for (const listener of listeners) listener(change);
        };

        const applyUserEdit = (next: string) => {
          const prev = value;
          let prefix = 0;
          const shortest = Math.min(prev.length, next.length);
          while (prefix < shortest && prev[prefix] === next[prefix]) prefix += 1;
          let suffix = 0;
          while (suffix < shortest - prefix && prev[prev.length - 1 - suffix] === next[next.length - 1 - suffix]) {
            suffix += 1;
          }
          const range: TextRange = { start: prefix, end: prev.length - suffix };
          const inserted = next.slice(prefix, next.length - suffix);
          value = next;
          sel = { start: value.length, end: value.length };
          el.textContent = value;
          emit({ type: "input", range, inserted, user: true });
        };

        const adapter: TextEditorAdapter = {
          get element() {
            return mountedEl.value;
          },
          textBefore(length) {
            if (sel === null) return null;
            const offset = Math.max(0, sel.end - length);
            return { text: value.slice(offset, sel.end), offset };
          },
          selection: () => sel,
          rectAt: () => ({ x: 80, y: 60, width: 0, height: 20 }),
          replace(range, content) {
            const inserted = typeof content === "string" ? content : content.label;
            value = value.slice(0, range.start) + inserted + value.slice(range.end);
            const nextCaret = range.start + inserted.length;
            sel = { start: nextCaret, end: nextCaret };
            el.textContent = value;
            emit({ type: "input", range, inserted, user: false });
          },
          subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
          },
          composing: () => false,
        };

        const view = render(AdapterTriggerMenuFixture, {
          props: { mode: "injected", adapter, triggers },
        });
        view.container.prepend(el);
        mountedEl.value = el;
        el.focus();

        return {
          events: {
            TYPE_TRIGGER: async () => {
              if (document.activeElement !== el) el.focus();
              const prefix = value === "" || value.endsWith(" ") ? "" : " ";
              applyUserEdit(`${value}${prefix}@`);
            },
            TYPE_CHAR: async ({ char }) => {
              applyUserEdit(`${value}${char}`);
            },
            BACKSPACE: async () => {
              applyUserEdit(value.slice(0, -1));
            },
            TYPE_SPACE: async () => {
              applyUserEdit(`${value} `);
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
          read: (): TriggerMenuObservation => {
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
          },
          dispose: () => {
            view.unmount();
            el.remove();
            mountedEl.value = undefined;
            cleanup();
          },
        };
      },
      projectModel: (snapshot): TriggerMenuObservation => {
        const isOpen = snapshot.matches("open");
        const items = isOpen ? matchingPeople(snapshot.context.query) : [];
        const activeItem =
          isOpen && snapshot.context.activeIndex >= 0 ? items[snapshot.context.activeIndex] : undefined;
        return {
          open: isOpen,
          value: snapshot.context.value,
          optionCount: isOpen ? items.length : 0,
          highlightedLabel: activeItem?.label ?? null,
          activeDescendantLabel: isOpen && snapshot.context.navigated ? (activeItem?.label ?? null) : null,
          focusInField: true,
        };
      },
    });

    const { coverage } = await propertyTest(triggerMenuModel, {
      seed: 2027,
      numRuns: 10,
      maxCommands: 10,
      events: {
        TYPE_TRIGGER: { generate: fc.constant({}), offModel: "unsendable" },
        TYPE_CHAR: {
          generate: fc.record({ char: fc.constantFrom<QueryChar>("a", "l", "z") }),
          offModel: "unsendable",
        },
        BACKSPACE: { generate: fc.constant({}), offModel: "unsendable" },
        TYPE_SPACE: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        COMMIT_ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        COMMIT_TAB: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        REOPEN_SHORTCUT: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: adapterSut,
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
