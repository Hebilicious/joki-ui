// Debounced, abortable, paginated async options loader for JokiCombobox.
//
// Designed from Vercel's ui-sdk async-options foundation (https://github.com/vercel-labs/ui,
// packages/core/src/foundation/lists/async-options.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor and XState v6.

import { useActorRef, useSelector } from "@xstate/vue";
import { onMounted } from "vue";
import { createCallbackLogic, setup, types } from "xstate";
import type { ComboboxStatus } from "./combobox-context.js";

export interface AsyncOptionsContext {
  readonly signal: AbortSignal;
  readonly page: number;
}

export type AsyncOptionsPage<Item> =
  | readonly Item[]
  | {
      readonly items: readonly Item[];
      readonly hasMore?: boolean | undefined;
    };

export type AsyncOptionsLoader<Item> = (
  query: string,
  context: AsyncOptionsContext,
) => Promise<AsyncOptionsPage<Item>>;

export interface AsyncOptionsConfig {
  readonly debounce?: number | undefined;
  readonly immediate?: boolean | undefined;
  readonly minLength?: number | undefined;
}

interface MachineInput {
  readonly load: AsyncOptionsLoader<unknown>;
  readonly debounce: number;
  readonly minLength: number;
}

interface MachineContext {
  readonly input: MachineInput;
  readonly query: string;
  readonly loadedQuery: string | null;
  readonly items: readonly unknown[];
  readonly error: unknown;
  readonly hasMore: boolean;
  readonly page: number;
  readonly requestedPage: number;
}

type MachineEvent =
  | { readonly type: "SET_QUERY"; readonly query: string }
  | { readonly type: "DEBOUNCE_ELAPSED" }
  | { readonly type: "RELOAD" }
  | { readonly type: "LOAD_MORE" }
  | { readonly type: "CANCEL" }
  | { readonly type: "LOADED"; readonly result: AsyncOptionsPage<unknown>; readonly page: number }
  | { readonly type: "FAILED"; readonly error: unknown };

type Payload<Type extends MachineEvent["type"]> = Omit<Extract<MachineEvent, { type: Type }>, "type">;

const debounceActor = createCallbackLogic<{ type: never }, { readonly ms: number }>(({ input, sendBack }) => {
  const timer = setTimeout(() => {
    sendBack({ type: "DEBOUNCE_ELAPSED" });
  }, Math.max(0, input.ms));
  return () => {
    clearTimeout(timer);
  };
});

const fetchActor = createCallbackLogic<
  { type: never },
  {
    readonly load: AsyncOptionsLoader<unknown>;
    readonly query: string;
    readonly page: number;
  }
>(({ input, sendBack }) => {
  const controller = new AbortController();
  input.load(input.query, { signal: controller.signal, page: input.page }).then(
    (result) => {
      if (!controller.signal.aborted) {
        sendBack({ type: "LOADED", result, page: input.page });
      }
    },
    (error: unknown) => {
      if (!controller.signal.aborted) {
        sendBack({ type: "FAILED", error });
      }
    },
  );
  return () => {
    controller.abort();
  };
});

function isTooShort(query: string, minLength: number): boolean {
  return query.trim().length < minLength;
}

function normalizePage(result: AsyncOptionsPage<unknown>): {
  readonly items: readonly unknown[];
  readonly hasMore: boolean;
} {
  return "items" in result
    ? { items: result.items, hasMore: Boolean(result.hasMore) }
    : { items: result, hasMore: false };
}

function resetShortQuery(context: MachineContext, query: string): MachineContext {
  return {
    ...context,
    query,
    loadedQuery: null,
    items: [],
    error: null,
    hasMore: false,
    page: 0,
    requestedPage: 0,
  };
}

function handleSetQuery(context: MachineContext, query: string, activeLoading: boolean) {
  if (query === context.query && activeLoading) return {};
  if (isTooShort(query, context.input.minLength)) {
    return { target: "idle" as const, context: resetShortQuery(context, query) };
  }
  return {
    target: context.input.debounce <= 0 ? ("loading" as const) : ("debouncing" as const),
    reenter: true,
    context: { ...context, query, error: null, requestedPage: 0 },
  };
}

function handleReload(context: MachineContext) {
  if (isTooShort(context.query, context.input.minLength)) {
    return { target: "idle" as const, context: resetShortQuery(context, context.query) };
  }
  return {
    target: "loading" as const,
    reenter: true,
    context: { ...context, error: null, requestedPage: 0 },
  };
}

function handleLoadMore(context: MachineContext, nextPage: number) {
  if (
    !context.hasMore ||
    context.loadedQuery !== context.query ||
    isTooShort(context.query, context.input.minLength)
  ) {
    return {};
  }
  return {
    target: "loading" as const,
    context: { ...context, error: null, requestedPage: nextPage },
  };
}

const asyncOptionsMachine = setup({
  schemas: {
    input: types<MachineInput>(),
    context: types<MachineContext>(),
    events: {
      SET_QUERY: types<Payload<"SET_QUERY">>(),
      DEBOUNCE_ELAPSED: types<Payload<"DEBOUNCE_ELAPSED">>(),
      RELOAD: types<Payload<"RELOAD">>(),
      LOAD_MORE: types<Payload<"LOAD_MORE">>(),
      CANCEL: types<Payload<"CANCEL">>(),
      LOADED: types<Payload<"LOADED">>(),
      FAILED: types<Payload<"FAILED">>(),
    },
  },
  actors: {
    debounceTimer: debounceActor,
    fetchPage: fetchActor,
  },
}).createMachine({
  id: "jokiAsyncOptions" as const,
  initial: "idle",
  context: ({ input }) => ({
    input,
    query: "",
    loadedQuery: null,
    items: [],
    error: null,
    hasMore: false,
    page: 0,
    requestedPage: 0,
  }),
  states: {
    idle: {
      on: {
        SET_QUERY: ({ context, event }) => handleSetQuery(context, event.query, false),
        RELOAD: ({ context }) => handleReload(context),
        LOAD_MORE: ({ context }) => handleLoadMore(context, context.page + 1),
      },
    },
    debouncing: {
      invoke: {
        src: "debounceTimer",
        input: ({ context }) => ({ ms: context.input.debounce }),
      },
      on: {
        DEBOUNCE_ELAPSED: ({ context }) => ({
          target: "loading",
          context: { ...context, error: null, requestedPage: 0 },
        }),
        SET_QUERY: ({ context, event }) => handleSetQuery(context, event.query, true),
        RELOAD: ({ context }) => handleReload(context),
        CANCEL: { target: "idle" },
      },
    },
    loading: {
      invoke: {
        src: "fetchPage",
        input: ({ context }) => ({
          load: context.input.load,
          query: context.query,
          page: context.requestedPage,
        }),
      },
      on: {
        SET_QUERY: ({ context, event }) => handleSetQuery(context, event.query, true),
        RELOAD: ({ context }) => handleReload(context),
        CANCEL: { target: "idle" },
        LOADED: ({ context, event }) => {
          const { items, hasMore } = normalizePage(event.result);
          return {
            target: "idle",
            context: {
              ...context,
              loadedQuery: context.query,
              items: event.page === 0 ? items : [...context.items, ...items],
              hasMore,
              page: event.page,
              error: null,
            },
          };
        },
        FAILED: ({ context, event }) => ({
          target: "error",
          context: { ...context, error: event.error },
        }),
      },
    },
    error: {
      on: {
        SET_QUERY: ({ context, event }) => handleSetQuery(context, event.query, false),
        RELOAD: ({ context }) => handleReload(context),
        LOAD_MORE: ({ context }) => handleLoadMore(context, context.requestedPage),
        CANCEL: { target: "idle" },
      },
    },
  },
});

export interface AsyncOptionsResult<Item> {
  readonly items: readonly Item[];
  readonly status: ComboboxStatus;
  readonly error: unknown;
  readonly hasMore: boolean;
  setQuery(next: string): void;
  reload(): void;
  loadMore(): void;
  cancel(): void;
}

export function useAsyncOptions<Item>(
  load: AsyncOptionsLoader<Item>,
  config: AsyncOptionsConfig = {},
): AsyncOptionsResult<Item> {
  const debounce = config.debounce ?? 200;
  const minLength = config.minLength ?? 0;
  const immediate = config.immediate ?? false;

  const actor = useActorRef(asyncOptionsMachine, {
    input: {
      load: load as AsyncOptionsLoader<unknown>,
      debounce,
      minLength,
    },
  });

  if (immediate && !isTooShort("", minLength)) {
    onMounted(() => {
      actor.send({ type: "RELOAD" });
    });
  }

  const items = useSelector(actor, (snapshot) => snapshot.context.items as readonly Item[]);
  const error = useSelector(actor, (snapshot) => snapshot.context.error);
  const hasMore = useSelector(actor, (snapshot) => snapshot.context.hasMore);
  const status = useSelector<typeof actor, ComboboxStatus>(actor, (snapshot) => {
    if (snapshot.matches("loading") || snapshot.matches("debouncing")) return "loading";
    if (snapshot.matches("error")) return "error";
    return "idle";
  });

  return {
    get items() {
      return items.value;
    },
    get status() {
      return status.value;
    },
    get error() {
      return error.value;
    },
    get hasMore() {
      return hasMore.value;
    },
    setQuery(next: string): void {
      actor.send({ type: "SET_QUERY", query: next });
    },
    reload(): void {
      actor.send({ type: "RELOAD" });
    },
    loadMore(): void {
      actor.send({ type: "LOAD_MORE" });
    },
    cancel(): void {
      actor.send({ type: "CANCEL" });
    },
  };
}
