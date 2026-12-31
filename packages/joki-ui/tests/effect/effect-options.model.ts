import { setup, types } from "xstate";

export interface EffectOptionsModelContext {
  readonly query: string;
  readonly loadedQuery: string | null;
  readonly items: readonly string[];
  readonly hasMore: boolean;
  readonly page: number;
  readonly requestedPage: number;
  readonly errorCode: number | null;
  readonly stalePending: boolean;
}

function setQueryTransition(
  context: EffectOptionsModelContext,
  query: "a" | "b",
  markStale: boolean,
) {
  if (context.query === query) return {};
  return {
    target: "debouncing" as const,
    context: {
      ...context,
      query,
      errorCode: null,
      requestedPage: 0,
      ...(markStale ? { stalePending: true } : {}),
    },
  };
}

export const effectOptionsModel = setup({
  schemas: {
    context: types<EffectOptionsModelContext>(),
    events: {
      QUERY_A: types<{}>(),
      QUERY_B: types<{}>(),
      ADVANCE_DEBOUNCE: types<{}>(),
      RESOLVE_ACTIVE: types<{}>(),
      FAIL_ACTIVE: types<{}>(),
      RESOLVE_STALE: types<{}>(),
      LOAD_MORE: types<{}>(),
      RELOAD: types<{}>(),
      CANCEL: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiEffectOptionsModel" as const,
  initial: "idle",
  context: {
    query: "",
    loadedQuery: null,
    items: [],
    hasMore: false,
    page: 0,
    requestedPage: 0,
    errorCode: null,
    stalePending: false,
  },
  on: {
    RESOLVE_STALE: ({ context }) =>
      context.stalePending ? { context: { ...context, stalePending: false } } : {},
  },
  states: {
    idle: {
      on: {
        QUERY_A: ({ context }) => setQueryTransition(context, "a", false),
        QUERY_B: ({ context }) => setQueryTransition(context, "b", false),
        RELOAD: ({ context }) => ({
          target: "fetching",
          context: { ...context, errorCode: null, requestedPage: 0 },
        }),
        LOAD_MORE: ({ context }) => {
          if (!context.hasMore || context.loadedQuery !== context.query) return {};
          return {
            target: "fetching",
            context: { ...context, errorCode: null, requestedPage: context.page + 1 },
          };
        },
      },
    },
    debouncing: {
      on: {
        QUERY_A: ({ context }) => setQueryTransition(context, "a", false),
        QUERY_B: ({ context }) => setQueryTransition(context, "b", false),
        ADVANCE_DEBOUNCE: { target: "fetching" },
        RELOAD: ({ context }) => ({
          target: "fetching",
          context: { ...context, errorCode: null, requestedPage: 0 },
        }),
        CANCEL: { target: "idle" },
      },
    },
    fetching: {
      on: {
        QUERY_A: ({ context }) => setQueryTransition(context, "a", true),
        QUERY_B: ({ context }) => setQueryTransition(context, "b", true),
        RESOLVE_ACTIVE: ({ context }) => {
          const label = `${context.query}:p${context.requestedPage}`;
          const items = context.requestedPage === 0 ? [label] : [...context.items, label];
          return {
            target: "idle",
            context: {
              ...context,
              loadedQuery: context.query,
              items,
              hasMore: context.requestedPage === 0,
              page: context.requestedPage,
              errorCode: null,
            },
          };
        },
        FAIL_ACTIVE: ({ context }) => ({
          target: "error",
          context: { ...context, errorCode: 503 },
        }),
        RELOAD: ({ context }) => ({
          target: "fetching",
          context: {
            ...context,
            errorCode: null,
            requestedPage: 0,
            stalePending: true,
          },
        }),
        CANCEL: ({ context }) => ({
          target: "idle",
          context: {
            ...context,
            stalePending: true,
          },
        }),
      },
    },
    error: {
      on: {
        QUERY_A: ({ context }) => setQueryTransition(context, "a", false),
        QUERY_B: ({ context }) => setQueryTransition(context, "b", false),
        RELOAD: ({ context }) => ({
          target: "fetching",
          context: { ...context, errorCode: null, requestedPage: 0 },
        }),
        LOAD_MORE: ({ context }) => {
          if (!context.hasMore || context.loadedQuery !== context.query) return {};
          return {
            target: "fetching",
            context: { ...context, errorCode: null },
          };
        },
        CANCEL: { target: "idle" },
      },
    },
  },
});
