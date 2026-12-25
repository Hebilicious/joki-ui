import { cleanup, render, screen, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import type { CommandPagesChangeDetails } from "../../src/command/command-pages-machine.js";
import { commandPagesModel, type CommandQuery } from "./command.model.ts";
import { commandsForPage, type PaletteCommand } from "./fixtures/command-pages-data.js";
import CommandPagesFixture from "./fixtures/CommandPagesFixture.vue";

interface CommandObservation {
  readonly pages: readonly string[];
  readonly query: string;
  readonly activeLabel: string | null;
  readonly optionLabels: readonly string[];
  readonly statusText: string;
  readonly lastSelected: string | null;
  readonly lastReason: string | null;
  readonly lastEscapePrevented: boolean | null;
  readonly focusInInput: boolean;
}

function createCommandPagesSut() {
  return createSut(commandPagesModel, {
    create: () => {
      const pages = shallowRef<readonly string[]>([]);
      let lastSelected: string | null = null;
      let lastReason: string | null = null;
      let lastEscapePrevented: boolean | null = null;

      const controller = new AbortController();
      document.addEventListener(
        "keydown",
        (event) => {
          if (event.key === "Escape") lastEscapePrevented = event.defaultPrevented;
        },
        { signal: controller.signal },
      );

      const view = render(
        withProps(CommandPagesFixture, () => ({
          pages: pages.value,
          "onUpdate:pages": (next: readonly string[]) => {
            pages.value = [...next];
          },
          onPagesChange: (_next: readonly string[], details: CommandPagesChangeDetails) => {
            lastReason = details.reason;
          },
          onSelect: (item: PaletteCommand) => {
            lastSelected = item.id;
          },
        })),
      );

      const inputEl = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Search commands" });
      inputEl().focus();

      return {
        events: {
          TYPE: async ({ query }) => {
            const input = inputEl();
            if (input.value === query) return;
            await userEvent.clear(input);
            if (query !== "") await userEvent.type(input, query);
          },
          ARROW_DOWN: async () => {
            inputEl().focus();
            await userEvent.keyboard("{ArrowDown}");
          },
          ARROW_UP: async () => {
            inputEl().focus();
            await userEvent.keyboard("{ArrowUp}");
          },
          ENTER: async () => {
            inputEl().focus();
            await userEvent.keyboard("{Enter}");
          },
          BACKSPACE: async () => {
            inputEl().focus();
            await userEvent.keyboard("{Backspace}");
          },
          ESCAPE: async () => {
            inputEl().focus();
            await userEvent.keyboard("{Escape}");
          },
          SYNC_PAGES: async ({ pages: next }) => {
            pages.value = [...next];
            await nextTick();
          },
        },
        settle: async () => {
          await nextTick();
          await nextTick();
        },
        read: (): CommandObservation => {
          const input = inputEl();
          const activeId = input.getAttribute("aria-activedescendant");
          const activeEl = activeId ? document.getElementById(activeId) : null;
          const optionLabels = screen.queryAllByRole("option").map((el) => el.textContent?.trim() ?? "");
          return {
            pages: [...pages.value],
            query: input.value,
            activeLabel: activeEl?.textContent?.trim() ?? null,
            optionLabels,
            statusText: screen.getByRole("status").textContent?.trim() ?? "",
            lastSelected,
            lastReason,
            lastEscapePrevented,
            focusInInput: document.activeElement === input,
          };
        },
        dispose: () => {
          controller.abort();
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): CommandObservation => {
      const { pages, query, active, lastSelected, lastReason, lastEscapePrevented } = snapshot.context;
      const items = commandsForPage(pages.at(-1) ?? null, query);
      const activeItem = active >= 0 ? items[active] : undefined;
      const currentPage = pages.at(-1) ?? null;
      const countLabel = items.length === 1 ? "1 result" : `${items.length} results`;
      return {
        pages: [...pages],
        query,
        activeLabel: activeItem?.label ?? null,
        optionLabels: items.map((item) => item.label),
        statusText: currentPage === null ? countLabel : `${currentPage}: ${countLabel}`,
        lastSelected,
        lastReason,
        lastEscapePrevented,
        focusInInput: true,
      };
    },
  });
}

describe("JokiCommand pages model-based tests", () => {
  test("covers nested pages, query restoration on Backspace and Escape, Escape precedence, external sync, and leaf selection", async () => {
    const { coverage } = await testPaths(commandPagesModel, {
      samples: 1,
      serializeState: (snapshot) =>
        JSON.stringify([
          snapshot.value,
          snapshot.context.pages,
          snapshot.context.queries,
          snapshot.context.query,
          snapshot.context.active,
        ]),
      events: {
        TYPE: [
          { case: "them", generate: fc.constant({ query: "them" as const }) },
          { case: "acc", generate: fc.constant({ query: "acc" as const }) },
          { case: "da", generate: fc.constant({ query: "da" as const }) },
        ],
        SYNC_PAGES: [{ case: "theme", generate: fc.constant({ pages: ["theme"] as readonly string[] }) }],
      },
      cover: {
        requirements: {
          "type query, open theme page, open accent page, Backspace back restoring query": [
            ({ event }) => event.type === "TYPE" && event.query === "them",
            ({ event, snapshots }) =>
              event.type === "ENTER" && snapshots.at(-1)!.context.pages.join("/") === "theme",
            ({ event }) => event.type === "TYPE" && event.query === "acc",
            ({ event, snapshots }) =>
              event.type === "ENTER" && snapshots.at(-1)!.context.pages.join("/") === "theme/accent",
            ({ event, snapshots }) =>
              event.type === "BACKSPACE" &&
              snapshots.at(-1)!.context.pages.join("/") === "theme" &&
              snapshots.at(-1)!.context.query === "acc",
          ],
          "Escape clears text on a page first, then pops the page, then bubbles at root": [
            ({ event }) => event.type === "SYNC_PAGES" && event.pages.join("/") === "theme",
            ({ event }) => event.type === "TYPE" && event.query === "da",
            ({ event, snapshots }) =>
              event.type === "ESCAPE" &&
              snapshots.at(-1)!.context.pages.join("/") === "theme" &&
              snapshots.at(-1)!.context.query === "" &&
              snapshots.at(-1)!.context.lastEscapePrevented === true,
            ({ event, snapshots }) =>
              event.type === "ESCAPE" &&
              snapshots.at(-1)!.context.pages.length === 0 &&
              snapshots.at(-1)!.context.lastReason === "escape-key",
            ({ event, snapshots }) =>
              event.type === "ESCAPE" && snapshots.at(-1)!.context.lastEscapePrevented === false,
          ],
          "navigate inside a page and select a leaf command": [
            ({ event }) => event.type === "SYNC_PAGES" && event.pages.join("/") === "theme",
            ({ event }) => event.type === "ARROW_DOWN",
            ({ event, snapshots }) =>
              event.type === "ENTER" && snapshots.at(-1)!.context.lastSelected === "dark",
          ],
        },
      },
      sut: createCommandPagesSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of typing, arrows, Enter, Backspace, Escape, and external page sync match the model", async () => {
    const { coverage } = await propertyTest(commandPagesModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        TYPE: {
          generate: fc.record({
            query: fc.constantFrom<CommandQuery>("", "them", "acc", "da", "zzz"),
          }),
        },
        ARROW_DOWN: { generate: fc.constant({}) },
        ARROW_UP: { generate: fc.constant({}) },
        ENTER: { generate: fc.constant({}) },
        BACKSPACE: { generate: fc.constant({}) },
        ESCAPE: { generate: fc.constant({}) },
        SYNC_PAGES: {
          generate: fc.record({
            pages: fc.constantFrom<readonly string[]>([], ["theme"], ["theme", "accent"], ["status"]),
          }),
        },
      },
      sut: createCommandPagesSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
