import { cleanup, render, within, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledPagination, { type PaginationApi } from "./fixtures/ControlledPagination.vue";
import {
  modelCurrentPage,
  modelItems,
  modelPageCount,
  paginationModel,
  TOTAL_ITEMS,
  type PageSizeOption,
} from "./pagination.model.ts";

interface PaginationObservation {
  readonly current: readonly string[];
  readonly range: readonly string[];
  readonly firstDisabled: boolean;
  readonly previousDisabled: boolean;
  readonly nextDisabled: boolean;
  readonly lastDisabled: boolean;
  readonly rootDisabled: boolean;
  readonly lastAction: string;
}

function createPaginationSut(controlled: boolean) {
  return createSut(paginationModel, {
    create: () => {
      const page = shallowRef<number | undefined>(controlled ? 1 : undefined);
      const pageSize = shallowRef<PageSizeOption>(10);
      const disabled = shallowRef(false);
      const cancelPage = shallowRef<number | null>(null);
      let api: PaginationApi | undefined;

      const view = render(
        withProps(ControlledPagination, () => ({
          page: page.value,
          total: TOTAL_ITEMS,
          pageSize: pageSize.value,
          disabled: disabled.value,
          cancelPage: cancelPage.value,
          onUpdatePage: (next: number) => {
            if (controlled) page.value = next;
          },
          onReady: (nextApi: PaginationApi) => {
            api = nextApi;
          },
        })),
      );

      const nav = () => within(view.container).getByRole("navigation", { name: "Results pages" });
      const button = (name: string) => within(nav()).queryByRole("button", { name });

      return {
        events: {
          CLICK_PAGE: async ({ page: target }) => {
            const btn = button(String(target));
            if (btn) await userEvent.click(btn, { force: true });
          },
          KEY_ENTER_PAGE: async ({ page: target }) => {
            const btn = button(String(target));
            if (btn) {
              btn.focus();
              await userEvent.keyboard("{Enter}");
            }
          },
          KEY_SPACE_PAGE: async ({ page: target }) => {
            const btn = button(String(target));
            if (btn) {
              btn.focus();
              await userEvent.keyboard(" ");
            }
          },
          NEXT: async () => {
            const btn = button("Next page");
            if (btn) await userEvent.click(btn, { force: true });
          },
          PREVIOUS: async () => {
            const btn = button("Previous page");
            if (btn) await userEvent.click(btn, { force: true });
          },
          FIRST: async () => {
            const btn = button("First page");
            if (btn) await userEvent.click(btn, { force: true });
          },
          LAST: async () => {
            const btn = button("Last page");
            if (btn) await userEvent.click(btn, { force: true });
          },
          IMPERATIVE_SET: async ({ page: target }) => {
            api?.setPage(target);
          },
          SET_PAGE_SIZE: async ({ pageSize: nextSize }) => {
            pageSize.value = nextSize;
          },
          SET_DISABLED: async ({ disabled: nextDisabled }) => {
            disabled.value = nextDisabled;
          },
          SET_CANCEL_PAGE: async ({ cancelPage: nextCancel }) => {
            cancelPage.value = nextCancel;
          },
          CONTROL_PAGE: async ({ page: nextPage }) => {
            if (controlled) page.value = nextPage;
          },
        },
        settle: async () => {
          await nextTick();
          await Promise.resolve();
          await nextTick();
        },
        read: (): PaginationObservation => {
          const root = nav();
          const current = [...root.querySelectorAll('[aria-current="page"]')].map(
            (el) => el.textContent?.trim() ?? "",
          );
          const range = [...root.querySelectorAll("li")]
            .map((li) => li.textContent?.trim() ?? "")
            .filter((text) => text !== "" && !["First", "Previous", "Next", "Last"].includes(text));
          const isDisabled = (label: string) => button(label)?.getAttribute("aria-disabled") === "true";
          return {
            current,
            range,
            firstDisabled: isDisabled("First page"),
            previousDisabled: isDisabled("Previous page"),
            nextDisabled: isDisabled("Next page"),
            lastDisabled: isDisabled("Last page"),
            rootDisabled: root.hasAttribute("data-disabled"),
            lastAction: within(view.container).getByRole("status", { name: "Last action" }).textContent ?? "",
          };
        },
        dispose: () => {
          view.unmount();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): PaginationObservation => {
      const ctx = snapshot.context;
      const current = modelCurrentPage(ctx);
      const count = modelPageCount(ctx);
      const startDisabled = ctx.disabled || current === 1;
      const endDisabled = ctx.disabled || current === count;
      return {
        current: [String(current)],
        range: modelItems(ctx).map((item) => (typeof item === "number" ? String(item) : "…")),
        firstDisabled: startDisabled,
        previousDisabled: startDisabled,
        nextDisabled: endDisabled,
        lastDisabled: endDisabled,
        rootDisabled: ctx.disabled,
        lastAction: ctx.lastAction,
      };
    },
  });
}

describe("JokiPagination model-based tests", () => {
  test("uncontrolled widget covers clicks, keyboard, bounds, cancel, disabled, imperative, and pageSize clamping", async () => {
    const { coverage } = await testPaths(paginationModel, {
      samples: 1,
      events: {
        CLICK_PAGE: [{ case: "page5", generate: fc.constant({ page: 5 }) }],
        KEY_ENTER_PAGE: [{ case: "page10", generate: fc.constant({ page: 10 }) }],
        KEY_SPACE_PAGE: [{ case: "page2", generate: fc.constant({ page: 2 }) }],
        IMPERATIVE_SET: [{ case: "page8", generate: fc.constant({ page: 8 }) }],
        SET_PAGE_SIZE: [
          { case: "25", generate: fc.constant({ pageSize: 25 as const }) },
          { case: "50", generate: fc.constant({ pageSize: 50 as const }) },
        ],
        SET_DISABLED: [
          { case: "true", generate: fc.constant({ disabled: true }) },
          { case: "false", generate: fc.constant({ disabled: false }) },
        ],
        SET_CANCEL_PAGE: [
          { case: "9", generate: fc.constant({ cancelPage: 9 }) },
          { case: "null", generate: fc.constant({ cancelPage: null }) },
        ],
      },
      cover: {
        requirements: {
          "walk range, cancel, disable, imperative jump, and shrink pageSize": [
            ({ event }) => event.type === "CLICK_PAGE" && event.page === 5,
            ({ event }) => event.type === "NEXT",
            ({ event }) => event.type === "KEY_ENTER_PAGE" && event.page === 10,
            ({ event }) => event.type === "NEXT",
            ({ event }) => event.type === "SET_CANCEL_PAGE" && event.cancelPage === 9,
            ({ event }) => event.type === "PREVIOUS",
            ({ event }) => event.type === "SET_CANCEL_PAGE" && event.cancelPage === null,
            ({ event }) => event.type === "SET_DISABLED" && event.disabled === true,
            ({ event }) => event.type === "FIRST",
            ({ event }) => event.type === "IMPERATIVE_SET" && event.page === 8,
            ({ event }) => event.type === "SET_PAGE_SIZE" && event.pageSize === 25,
            ({ event }) => event.type === "SET_DISABLED" && event.disabled === false,
            ({ event }) => event.type === "KEY_SPACE_PAGE" && event.page === 2,
            ({ event }) => event.type === "SET_PAGE_SIZE" && event.pageSize === 50,
            ({ event }) => event.type === "LAST",
            ({ event }) => event.type === "FIRST",
          ],
        },
      },
      sut: createPaginationSut(false),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of controlled v-model, clicks, keys, pageSize, cancel, and disabled match model", async () => {
    const { coverage } = await propertyTest(paginationModel, {
      seed: 2092,
      numRuns: 14,
      maxCommands: 10,
      events: {
        CLICK_PAGE: fc.record({ page: fc.integer({ min: 1, max: 10 }) }),
        KEY_ENTER_PAGE: fc.record({ page: fc.integer({ min: 1, max: 10 }) }),
        KEY_SPACE_PAGE: fc.record({ page: fc.integer({ min: 1, max: 10 }) }),
        NEXT: fc.constant({}),
        PREVIOUS: fc.constant({}),
        FIRST: fc.constant({}),
        LAST: fc.constant({}),
        IMPERATIVE_SET: fc.record({ page: fc.integer({ min: 1, max: 10 }) }),
        SET_PAGE_SIZE: fc.record({ pageSize: fc.constantFrom<PageSizeOption>(10, 25, 50) }),
        SET_DISABLED: fc.record({ disabled: fc.boolean() }),
        SET_CANCEL_PAGE: fc.record({ cancelPage: fc.constantFrom<number | null>(null, 2, 5) }),
        CONTROL_PAGE: fc.record({ page: fc.integer({ min: 1, max: 10 }) }),
      },
      sut: createPaginationSut(true),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
