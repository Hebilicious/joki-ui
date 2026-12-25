import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import type { ComboboxStatus } from "../../src/combobox/combobox-context.js";
import CountryCombobox, { type CountryOption } from "./fixtures/CountryCombobox.vue";
import {
  COMBOBOX_PRESETS,
  comboboxModel,
  type ComboboxPresetName,
  type CountryValue,
} from "./combobox.model.ts";

interface ComboboxObservation {
  readonly open: boolean;
  readonly chosen: CountryValue | null;
  readonly inputValue: string;
  readonly expanded: string | null;
  readonly activeLabel: string | null;
  readonly ariaBusy: boolean;
  readonly loadMoreCount: number;
  readonly focusOnInput: boolean;
  readonly danglingDescendant: boolean;
}

function createComboboxSut() {
  return createSut(comboboxModel, {
    create: () => {
      const options = shallowRef<readonly CountryOption[]>(COMBOBOX_PRESETS.base);
      const status = shallowRef<ComboboxStatus>("idle");
      const chosen = shallowRef<CountryValue | null>("fr");
      let loadMoreCount = 0;

      const view = render(
        withProps(CountryCombobox, () => ({
          options: options.value,
          status: status.value,
          modelValue: chosen.value,
          "onUpdate:modelValue": (next: string | null) => {
            chosen.value = next as CountryValue | null;
          },
          onLoadMore: () => {
            loadMoreCount += 1;
          },
        })),
      );

      const inputEl = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Country" });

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
          TYPE: async ({ text }) => {
            const input = inputEl();
            if (document.activeElement !== input) {
              input.focus();
              input.setSelectionRange(input.value.length, input.value.length);
            }
            await userEvent.keyboard(text);
          },
          CLEAR_TEXT: async () => {
            const input = inputEl();
            if (input.value === "") return;
            await userEvent.clear(input);
          },
          ARROW_DOWN: async () => {
            await userEvent.keyboard("{ArrowDown}");
          },
          ARROW_UP: async () => {
            await userEvent.keyboard("{ArrowUp}");
          },
          OPTIONS_CHANGED: async ({ preset }) => {
            options.value = COMBOBOX_PRESETS[preset];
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
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): ComboboxObservation => {
          const input = inputEl();
          const listbox = screen.queryByRole("listbox");
          const activeId = input.getAttribute("aria-activedescendant");
          const activeEl = activeId ? document.getElementById(activeId) : null;
          return {
            open: listbox !== null,
            chosen: chosen.value,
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
    projectModel: (snapshot): ComboboxObservation => {
      const { preset, status, chosen, inputValue, highlightedKey, loadMoreCount, focusOnInput } = snapshot.context;
      const isOpen = snapshot.matches("open");
      const activeOption =
        isOpen && highlightedKey !== null
          ? COMBOBOX_PRESETS[preset].find((item) => item.value === highlightedKey && !item.disabled)
          : undefined;
      return {
        open: isOpen,
        chosen,
        inputValue,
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

describe("JokiCombobox model-based tests", () => {
  test("covers clearing, Escape restoration, Tab dismissal, status aria-busy, and loadMore", async () => {
    const { coverage } = await testPaths(comboboxModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify({
          v: snapshot.value,
          s: snapshot.context.status,
          c: snapshot.context.chosen,
          e: snapshot.context.inputValue === "",
          l: snapshot.context.loadMoreCount > 0,
        }),
      events: {
        TYPE: [{ case: "b", generate: fc.constant({ text: "b" as const }) }],
        OPTIONS_CHANGED: [{ case: "replaced", generate: fc.constant({ preset: "replaced" as const }) }],
        SET_STATUS: [
          { case: "loading", generate: fc.constant({ status: "loading" as const }) },
          { case: "error", generate: fc.constant({ status: "error" as const }) },
        ],
      },
      cover: {
        requirements: {
          "open with ArrowUp triggers loadMore on last option": [
            ({ event, snapshots }) =>
              event.type === "OPEN_ARROW_UP" &&
              snapshots.at(-1)!.context.loadMoreCount > snapshots[0]!.context.loadMoreCount,
          ],
          "clear text then Escape restores chosen value and label": [
            ({ event }) => event.type === "OPEN_ARROW_DOWN",
            ({ event }) => event.type === "CLEAR_TEXT",
            ({ event, snapshots }) =>
              event.type === "ESCAPE" &&
              snapshots[0]!.context.chosen === null &&
              snapshots.at(-1)!.context.chosen === "fr" &&
              snapshots.at(-1)!.context.inputValue === "France",
          ],
          "clear text then Tab keeps value cleared": [
            ({ event }) => event.type === "OPEN_ARROW_DOWN",
            ({ event }) => event.type === "CLEAR_TEXT",
            ({ event, snapshots }) =>
              event.type === "DISMISS_TAB" &&
              snapshots.at(-1)!.context.chosen === null &&
              snapshots.at(-1)!.context.inputValue === "",
          ],
          "loading status sets aria-busy while open": ({ event, snapshots }) =>
            event.type === "SET_STATUS" && event.status === "loading" && snapshots.at(-1)!.matches("open"),
        },
      },
      sut: createComboboxSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("covers dynamic option reorder and replacement while open", async () => {
    const { coverage } = await testPaths(comboboxModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify({
          v: snapshot.value,
          p: snapshot.context.preset,
          h: snapshot.context.highlightedKey,
        }),
      events: {
        TYPE: [{ case: "b", generate: fc.constant({ text: "b" as const }) }],
        OPTIONS_CHANGED: [
          { case: "reordered", generate: fc.constant({ preset: "reordered" as const }) },
          { case: "replaced", generate: fc.constant({ preset: "replaced" as const }) },
        ],
        SET_STATUS: [{ case: "idle", generate: fc.constant({ status: "idle" as const }) }],
      },
      cover: {
        requirements: {
          "reorder options while open preserves highlighted option": [
            ({ event }) => event.type === "OPEN_ARROW_DOWN",
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event, snapshots }) =>
              event.type === "OPTIONS_CHANGED" &&
              event.preset === "reordered" &&
              snapshots[0]!.context.highlightedKey === "au" &&
              snapshots.at(-1)!.context.highlightedKey === "au",
          ],
          "replace options removing highlighted option clears highlight safely": [
            ({ event }) => event.type === "OPEN_ARROW_DOWN",
            ({ event, snapshots }) =>
              event.type === "OPTIONS_CHANGED" &&
              event.preset === "replaced" &&
              snapshots[0]!.context.highlightedKey === "ar" &&
              snapshots.at(-1)!.context.highlightedKey === null,
          ],
        },
      },
      sut: createComboboxSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of typing, arrows, dynamic options, status, commits, escapes, and tabs match the model", async () => {
    const { coverage } = await propertyTest(comboboxModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        OPEN_ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        OPEN_ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        TYPE: { generate: fc.record({ text: fc.constantFrom("b" as const, "fr" as const) }) },
        CLEAR_TEXT: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_DOWN: { generate: fc.constant({}), offModel: "unsendable" },
        ARROW_UP: { generate: fc.constant({}), offModel: "unsendable" },
        OPTIONS_CHANGED: {
          generate: fc.record({
            preset: fc.constantFrom<ComboboxPresetName>("base", "reordered", "replaced", "empty"),
          }),
        },
        SET_STATUS: {
          generate: fc.record({
            status: fc.constantFrom<ComboboxStatus>("idle", "loading", "error"),
          }),
        },
        COMMIT_ENTER: { generate: fc.constant({}), offModel: "unsendable" },
        ESCAPE: { generate: fc.constant({}), offModel: "ignored" },
        DISMISS_TAB: { generate: fc.constant({}), offModel: "unsendable" },
      },
      sut: createComboboxSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
