import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import type { AutocompleteStatus } from "../../src/autocomplete/autocomplete-context.js";
import FruitAutocomplete, { type FruitOption } from "./fixtures/FruitAutocomplete.vue";
import {
  AUTOCOMPLETE_PRESETS,
  autocompleteModel,
  type AutocompletePresetName,
} from "./autocomplete.model.ts";

interface AutocompleteObservation {
  readonly open: boolean;
  readonly inputValue: string;
  readonly expanded: string | null;
  readonly activeLabel: string | null;
  readonly ariaBusy: boolean;
  readonly loadMoreCount: number;
  readonly focusOnInput: boolean;
  readonly danglingDescendant: boolean;
}

function createAutocompleteSut() {
  return createSut(autocompleteModel, {
    create: () => {
      const items = shallowRef<readonly FruitOption[]>(AUTOCOMPLETE_PRESETS.base);
      const status = shallowRef<AutocompleteStatus>("idle");
      let loadMoreCount = 0;

      const view = render(
        withProps(FruitAutocomplete, () => ({
          items: items.value,
          status: status.value,
          inlineComplete: true,
          onLoadMore: () => {
            loadMoreCount += 1;
          },
        })),
      );

      const inputEl = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Fruit" });

      return {
        events: {
          OPEN_ARROW_DOWN: async () => {
            inputEl().focus();
            await userEvent.keyboard("{ArrowDown}");
          },
          OPEN_ARROW_UP: async () => {
            inputEl().focus();
            await userEvent.keyboard("{ArrowUp}");
          },
          TYPE: async ({ char }) => {
            const input = inputEl();
            if (document.activeElement !== input) {
              input.focus();
              input.setSelectionRange(input.value.length, input.value.length);
            }
            await userEvent.keyboard(char);
          },
          ACCEPT_INLINE: async () => {
            await userEvent.keyboard("{ArrowRight}");
          },
          ARROW_DOWN: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          ARROW_UP: async () => {
            await userEvent.keyboard("{ArrowUp}");
          },
          ITEMS_CHANGED: async ({ preset }) => {
            items.value = AUTOCOMPLETE_PRESETS[preset];
            await nextTick();
          },
          SET_STATUS: async ({ status: next }) => {
            status.value = next;
            await nextTick();
          },
          COMMIT_ENTER: async () => {
            await userEvent.keyboard("{Enter}");
          },
          ESCAPE: async () => {
            await userEvent.keyboard("{Escape}");
          },
          DISMISS_TAB: async () => {
            await userEvent.tab();
          },
          CLEAR_CLICK: async () => {
            const button = screen.queryByRole("button", { name: "Clear" });
            if (button !== null) await userEvent.click(button);
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): AutocompleteObservation => {
          const input = inputEl();
          const listbox = screen.queryByRole("listbox");
          const activeId = input.getAttribute("aria-activedescendant");
          const activeEl = activeId ? document.getElementById(activeId) : null;
          return {
            open: listbox !== null,
            inputValue: input.value,
            expanded: input.getAttribute("aria-expanded"),
            activeLabel: activeEl?.textContent?.trim() ?? null,
            ariaBusy: listbox?.getAttribute("aria-busy") === "true",
            loadMoreCount,
            focusOnInput: document.activeElement === input,
            danglingDescendant: activeId !== null && activeEl === null,
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): AutocompleteObservation => {
      const { preset, status, value, query, highlightedKey, loadMoreCount, focusOnInput } = snapshot.context;
      const isOpen = snapshot.matches("open");
      const needle = query.toLowerCase();
      const visible =
        query === ""
          ? AUTOCOMPLETE_PRESETS[preset]
          : AUTOCOMPLETE_PRESETS[preset].filter((item) => item.label.toLowerCase().includes(needle));
      const activeOption =
        isOpen && highlightedKey !== null
          ? visible.find((item) => item.value === highlightedKey && !item.disabled)
          : undefined;
      return {
        open: isOpen,
        inputValue: value,
        expanded: isOpen ? "true" : "false",
        activeLabel: activeOption?.label ?? null,
        ariaBusy: isOpen && status === "loading",
        loadMoreCount,
        focusOnInput,
        danglingDescendant: false,
      };
    },
  });
}

describe("JokiAutocomplete model-based tests", () => {
  test("covers inline completion revert, ArrowRight accept, arrow preview revert, loadMore, and aria-busy", async () => {
    const { coverage } = await testPaths(autocompleteModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify({
          v: snapshot.value,
          s: snapshot.context.status,
          q: snapshot.context.query.length > 0,
          eq: snapshot.context.value === snapshot.context.query,
          l: snapshot.context.loadMoreCount > 0,
        }),
      events: {
        TYPE: [
          { case: "l", generate: fc.constant({ char: "l" as const }) },
          { case: "z", generate: fc.constant({ char: "z" as const }) },
        ],
        ITEMS_CHANGED: [{ case: "replaced", generate: fc.constant({ preset: "replaced" as const }) }],
        SET_STATUS: [
          { case: "loading", generate: fc.constant({ status: "loading" as const }) },
          { case: "error", generate: fc.constant({ status: "error" as const }) },
        ],
      },
      cover: {
        requirements: {
          "inline completion then Escape reverts to typed query": [
            ({ event, snapshots }) =>
              event.type === "TYPE" &&
              event.char === "l" &&
              snapshots.at(-1)!.matches({ open: "previewing" }) &&
              snapshots.at(-1)!.context.value === "lemon",
            ({ event, snapshots }) =>
              event.type === "ESCAPE" &&
              snapshots.at(-1)!.matches("closed") &&
              snapshots.at(-1)!.context.value === "l",
          ],
          "inline completion accepted by ArrowRight survives Escape": [
            ({ event, snapshots }) =>
              event.type === "TYPE" &&
              event.char === "l" &&
              snapshots.at(-1)!.matches({ open: "previewing" }) &&
              snapshots.at(-1)!.context.value === "lemon",
            ({ event, snapshots }) =>
              event.type === "ACCEPT_INLINE" &&
              snapshots.at(-1)!.matches({ open: "idle" }),
            ({ event, snapshots }) =>
              event.type === "ESCAPE" &&
              snapshots.at(-1)!.matches("closed") &&
              snapshots.at(-1)!.context.value === "lemon",
          ],
          "arrow preview then Escape reverts to typed query": [
            ({ event }) => event.type === "TYPE" && event.char === "l",
            ({ event, snapshots }) =>
              event.type === "ARROW_DOWN" &&
              snapshots.at(-1)!.matches({ open: "previewing" }) &&
              snapshots.at(-1)!.context.value === "Lime",
            ({ event, snapshots }) =>
              event.type === "ESCAPE" &&
              snapshots.at(-1)!.matches("closed") &&
              snapshots.at(-1)!.context.value === "l",
          ],
          "open with ArrowUp triggers loadMore on last item": [
            ({ event, snapshots }) =>
              event.type === "OPEN_ARROW_UP" &&
              snapshots.at(-1)!.context.loadMoreCount > snapshots[0]!.context.loadMoreCount,
          ],
          "loading status sets aria-busy while open": ({ event, snapshots }) =>
            event.type === "SET_STATUS" && event.status === "loading" && snapshots.at(-1)!.matches("open"),
        },
      },
      sut: createAutocompleteSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("covers dynamic item reorder and replacement while open", async () => {
    const { coverage } = await testPaths(autocompleteModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify({
          v: snapshot.value,
          p: snapshot.context.preset,
          h: snapshot.context.highlightedKey,
        }),
      events: {
        TYPE: [{ case: "z", generate: fc.constant({ char: "z" as const }) }],
        ITEMS_CHANGED: [
          { case: "reordered", generate: fc.constant({ preset: "reordered" as const }) },
          { case: "replaced", generate: fc.constant({ preset: "replaced" as const }) },
        ],
        SET_STATUS: [{ case: "idle", generate: fc.constant({ status: "idle" as const }) }],
      },
      cover: {
        requirements: {
          "reorder items while open preserves highlighted item": [
            ({ event }) => event.type === "OPEN_ARROW_DOWN",
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event, snapshots }) =>
              event.type === "ITEMS_CHANGED" &&
              event.preset === "reordered" &&
              snapshots[0]!.context.highlightedKey === "apricot" &&
              snapshots.at(-1)!.context.highlightedKey === "apricot",
          ],
          "replace items removing highlighted item clears highlight safely": [
            ({ event }) => event.type === "OPEN_ARROW_DOWN",
            ({ event, snapshots }) =>
              event.type === "ITEMS_CHANGED" &&
              event.preset === "replaced" &&
              snapshots[0]!.context.highlightedKey === "apple" &&
              snapshots.at(-1)!.context.highlightedKey === null,
          ],
        },
      },
      sut: createAutocompleteSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of typing, inline completion, arrows, dynamic items, commits, escapes, tabs, and clears match the model", async () => {
    const { coverage } = await propertyTest(autocompleteModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        OPEN_ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        OPEN_ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        TYPE: { generate: fc.record({ char: fc.constantFrom("l" as const, "z" as const) }) },
        ACCEPT_INLINE: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        ITEMS_CHANGED: {
          generate: fc.record({
            preset: fc.constantFrom<AutocompletePresetName>("base", "reordered", "replaced", "empty"),
          }),
        },
        SET_STATUS: {
          generate: fc.record({
            status: fc.constantFrom<AutocompleteStatus>("idle", "loading", "error"),
          }),
        },
        COMMIT_ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        DISMISS_TAB: { generate: fc.constant({}), offModel: "unsendable" },
        CLEAR_CLICK: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createAutocompleteSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
