// Explicit state machine for JokiCombobox popup lifecycle, uncommitted query editing,
// cleared-value restoration on Escape, key-based highlight tracking, and paginated loadMore deduplication.
//
// Designed from Vercel's ui-sdk Combobox (https://github.com/vercel-labs/ui,
// packages/core/src/components/combobox/combobox-api.ts and foundation/lists/listbox-search.ts,
// at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under
// the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0).
// joki-ui's code is its own, written for Vue Vapor and XState v6.

import { setup, types } from "xstate";
import type { ComboboxQueryChangeReason, ComboboxStatus } from "./combobox-context.js";

export type HighlightSource = "none" | "user" | "auto";

export interface RestorableChoice {
  readonly value: unknown;
  readonly label: string;
}

export interface ComboboxMachineInput {
  readonly commit: (key: string) => void;
  readonly revertQuery: (reason: ComboboxQueryChangeReason) => void;
  readonly restoreCleared: (choice: RestorableChoice) => void;
  readonly clear: () => void;
  readonly loadMore: () => void;
  readonly canOpenChange?: ((open: boolean) => boolean) | undefined;
}

export interface ComboboxMachineContext {
  readonly input: ComboboxMachineInput;
  readonly highlightedKey: string | null;
  readonly highlightSource: HighlightSource;
  readonly restorable: RestorableChoice | null;
  readonly lastLoadMoreSignature: string | null;
}

export type ComboboxMachineEvent =
  | {
      readonly type: "OPEN";
      readonly highlightedKey: string | null;
      readonly highlightSource: HighlightSource;
      readonly lastOptionKey: string | null;
      readonly optionsSignature: string | null;
      readonly status: ComboboxStatus;
    }
  | {
      readonly type: "INPUT";
      readonly clearedChoice: RestorableChoice | null;
      readonly highlightedKey: string | null;
      readonly highlightSource: HighlightSource;
      readonly lastOptionKey: string | null;
      readonly optionsSignature: string | null;
      readonly status: ComboboxStatus;
    }
  | {
      readonly type: "HIGHLIGHT";
      readonly key: string | null;
      readonly source: HighlightSource;
      readonly lastOptionKey: string | null;
      readonly optionsSignature: string | null;
      readonly status: ComboboxStatus;
    }
  | {
      readonly type: "OPTIONS_SYNC";
      readonly highlightedKey: string | null;
      readonly highlightSource: HighlightSource;
      readonly optionsSignature: string | null;
    }
  | {
      readonly type: "COMMIT";
      readonly key?: string;
    }
  | { readonly type: "ESCAPE" }
  | { readonly type: "DISMISS" }
  | { readonly type: "CLEAR" };

type Payload<Type extends ComboboxMachineEvent["type"]> = Omit<
  Extract<ComboboxMachineEvent, { type: Type }>,
  "type"
>;

function shouldLoadMore(
  lastSignature: string | null,
  optionsSignature: string | null,
  status: ComboboxStatus,
): boolean {
  if (optionsSignature === null || status === "loading") return false;
  return optionsSignature !== lastSignature || status === "error";
}

function maybeTriggerLoadMore(
  context: ComboboxMachineContext,
  highlightedKey: string | null,
  lastOptionKey: string | null,
  optionsSignature: string | null,
  status: ComboboxStatus,
  enqueueLoadMore: () => void,
): string | null {
  if (
    highlightedKey !== null &&
    lastOptionKey !== null &&
    highlightedKey === lastOptionKey &&
    shouldLoadMore(context.lastLoadMoreSignature, optionsSignature, status)
  ) {
    enqueueLoadMore();
    return optionsSignature;
  }
  return context.lastLoadMoreSignature;
}

function closedContext(context: ComboboxMachineContext): ComboboxMachineContext {
  return {
    ...context,
    highlightedKey: null,
    highlightSource: "none",
    restorable: null,
  };
}

function closeToIdle(context: ComboboxMachineContext, run?: () => void) {
  if (context.input.canOpenChange?.(false) === false) return undefined;
  run?.();
  return { target: "#jokiCombobox.closed" as const, context: closedContext(context) };
}

function syncedLoadMoreSignature(
  lastLoadMoreSignature: string | null,
  optionsSignature: string | null,
): string | null {
  return optionsSignature !== lastLoadMoreSignature ? null : lastLoadMoreSignature;
}

function inputContext(
  context: ComboboxMachineContext,
  event: Extract<ComboboxMachineEvent, { type: "INPUT" }>,
  restorable: RestorableChoice | null,
  enqueueLoadMore: () => void,
): ComboboxMachineContext {
  const lastLoadMoreSignature = maybeTriggerLoadMore(
    context,
    event.highlightedKey,
    event.lastOptionKey,
    event.optionsSignature,
    event.status,
    enqueueLoadMore,
  );
  return {
    ...context,
    highlightedKey: event.highlightedKey,
    highlightSource: event.highlightSource,
    restorable,
    lastLoadMoreSignature,
  };
}

export const comboboxMachine = setup({
  schemas: {
    input: types<ComboboxMachineInput>(),
    context: types<ComboboxMachineContext>(),
    events: {
      OPEN: types<Payload<"OPEN">>(),
      INPUT: types<Payload<"INPUT">>(),
      HIGHLIGHT: types<Payload<"HIGHLIGHT">>(),
      OPTIONS_SYNC: types<Payload<"OPTIONS_SYNC">>(),
      COMMIT: types<Payload<"COMMIT">>(),
      ESCAPE: types<Payload<"ESCAPE">>(),
      DISMISS: types<Payload<"DISMISS">>(),
      CLEAR: types<Payload<"CLEAR">>(),
    },
  },
  actions: {
    commit: ({ context }: { context: ComboboxMachineContext }, params: { readonly key: string }) => {
      context.input.commit(params.key);
    },
    revertQuery: (
      { context }: { context: ComboboxMachineContext },
      params: { readonly reason: ComboboxQueryChangeReason },
    ) => {
      context.input.revertQuery(params.reason);
    },
    restoreCleared: (
      { context }: { context: ComboboxMachineContext },
      params: { readonly choice: RestorableChoice },
    ) => {
      context.input.restoreCleared(params.choice);
    },
    clear: ({ context }: { context: ComboboxMachineContext }) => {
      context.input.clear();
    },
    loadMore: ({ context }: { context: ComboboxMachineContext }) => {
      context.input.loadMore();
    },
  },
}).createMachine({
  id: "jokiCombobox" as const,
  initial: "closed",
  context: ({ input }) => ({
    input,
    highlightedKey: null,
    highlightSource: "none",
    restorable: null,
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
            event.lastOptionKey,
            event.optionsSignature,
            event.status,
            () => enq(args.actions.loadMore, args),
          );
          return {
            target: "open.pristine",
            context: {
              ...context,
              highlightedKey: event.highlightedKey,
              highlightSource: event.highlightSource,
              restorable: null,
              lastLoadMoreSignature,
            },
          };
        },
        INPUT: (args, enq) => {
          if (args.context.input.canOpenChange?.(true) === false) return undefined;
          const cleared = args.event.clearedChoice;
          return {
            target: cleared !== null ? "open.cleared" : "open.typing",
            context: inputContext(args.context, args.event, cleared, () => enq(args.actions.loadMore, args)),
          };
        },
        OPTIONS_SYNC: ({ context, event }) => ({
          context: {
            ...context,
            lastLoadMoreSignature: syncedLoadMoreSignature(context.lastLoadMoreSignature, event.optionsSignature),
          },
        }),
        CLEAR: (args, enq) => {
          enq(args.actions.clear, args);
          return { context: closedContext(args.context) };
        },
      },
    },
    open: {
      initial: "pristine",
      on: {
        HIGHLIGHT: (args, enq) => {
          const { context, event } = args;
          const lastLoadMoreSignature = maybeTriggerLoadMore(
            context,
            event.key,
            event.lastOptionKey,
            event.optionsSignature,
            event.status,
            () => enq(args.actions.loadMore, args),
          );
          return {
            context: {
              ...context,
              highlightedKey: event.key,
              highlightSource: event.source,
              lastLoadMoreSignature,
            },
          };
        },
        OPTIONS_SYNC: ({ context, event }) => ({
          context: {
            ...context,
            highlightedKey: event.highlightedKey,
            highlightSource: event.highlightSource,
            lastLoadMoreSignature: syncedLoadMoreSignature(context.lastLoadMoreSignature, event.optionsSignature),
          },
        }),
        COMMIT: (args, enq) => {
          const key = args.event.key ?? args.context.highlightedKey;
          if (key === null) return {};
          enq(args.actions.commit, args, { key });
          return closeToIdle(args.context);
        },
        CLEAR: (args, enq) => {
          enq(args.actions.clear, args);
          return closeToIdle(args.context);
        },
      },
      states: {
        pristine: {
          on: {
            INPUT: (args, enq) => {
              const cleared = args.event.clearedChoice;
              return {
                target: cleared !== null ? "cleared" : "typing",
                context: inputContext(args.context, args.event, cleared, () => enq(args.actions.loadMore, args)),
              };
            },
            ESCAPE: ({ context }) => closeToIdle(context),
            DISMISS: ({ context }) => closeToIdle(context),
          },
        },
        typing: {
          on: {
            INPUT: (args, enq) => {
              const cleared = args.event.clearedChoice;
              const nextContext = inputContext(args.context, args.event, cleared, () =>
                enq(args.actions.loadMore, args),
              );
              return cleared !== null ? { target: "cleared", context: nextContext } : { context: nextContext };
            },
            ESCAPE: (args, enq) =>
              closeToIdle(args.context, () => enq(args.actions.revertQuery, args, { reason: "escape-key" })),
            DISMISS: (args, enq) =>
              closeToIdle(args.context, () => enq(args.actions.revertQuery, args, { reason: "dismiss" })),
          },
        },
        cleared: {
          on: {
            INPUT: (args, enq) => ({
              context: inputContext(args.context, args.event, args.context.restorable, () =>
                enq(args.actions.loadMore, args),
              ),
            }),
            ESCAPE: (args, enq) =>
              closeToIdle(args.context, () => {
                if (args.context.restorable !== null) {
                  enq(args.actions.restoreCleared, args, { choice: args.context.restorable });
                }
              }),
            DISMISS: (args, enq) =>
              closeToIdle(args.context, () => enq(args.actions.revertQuery, args, { reason: "dismiss" })),
          },
        },
      },
    },
  },
});
