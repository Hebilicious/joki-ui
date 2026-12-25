// Explicit state machine for JokiAutocomplete popup lifecycle, inline-completion and arrow-preview
// modes, key-based highlight tracking, and paginated loadMore deduplication.
//
// Designed from Vercel's ui-sdk Autocomplete (https://github.com/vercel-labs/ui,
// packages/core/src/components/autocomplete/autocomplete-api.ts and foundation/lists/autocomplete-core.ts,
// at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under
// the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0).
// joki-ui's code is its own, written for Vue Vapor and XState v6.

import { setup, types } from "xstate";
import type { AutocompleteOpenChangeReason, AutocompleteStatus } from "./autocomplete-context.js";

export type AutocompleteHighlightSource = "none" | "user" | "auto";

export interface AutocompleteMachineInput {
  readonly commit: (key: string, event?: Event) => void;
  readonly submitInput: (event?: Event) => void;
  readonly fillIn: (key: string, event?: Event) => void;
  readonly acceptInline: () => void;
  readonly revertToQuery: (event?: Event) => void;
  readonly clear: (event?: Event) => void;
  readonly loadMore: () => void;
}

export interface AutocompleteMachineContext {
  readonly input: AutocompleteMachineInput;
  readonly highlightedKey: string | null;
  readonly highlightSource: AutocompleteHighlightSource;
  readonly lastLoadMoreSignature: string | null;
  readonly lastOpenReason: AutocompleteOpenChangeReason;
}

export type AutocompleteMachineEvent =
  | {
      readonly type: "OPEN";
      readonly highlightedKey: string | null;
      readonly highlightSource: AutocompleteHighlightSource;
      readonly lastItemKey: string | null;
      readonly itemsSignature: string | null;
      readonly status: AutocompleteStatus;
      readonly reason: AutocompleteOpenChangeReason;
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
      readonly fillInline: boolean;
      readonly lastItemKey: string | null;
      readonly itemsSignature: string | null;
      readonly status: AutocompleteStatus;
      readonly event?: Event | undefined;
    }
  | {
      readonly type: "ITEMS_SYNC";
      readonly highlightedKey: string | null;
      readonly highlightSource: AutocompleteHighlightSource;
      readonly itemsSignature: string | null;
    }
  | { readonly type: "ACCEPT_INLINE" }
  | { readonly type: "EXTERNAL_VALUE" }
  | {
      readonly type: "COMMIT";
      readonly key?: string | undefined;
      readonly event?: Event | undefined;
    }
  | {
      readonly type: "COMMIT_INPUT";
      readonly event?: Event | undefined;
    }
  | {
      readonly type: "ESCAPE";
      readonly event?: Event | undefined;
    }
  | {
      readonly type: "DISMISS";
      readonly reason: AutocompleteOpenChangeReason;
    }
  | {
      readonly type: "CLEAR";
      readonly event?: Event | undefined;
    };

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

function closedContext(
  context: AutocompleteMachineContext,
  reason: AutocompleteOpenChangeReason,
): AutocompleteMachineContext {
  return {
    ...context,
    highlightedKey: null,
    highlightSource: "none",
    lastOpenReason: reason,
  };
}

function closeToClosed(
  context: AutocompleteMachineContext,
  reason: AutocompleteOpenChangeReason,
  run?: () => void,
) {
  run?.();
  return { target: "#jokiAutocomplete.closed" as const, context: closedContext(context, reason) };
}

function syncedLoadMoreSignature(
  lastLoadMoreSignature: string | null,
  itemsSignature: string | null,
): string | null {
  return itemsSignature !== lastLoadMoreSignature ? null : lastLoadMoreSignature;
}

function inputContext(
  context: AutocompleteMachineContext,
  event: Extract<AutocompleteMachineEvent, { type: "INPUT" }>,
  enqueueLoadMore: () => void,
): AutocompleteMachineContext {
  const lastLoadMoreSignature = maybeTriggerLoadMore(
    context,
    event.highlightedKey,
    event.lastItemKey,
    event.itemsSignature,
    event.status,
    enqueueLoadMore,
  );
  return {
    ...context,
    highlightedKey: event.highlightedKey,
    highlightSource: event.highlightSource,
    lastLoadMoreSignature,
    lastOpenReason: "input-change",
  };
}

function highlightTransition(
  context: AutocompleteMachineContext,
  event: Extract<AutocompleteMachineEvent, { type: "HIGHLIGHT" }>,
  enqueueLoadMore: () => void,
  enqueueFillIn: (key: string) => void,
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
  if (event.fillInline && event.source === "user" && event.key !== null) {
    enqueueFillIn(event.key);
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
    commit: (
      { context }: { context: AutocompleteMachineContext },
      params: { readonly key: string; readonly event?: Event | undefined },
    ) => {
      context.input.commit(params.key, params.event);
    },
    submitInput: (
      { context }: { context: AutocompleteMachineContext },
      params: { readonly event?: Event | undefined },
    ) => {
      context.input.submitInput(params.event);
    },
    fillIn: (
      { context }: { context: AutocompleteMachineContext },
      params: { readonly key: string; readonly event?: Event | undefined },
    ) => {
      context.input.fillIn(params.key, params.event);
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
    clear: (
      { context }: { context: AutocompleteMachineContext },
      params: { readonly event?: Event | undefined },
    ) => {
      context.input.clear(params.event);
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
    lastOpenReason: "imperative",
  }),
  states: {
    closed: {
      on: {
        OPEN: (args, enq) => {
          const { context, event } = args;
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
              lastOpenReason: event.reason,
            },
          };
        },
        INPUT: (args, enq) => ({
          target: args.event.completed ? "open.inlineCompleted" : "open.idle",
          context: inputContext(args.context, args.event, () => enq(args.actions.loadMore, args)),
        }),
        ITEMS_SYNC: ({ context, event }) => ({
          context: {
            ...context,
            lastLoadMoreSignature: syncedLoadMoreSignature(context.lastLoadMoreSignature, event.itemsSignature),
          },
        }),
        CLEAR: (args, enq) => {
          enq(args.actions.clear, args, { event: args.event.event });
          return { context: closedContext(args.context, "clear-press") };
        },
      },
    },
    open: {
      initial: "idle",
      on: {
        HIGHLIGHT: (args, enq) =>
          highlightTransition(
            args.context,
            args.event,
            () => enq(args.actions.loadMore, args),
            (key) => enq(args.actions.fillIn, args, { key, event: args.event.event }),
          ),
        ITEMS_SYNC: ({ context, event }) => ({
          context: {
            ...context,
            highlightedKey: event.highlightedKey,
            highlightSource: event.highlightSource,
            lastLoadMoreSignature: syncedLoadMoreSignature(context.lastLoadMoreSignature, event.itemsSignature),
          },
        }),
        COMMIT: (args, enq) => {
          const key = args.event.key ?? args.context.highlightedKey;
          if (key === null) return {};
          return closeToClosed(args.context, "item-press", () =>
            enq(args.actions.commit, args, { key, event: args.event.event }),
          );
        },
        CLEAR: (args, enq) =>
          closeToClosed(args.context, "clear-press", () =>
            enq(args.actions.clear, args, { event: args.event.event }),
          ),
      },
      states: {
        idle: {
          on: {
            INPUT: (args, enq) => {
              const nextContext = inputContext(args.context, args.event, () => enq(args.actions.loadMore, args));
              return args.event.completed ? { target: "inlineCompleted", context: nextContext } : { context: nextContext };
            },
            COMMIT_INPUT: (args, enq) =>
              closeToClosed(args.context, "input-commit", () =>
                enq(args.actions.submitInput, args, { event: args.event.event }),
              ),
            ESCAPE: ({ context }) => closeToClosed(context, "escape-key"),
            DISMISS: ({ context, event }) => closeToClosed(context, event.reason),
          },
        },
        inlineCompleted: {
          on: {
            INPUT: (args, enq) => {
              const nextContext = inputContext(args.context, args.event, () => enq(args.actions.loadMore, args));
              return args.event.completed ? { context: nextContext } : { target: "idle", context: nextContext };
            },
            ACCEPT_INLINE: (args, enq) => {
              enq(args.actions.acceptInline, args);
              return { target: "idle" };
            },
            EXTERNAL_VALUE: { target: "idle" },
            COMMIT_INPUT: (args, enq) =>
              closeToClosed(args.context, "input-commit", () => {
                enq(args.actions.acceptInline, args);
                enq(args.actions.submitInput, args, { event: args.event.event });
              }),
            ESCAPE: (args, enq) =>
              closeToClosed(args.context, "escape-key", () =>
                enq(args.actions.revertToQuery, args, { event: args.event.event }),
              ),
            DISMISS: (args, enq) =>
              closeToClosed(args.context, args.event.reason, () => enq(args.actions.acceptInline, args)),
          },
        },
        previewing: {
          on: {
            INPUT: (args, enq) => {
              const nextContext = inputContext(args.context, args.event, () => enq(args.actions.loadMore, args));
              return args.event.completed
                ? { target: "inlineCompleted", context: nextContext }
                : { target: "idle", context: nextContext };
            },
            ACCEPT_INLINE: (args, enq) => {
              enq(args.actions.acceptInline, args);
              return { target: "idle" };
            },
            EXTERNAL_VALUE: { target: "idle" },
            COMMIT_INPUT: (args, enq) =>
              closeToClosed(args.context, "input-commit", () => {
                enq(args.actions.acceptInline, args);
                enq(args.actions.submitInput, args, { event: args.event.event });
              }),
            ESCAPE: (args, enq) =>
              closeToClosed(args.context, "escape-key", () =>
                enq(args.actions.revertToQuery, args, { event: args.event.event }),
              ),
            DISMISS: (args, enq) =>
              closeToClosed(args.context, args.event.reason, () => enq(args.actions.acceptInline, args)),
          },
        },
      },
    },
  },
});
