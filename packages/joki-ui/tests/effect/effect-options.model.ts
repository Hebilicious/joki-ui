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
  states: {
    idle: {
      on: {
        QUERY_A: ({ context }) =>
          context.query === "a"
            ? {}
            : {
                target: "debouncing",
                context: { ...context, query: "a", errorCode: null, requestedPage: 0 },
              },
        QUERY_B: ({ context }) =>
          context.query === "b"
            ? {}
            : {
                target: "debouncing",
                context: { ...context, query: "b", errorCode: null, requestedPage: 0 },
              },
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
        RESOLVE_STALE: ({ context }) =>
          context.stalePending ? { context: { ...context, stalePending: false } } : {},
      },
    },
    debouncing: {
      on: {
        QUERY_A: ({ context }) =>
          context.query === "a"
            ? {}
            : { target: "debouncing", context: { ...context, query: "a", errorCode: null, requestedPage: 0 } },
        QUERY_B: ({ context }) =>
          context.query === "b"
            ? {}
            : { target: "debouncing", context: { ...context, query: "b", errorCode: null, requestedPage: 0 } },
        ADVANCE_DEBOUNCE: { target: "fetching" },
        RELOAD: ({ context }) => ({
          target: "fetching",
          context: { ...context, errorCode: null, requestedPage: 0 },
        }),
        CANCEL: { target: "idle" },
        RESOLVE_STALE: ({ context }) =>
          context.stalePending ? { context: { ...context, stalePending: false } } : {},
      },
    },
    fetching: {
      on: {
        QUERY_A: ({ context }) =>
          context.query === "a"
            ? {}
            : {
                target: "debouncing",
                context: {
                  ...context,
                  query: "a",
                  errorCode: null,
                  requestedPage: 0,
                  stalePending: true,
                },
              },
        QUERY_B: ({ context }) =>
          context.query === "b"
            ? {}
            : {
                target: "debouncing",
                context: {
                  ...context,
                  query: "b",
                  errorCode: null,
                  requestedPage: 0,
                  stalePending: true,
                },
              },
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
        RESOLVE_STALE: ({ context }) =>
          context.stalePending ? { context: { ...context, stalePending: false } } : {},
      },
    },
    error: {
      on: {
        QUERY_A: ({ context }) =>
          context.query === "a"
            ? {}
            : {
                target: "debouncing",
                context: { ...context, query: "a", errorCode: null, requestedPage: 0 },
              },
        QUERY_B: ({ context }) =>
          context.query === "b"
            ? {}
            : {
                target: "debouncing",
                context: { ...context, query: "b", errorCode: null, requestedPage: 0 },
              },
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
        RESOLVE_STALE: ({ context }) =>
          context.stalePending ? { context: { ...context, stalePending: false } } : {},
      },
    },
  },
});
