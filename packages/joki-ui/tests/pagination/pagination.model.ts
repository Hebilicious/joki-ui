import { setup, types } from "xstate";

export const TOTAL_ITEMS = 100;
export type PageSizeOption = 10 | 25 | 50;
export type ModelRangeEntry = number | "…";

const RANGE_FOR_TEN_PAGES: Readonly<Record<number, readonly ModelRangeEntry[]>> = {
  1: [1, 2, 3, 4, 5, "…", 10],
  2: [1, 2, 3, 4, 5, "…", 10],
  3: [1, 2, 3, 4, 5, "…", 10],
  4: [1, 2, 3, 4, 5, "…", 10],
  5: [1, "…", 4, 5, 6, "…", 10],
  6: [1, "…", 5, 6, 7, "…", 10],
  7: [1, "…", 6, 7, 8, 9, 10],
  8: [1, "…", 6, 7, 8, 9, 10],
  9: [1, "…", 6, 7, 8, 9, 10],
  10: [1, "…", 6, 7, 8, 9, 10],
};

export interface PaginationModelContext {
  readonly rawPage: number;
  readonly pageSize: PageSizeOption;
  readonly disabled: boolean;
  readonly cancelPage: number | null;
  readonly lastAction: string;
}

export function modelPageCount(context: PaginationModelContext): number {
  return context.pageSize === 10 ? 10 : context.pageSize === 25 ? 4 : 2;
}

export function modelCurrentPage(context: PaginationModelContext): number {
  const max = modelPageCount(context);
  if (!Number.isFinite(context.rawPage)) return 1;
  return Math.min(Math.max(Math.round(context.rawPage), 1), max);
}

export function modelItems(context: PaginationModelContext): readonly ModelRangeEntry[] {
  const count = modelPageCount(context);
  if (count === 2) return [1, 2];
  if (count === 4) return [1, 2, 3, 4];
  return RANGE_FOR_TEN_PAGES[modelCurrentPage(context)]!;
}

function transitionPage(
  context: PaginationModelContext,
  targetPage: number,
  reason: string,
  userInitiated: boolean,
): PaginationModelContext {
  if (userInitiated && context.disabled) return context;
  const max = modelPageCount(context);
  const target = Number.isFinite(targetPage) ? Math.min(Math.max(Math.round(targetPage), 1), max) : 1;
  if (target === modelCurrentPage(context)) return context;
  if (context.cancelPage !== null && target === context.cancelPage) return context;
  return {
    ...context,
    rawPage: target,
    lastAction: `${target}:${reason}`,
  };
}

export const paginationModel = setup({
  schemas: {
    context: types<PaginationModelContext>(),
    events: {
      CLICK_PAGE: types<{ readonly page: number }>(),
      KEY_ENTER_PAGE: types<{ readonly page: number }>(),
      KEY_SPACE_PAGE: types<{ readonly page: number }>(),
      NEXT: types<{}>(),
      PREVIOUS: types<{}>(),
      FIRST: types<{}>(),
      LAST: types<{}>(),
      IMPERATIVE_SET: types<{ readonly page: number }>(),
      SET_PAGE_SIZE: types<{ readonly pageSize: PageSizeOption }>(),
      SET_DISABLED: types<{ readonly disabled: boolean }>(),
      SET_CANCEL_PAGE: types<{ readonly cancelPage: number | null }>(),
      CONTROL_PAGE: types<{ readonly page: number }>(),
    },
  },
}).createMachine({
  id: "jokiPaginationWidget" as const,
  initial: "ready",
  context: {
    rawPage: 1,
    pageSize: 10,
    disabled: false,
    cancelPage: null,
    lastAction: "",
  },
  states: {
    ready: {
      on: {
        CLICK_PAGE: ({ context, event }) => ({
          context: modelItems(context).includes(event.page)
            ? transitionPage(context, event.page, "item-press", true)
            : context,
        }),
        KEY_ENTER_PAGE: ({ context, event }) => ({
          context: modelItems(context).includes(event.page)
            ? transitionPage(context, event.page, "item-press", true)
            : context,
        }),
        KEY_SPACE_PAGE: ({ context, event }) => ({
          context: modelItems(context).includes(event.page)
            ? transitionPage(context, event.page, "item-press", true)
            : context,
        }),
        NEXT: ({ context }) => ({
          context: transitionPage(context, modelCurrentPage(context) + 1, "next-press", true),
        }),
        PREVIOUS: ({ context }) => ({
          context: transitionPage(context, modelCurrentPage(context) - 1, "previous-press", true),
        }),
        FIRST: ({ context }) => ({
          context: transitionPage(context, 1, "first-press", true),
        }),
        LAST: ({ context }) => ({
          context: transitionPage(context, modelPageCount(context), "last-press", true),
        }),
        IMPERATIVE_SET: ({ context, event }) => ({
          context: transitionPage(context, event.page, "imperative", false),
        }),
        SET_PAGE_SIZE: ({ context, event }) => ({
          context: { ...context, pageSize: event.pageSize },
        }),
        SET_DISABLED: ({ context, event }) => ({
          context: { ...context, disabled: event.disabled },
        }),
        SET_CANCEL_PAGE: ({ context, event }) => ({
          context: { ...context, cancelPage: event.cancelPage },
        }),
        CONTROL_PAGE: ({ context, event }) => ({
          context: { ...context, rawPage: event.page },
        }),
      },
    },
  },
});
