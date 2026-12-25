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
  | { readonly type: "CLEAR" }
  | {
      readonly type: "SCROLL_NEAR_END";
      readonly optionsSignature: string | null;
      readonly status: ComboboxStatus;
    };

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
      SCROLL_NEAR_END: types<Payload<"SCROLL_NEAR_END">>(),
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
          const { context, event } = args;
          const lastLoadMoreSignature = maybeTriggerLoadMore(
            context,
            event.highlightedKey,
            event.lastOptionKey,
            event.optionsSignature,
            event.status,
            () => enq(args.actions.loadMore, args),
          );
          if (event.clearedChoice !== null) {
            return {
              target: "open.cleared",
              context: {
                ...context,
                highlightedKey: event.highlightedKey,
                highlightSource: event.highlightSource,
                restorable: event.clearedChoice,
                lastLoadMoreSignature,
              },
            };
          }
          return {
            target: "open.typing",
            context: {
              ...context,
              highlightedKey: event.highlightedKey,
              highlightSource: event.highlightSource,
              restorable: null,
              lastLoadMoreSignature,
            },
          };
        },
        OPTIONS_SYNC: ({ context, event }) => ({
          context: {
            ...context,
            lastLoadMoreSignature:
              event.optionsSignature !== context.lastLoadMoreSignature ? null : context.lastLoadMoreSignature,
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
            lastLoadMoreSignature:
              event.optionsSignature !== context.lastLoadMoreSignature ? null : context.lastLoadMoreSignature,
          },
        }),
        COMMIT: (args, enq) => {
          const key = args.event.key ?? args.context.highlightedKey;
          if (key === null) return {};
          enq(args.actions.commit, args, { key });
          return {
            target: "closed",
            context: closedContext(args.context),
          };
        },
        CLEAR: (args, enq) => {
          enq(args.actions.clear, args);
          return {
            target: "closed",
            context: closedContext(args.context),
          };
        },
        SCROLL_NEAR_END: (args, enq) => {
          const { context, event } = args;
          if (!shouldLoadMore(context.lastLoadMoreSignature, event.optionsSignature, event.status)) {
            return {};
          }
          enq(args.actions.loadMore, args);
          return {
            context: {
              ...context,
              lastLoadMoreSignature: event.optionsSignature,
            },
          };
        },
      },
      states: {
        pristine: {
          on: {
            INPUT: (args, enq) => {
              const { context, event } = args;
              const lastLoadMoreSignature = maybeTriggerLoadMore(
                context,
                event.highlightedKey,
                event.lastOptionKey,
                event.optionsSignature,
                event.status,
                () => enq(args.actions.loadMore, args),
              );
              if (event.clearedChoice !== null) {
                return {
                  target: "cleared",
                  context: {
                    ...context,
                    highlightedKey: event.highlightedKey,
                    highlightSource: event.highlightSource,
                    restorable: event.clearedChoice,
                    lastLoadMoreSignature,
                  },
                };
              }
              return {
                target: "typing",
                context: {
                  ...context,
                  highlightedKey: event.highlightedKey,
                  highlightSource: event.highlightSource,
                  restorable: null,
                  lastLoadMoreSignature,
                },
              };
            },
            ESCAPE: ({ context }) => ({
              target: "#jokiCombobox.closed",
              context: closedContext(context),
            }),
            DISMISS: ({ context }) => ({
              target: "#jokiCombobox.closed",
              context: closedContext(context),
            }),
          },
        },
        typing: {
          on: {
            INPUT: (args, enq) => {
              const { context, event } = args;
              const lastLoadMoreSignature = maybeTriggerLoadMore(
                context,
                event.highlightedKey,
                event.lastOptionKey,
                event.optionsSignature,
                event.status,
                () => enq(args.actions.loadMore, args),
              );
              if (event.clearedChoice !== null) {
                return {
                  target: "cleared",
                  context: {
                    ...context,
                    highlightedKey: event.highlightedKey,
                    highlightSource: event.highlightSource,
                    restorable: event.clearedChoice,
                    lastLoadMoreSignature,
                  },
                };
              }
              return {
                context: {
                  ...context,
                  highlightedKey: event.highlightedKey,
                  highlightSource: event.highlightSource,
                  lastLoadMoreSignature,
                },
              };
            },
            ESCAPE: (args, enq) => {
              enq(args.actions.revertQuery, args, { reason: "escape-key" });
              return {
                target: "#jokiCombobox.closed",
                context: closedContext(args.context),
              };
            },
            DISMISS: (args, enq) => {
              enq(args.actions.revertQuery, args, { reason: "dismiss" });
              return {
                target: "#jokiCombobox.closed",
                context: closedContext(args.context),
              };
            },
          },
        },
        cleared: {
          on: {
            INPUT: (args, enq) => {
              const { context, event } = args;
              const lastLoadMoreSignature = maybeTriggerLoadMore(
                context,
                event.highlightedKey,
                event.lastOptionKey,
                event.optionsSignature,
                event.status,
                () => enq(args.actions.loadMore, args),
              );
              return {
                context: {
                  ...context,
                  highlightedKey: event.highlightedKey,
                  highlightSource: event.highlightSource,
                  lastLoadMoreSignature,
                },
              };
            },
            ESCAPE: (args, enq) => {
              if (args.context.restorable !== null) {
                enq(args.actions.restoreCleared, args, { choice: args.context.restorable });
              } else {
                enq(args.actions.revertQuery, args, { reason: "escape-key" });
              }
              return {
                target: "#jokiCombobox.closed",
                context: closedContext(args.context),
              };
            },
            DISMISS: (args, enq) => {
              enq(args.actions.revertQuery, args, { reason: "dismiss" });
              return {
                target: "#jokiCombobox.closed",
                context: closedContext(args.context),
              };
            },
          },
        },
      },
    },
  },
});
