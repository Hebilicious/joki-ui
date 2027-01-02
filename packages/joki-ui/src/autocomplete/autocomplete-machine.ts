// Explicit state machine for JokiAutocomplete popup lifecycle, provisional inline/arrow preview
// accept-vs-revert modes, key-based highlight tracking, and paginated loadMore deduplication.
//
// Designed from Vercel's ui-sdk Autocomplete (https://github.com/vercel-labs/ui,
// packages/core/src/components/autocomplete/autocomplete-api.ts and foundation/lists/autocomplete-core.ts,
// at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under
// the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0).
// joki-ui's code is its own, written for Vue Vapor and XState v6.

import { setup, types } from "xstate";
import type { AutocompleteStatus } from "./autocomplete-context.js";

export type AutocompleteHighlightSource = "none" | "user" | "auto";

export interface AutocompleteMachineInput {
  readonly submitInput: (event?: Event) => void;
  readonly acceptInline: () => void;
  readonly revertToQuery: (event?: Event) => void;
  readonly loadMore: () => void;
  readonly canOpenChange?: ((open: boolean) => boolean) | undefined;
}

export interface AutocompleteMachineContext {
  readonly input: AutocompleteMachineInput;
  readonly highlightedKey: string | null;
  readonly highlightSource: AutocompleteHighlightSource;
  readonly lastLoadMoreSignature: string | null;
}

export type AutocompleteMachineEvent =
  | {
      readonly type: "OPEN";
      readonly highlightedKey: string | null;
      readonly highlightSource: AutocompleteHighlightSource;
      readonly lastItemKey: string | null;
      readonly itemsSignature: string | null;
      readonly status: AutocompleteStatus;
    }
  | {
      readonly type: "INPUT";
      readonly completed: boolean;
      readonly highlightedKey: string | null;
      readonly highlightSource: AutocompleteHighlightSource;
      readonly lastItemKey: string | null;
      readonly itemsSignature: string | null;
      readonly status: AutocompleteStatus;
    }
  | {
      readonly type: "HIGHLIGHT";
      readonly key: string | null;
      readonly source: AutocompleteHighlightSource;
      readonly previewed: boolean;
      readonly lastItemKey: string | null;
      readonly itemsSignature: string | null;
      readonly status: AutocompleteStatus;
    }
  | {
      readonly type: "ITEMS_SYNC";
      readonly highlightedKey: string | null;
      readonly highlightSource: AutocompleteHighlightSource;
      readonly itemsSignature: string | null;
    }
  | { readonly type: "ACCEPT_INLINE" }
  | { readonly type: "EXTERNAL_VALUE" }
  | { readonly type: "COMMIT" }
  | {
      readonly type: "COMMIT_INPUT";
      readonly event?: Event | undefined;
    }
  | {
      readonly type: "ESCAPE";
      readonly event?: Event | undefined;
    }
  | { readonly type: "DISMISS" }
  | { readonly type: "CLEAR" };

type Payload<Type extends AutocompleteMachineEvent["type"]> = Omit<
  Extract<AutocompleteMachineEvent, { type: Type }>,
  "type"
>;

function shouldLoadMore(
  lastSignature: string | null,
  itemsSignature: string | null,
  status: AutocompleteStatus,
): boolean {
  if (itemsSignature === null || status === "loading") return false;
  return itemsSignature !== lastSignature || status === "error";
}

function maybeTriggerLoadMore(
  context: AutocompleteMachineContext,
  highlightedKey: string | null,
  lastItemKey: string | null,
  itemsSignature: string | null,
  status: AutocompleteStatus,
  enqueueLoadMore: () => void,
): string | null {
  if (
    highlightedKey !== null &&
    lastItemKey !== null &&
    highlightedKey === lastItemKey &&
    shouldLoadMore(context.lastLoadMoreSignature, itemsSignature, status)
  ) {
    enqueueLoadMore();
    return itemsSignature;
  }
  return context.lastLoadMoreSignature;
}

function closeToClosed(context: AutocompleteMachineContext, run?: () => void) {
  if (context.input.canOpenChange?.(false) === false) return undefined;
  run?.();
  return {
    target: "#jokiAutocomplete.closed" as const,
    context: {
      ...context,
      highlightedKey: null,
      highlightSource: "none" as const,
    },
  };
}

function syncedLoadMoreSignature(
  lastLoadMoreSignature: string | null,
  itemsSignature: string | null,
): string | null {
  return itemsSignature !== lastLoadMoreSignature ? null : lastLoadMoreSignature;
}

function inputTransition(
  context: AutocompleteMachineContext,
  event: Extract<AutocompleteMachineEvent, { type: "INPUT" }>,
  enqueueLoadMore: () => void,
) {
  const lastLoadMoreSignature = maybeTriggerLoadMore(
    context,
    event.highlightedKey,
    event.lastItemKey,
    event.itemsSignature,
    event.status,
    enqueueLoadMore,
  );
  return {
    target: event.completed ? ("#jokiAutocomplete.open.previewing" as const) : ("#jokiAutocomplete.open.idle" as const),
    context: {
      ...context,
      highlightedKey: event.highlightedKey,
      highlightSource: event.highlightSource,
      lastLoadMoreSignature,
    },
  };
}

function highlightTransition(
  context: AutocompleteMachineContext,
  event: Extract<AutocompleteMachineEvent, { type: "HIGHLIGHT" }>,
  enqueueLoadMore: () => void,
) {
  const lastLoadMoreSignature = maybeTriggerLoadMore(
    context,
    event.key,
    event.lastItemKey,
    event.itemsSignature,
    event.status,
    enqueueLoadMore,
  );
  const nextContext: AutocompleteMachineContext = {
    ...context,
    highlightedKey: event.key,
    highlightSource: event.source,
    lastLoadMoreSignature,
  };
  if (event.previewed) {
    return { target: "#jokiAutocomplete.open.previewing" as const, context: nextContext };
  }
  return { context: nextContext };
}

export const autocompleteMachine = setup({
  schemas: {
    input: types<AutocompleteMachineInput>(),
    context: types<AutocompleteMachineContext>(),
    events: {
      OPEN: types<Payload<"OPEN">>(),
      INPUT: types<Payload<"INPUT">>(),
      HIGHLIGHT: types<Payload<"HIGHLIGHT">>(),
      ITEMS_SYNC: types<Payload<"ITEMS_SYNC">>(),
      ACCEPT_INLINE: types<Payload<"ACCEPT_INLINE">>(),
      EXTERNAL_VALUE: types<Payload<"EXTERNAL_VALUE">>(),
      COMMIT: types<Payload<"COMMIT">>(),
      COMMIT_INPUT: types<Payload<"COMMIT_INPUT">>(),
      ESCAPE: types<Payload<"ESCAPE">>(),
      DISMISS: types<Payload<"DISMISS">>(),
      CLEAR: types<Payload<"CLEAR">>(),
    },
  },
  actions: {
    submitInput: (
      { context }: { context: AutocompleteMachineContext },
      params: { readonly event?: Event | undefined },
    ) => {
      context.input.submitInput(params.event);
    },
    acceptInline: ({ context }: { context: AutocompleteMachineContext }) => {
      context.input.acceptInline();
    },
    revertToQuery: (
      { context }: { context: AutocompleteMachineContext },
      params: { readonly event?: Event | undefined },
    ) => {
      context.input.revertToQuery(params.event);
    },
    loadMore: ({ context }: { context: AutocompleteMachineContext }) => {
      context.input.loadMore();
    },
  },
}).createMachine({
  id: "jokiAutocomplete" as const,
  initial: "closed",
  context: ({ input }) => ({
    input,
    highlightedKey: null,
    highlightSource: "none",
    lastLoadMoreSignature: null,
  }),
  states: {
    closed: {
      on: {
        OPEN: (args, enq) => {
          const { context, event } = args;
          if (context.input.canOpenChange?.(true) === false) return undefined;
          const lastLoadMoreSignature = maybeTriggerLoadMore(
            context,
            event.highlightedKey,
            event.lastItemKey,
            event.itemsSignature,
            event.status,
            () => enq(args.actions.loadMore, args),
          );
          return {
            target: "open.idle",
            context: {
              ...context,
              highlightedKey: event.highlightedKey,
              highlightSource: event.highlightSource,
              lastLoadMoreSignature,
            },
          };
        },
        INPUT: (args, enq) => {
          if (args.context.input.canOpenChange?.(true) === false) return undefined;
          return inputTransition(args.context, args.event, () => enq(args.actions.loadMore, args));
        },
        ITEMS_SYNC: ({ context, event }) => ({
          context: {
            ...context,
            lastLoadMoreSignature: syncedLoadMoreSignature(context.lastLoadMoreSignature, event.itemsSignature),
          },
        }),
      },
    },
    open: {
      initial: "idle",
      on: {
        INPUT: (args, enq) => inputTransition(args.context, args.event, () => enq(args.actions.loadMore, args)),
        HIGHLIGHT: (args, enq) =>
          highlightTransition(args.context, args.event, () => enq(args.actions.loadMore, args)),
        ITEMS_SYNC: ({ context, event }) => ({
          context: {
            ...context,
            highlightedKey: event.highlightedKey,
            highlightSource: event.highlightSource,
            lastLoadMoreSignature: syncedLoadMoreSignature(context.lastLoadMoreSignature, event.itemsSignature),
          },
        }),
        COMMIT: ({ context }) => closeToClosed(context),
        CLEAR: ({ context }) => closeToClosed(context),
      },
      states: {
        idle: {
          on: {
            COMMIT_INPUT: (args, enq) => {
              enq(args.actions.submitInput, args, { event: args.event.event });
              return closeToClosed(args.context);
            },
            ESCAPE: ({ context }) => closeToClosed(context),
            DISMISS: ({ context }) => closeToClosed(context),
          },
        },
        previewing: {
          on: {
            ACCEPT_INLINE: (args, enq) => {
              enq(args.actions.acceptInline, args);
              return { target: "idle" };
            },
            EXTERNAL_VALUE: { target: "idle" },
            COMMIT_INPUT: (args, enq) => {
              enq(args.actions.acceptInline, args);
              enq(args.actions.submitInput, args, { event: args.event.event });
              return closeToClosed(args.context) ?? { target: "idle" };
            },
            ESCAPE: (args, enq) =>
              closeToClosed(args.context, () =>
                enq(args.actions.revertToQuery, args, { event: args.event.event }),
              ),
            DISMISS: (args, enq) => closeToClosed(args.context, () => enq(args.actions.acceptInline, args)),
          },
        },
      },
    },
  },
});
