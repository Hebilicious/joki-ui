import { setup, types } from "xstate";
import type { TextRange, Token } from "../shared/text-editor.js";
import type { TokenInputValue } from "./token-input-model.js";

export interface PendingHistoryRecord {
  readonly value: TokenInputValue;
  readonly selection: TextRange | null;
  readonly group: string | undefined;
}

export interface TokenInputMachineInput {
  readonly onReconcile: (pendingValue: TokenInputValue) => void;
  readonly onAcceptHistory: (records: readonly PendingHistoryRecord[]) => void;
}

export interface PendingTokenEntry {
  readonly handle: symbol;
  readonly tokens: readonly Token[];
}

export interface TokenInputMachineContext {
  readonly armedTokenId: string | null;
  readonly draggedRange: TextRange | null;
  readonly pendingValue: TokenInputValue | null;
  readonly pendingHistory: readonly PendingHistoryRecord[];
  readonly pendingTokens: readonly PendingTokenEntry[];
  readonly onReconcile: (pendingValue: TokenInputValue) => void;
  readonly onAcceptHistory: (records: readonly PendingHistoryRecord[]) => void;
}

export const tokenInputMachine = setup({
  schemas: {
    input: types<TokenInputMachineInput>(),
    context: types<TokenInputMachineContext>(),
    events: {
      ARM_TOKEN: types<{ readonly tokenId: string }>(),
      DISARM: types<{}>(),
      COMPOSITION_START: types<{}>(),
      COMPOSITION_END: types<{}>(),
      DRAG_START: types<{ readonly range: TextRange }>(),
      DRAG_END: types<{}>(),
      DROP: types<{}>(),
      BLUR: types<{}>(),
      RESET: types<{}>(),
      EDIT_COMMITTED: types<{
        readonly value: TokenInputValue;
        readonly controlled: boolean;
        readonly historyRecord: PendingHistoryRecord | null;
      }>(),
      EXTERNAL_SYNC: types<{ readonly matchedPending: boolean }>(),
      PENDING_START: types<{ readonly handle: symbol; readonly token: Token }>(),
      PENDING_REPLACE: types<{ readonly from: Token; readonly to: Token }>(),
      PENDING_DONE: types<{ readonly handle: symbol }>(),
      DISPOSE: types<{}>(),
    },
  },
  actions: {
    reconcilePending: ({ context }: { context: TokenInputMachineContext }) => {
      if (context.pendingValue !== null) {
        context.onReconcile(context.pendingValue);
      }
    },
    acceptPendingHistory: ({ context }: { context: TokenInputMachineContext }) => {
      if (context.pendingHistory.length > 0) {
        context.onAcceptHistory(context.pendingHistory);
      }
    },
  },
}).createMachine({
  id: "tokenInput" as const,
  initial: "active",
  context: ({ input }) => ({
    armedTokenId: null,
    draggedRange: null,
    pendingValue: null,
    pendingHistory: [],
    pendingTokens: [],
    onReconcile: input.onReconcile,
    onAcceptHistory: input.onAcceptHistory,
  }),
  states: {
    active: {
      type: "parallel",
      on: {
        DISPOSE: ({ context }) => ({
          target: "disposed",
          context: {
            ...context,
            armedTokenId: null,
            draggedRange: null,
            pendingValue: null,
            pendingHistory: [],
            pendingTokens: [],
          },
        }),
        PENDING_START: ({ context, event }) => ({
          context: { ...context, pendingTokens: [...context.pendingTokens, { handle: event.handle, tokens: [event.token] }] },
        }),
        PENDING_REPLACE: ({ context, event }) => ({
          context: {
            ...context,
            pendingTokens: context.pendingTokens.flatMap((entry) => {
              if (!entry.tokens.includes(event.from)) return [entry];
              return event.to.status === "pending"
                ? [{ handle: entry.handle, tokens: [...entry.tokens, event.to] }]
                : [];
            }),
          },
        }),
        PENDING_DONE: ({ context, event }) => ({
          context: {
            ...context,
            pendingTokens: context.pendingTokens.filter((entry) => entry.handle !== event.handle),
          },
        }),
      },
      states: {
        interaction: {
          initial: "idle",
          states: {
            idle: {
              on: {
                ARM_TOKEN: ({ context, event }) => ({
                  target: "armed",
                  context: { ...context, armedTokenId: event.tokenId, draggedRange: null },
                }),
                DISARM: () => ({}),
                COMPOSITION_START: ({ context }) => ({
                  target: "composing",
                  context: { ...context, armedTokenId: null, draggedRange: null },
                }),
                COMPOSITION_END: () => ({}),
                DRAG_START: ({ context, event }) => ({
                  target: "dragging",
                  context: { ...context, armedTokenId: null, draggedRange: event.range },
                }),
                DRAG_END: () => ({}),
                DROP: () => ({}),
                BLUR: () => ({}),
                RESET: () => ({}),
                EDIT_COMMITTED: () => ({}),
                EXTERNAL_SYNC: () => ({}),
              },
            },
            armed: {
              on: {
                ARM_TOKEN: ({ context, event }) => ({
                  target: "armed",
                  context: { ...context, armedTokenId: event.tokenId },
                }),
                DISARM: ({ context }) => ({
                  target: "idle",
                  context: { ...context, armedTokenId: null },
                }),
                EDIT_COMMITTED: ({ context }) => ({
                  target: "idle",
                  context: { ...context, armedTokenId: null },
                }),
                COMPOSITION_START: ({ context }) => ({
                  target: "composing",
                  context: { ...context, armedTokenId: null, draggedRange: null },
                }),
                COMPOSITION_END: () => ({}),
                DRAG_START: ({ context, event }) => ({
                  target: "dragging",
                  context: { ...context, armedTokenId: null, draggedRange: event.range },
                }),
                DRAG_END: () => ({}),
                DROP: () => ({}),
                BLUR: ({ context }) => ({
                  target: "idle",
                  context: { ...context, armedTokenId: null },
                }),
                RESET: ({ context }) => ({
                  target: "idle",
                  context: { ...context, armedTokenId: null },
                }),
                EXTERNAL_SYNC: () => ({}),
              },
            },
            composing: {
              on: {
                ARM_TOKEN: () => ({}),
                DISARM: () => ({}),
                COMPOSITION_START: () => ({}),
                COMPOSITION_END: ({ context }) => ({
                  target: "idle",
                  context: { ...context, armedTokenId: null, draggedRange: null },
                }),
                DRAG_START: () => ({}),
                DRAG_END: () => ({}),
                DROP: () => ({}),
                BLUR: ({ context }) => ({
                  target: "idle",
                  context: { ...context, armedTokenId: null, draggedRange: null },
                }),
                RESET: ({ context }) => ({
                  target: "idle",
                  context: { ...context, armedTokenId: null, draggedRange: null },
                }),
                EDIT_COMMITTED: () => ({}),
                EXTERNAL_SYNC: () => ({}),
              },
            },
            dragging: {
              on: {
                ARM_TOKEN: () => ({}),
                DISARM: () => ({}),
                DRAG_START: () => ({}),
                DRAG_END: ({ context }) => ({
                  target: "idle",
                  context: { ...context, draggedRange: null },
                }),
                DROP: ({ context }) => ({
                  target: "idle",
                  context: { ...context, draggedRange: null },
                }),
                EDIT_COMMITTED: ({ context }) => ({
                  target: "idle",
                  context: { ...context, draggedRange: null },
                }),
                COMPOSITION_START: ({ context }) => ({
                  target: "composing",
                  context: { ...context, armedTokenId: null, draggedRange: null },
                }),
                COMPOSITION_END: () => ({}),
                BLUR: () => ({}),
                RESET: ({ context }) => ({
                  target: "idle",
                  context: { ...context, draggedRange: null },
                }),
                EXTERNAL_SYNC: () => ({}),
              },
            },
          },
        },
        reconciliation: {
          initial: "synced",
          states: {
            synced: {
              on: {
                EDIT_COMMITTED: ({ context, event }) =>
                  event.controlled
                    ? {
                        target: "pending",
                        context: {
                          ...context,
                          pendingValue: event.value,
                          pendingHistory: event.historyRecord !== null ? [event.historyRecord] : [],
                        },
                      }
                    : {},
                EXTERNAL_SYNC: () => ({}),
                RESET: () => ({}),
                ARM_TOKEN: () => ({}),
                DISARM: () => ({}),
                COMPOSITION_START: () => ({}),
                COMPOSITION_END: () => ({}),
                DRAG_START: () => ({}),
                DRAG_END: () => ({}),
                DROP: () => ({}),
                BLUR: () => ({}),
              },
            },
            pending: {
              after: {
                0: (args, enq) => {
                  enq(args.actions.reconcilePending, args);
                  return {
                    target: "synced",
                    context: { ...args.context, pendingValue: null, pendingHistory: [] },
                  };
                },
              },
              on: {
                EDIT_COMMITTED: ({ context, event }) =>
                  event.controlled
                    ? {
                        target: "pending",
                        reenter: true,
                        context: {
                          ...context,
                          pendingValue: event.value,
                          pendingHistory:
                            event.historyRecord !== null
                              ? [...context.pendingHistory, event.historyRecord]
                              : context.pendingHistory,
                        },
                      }
                    : {
                        target: "synced",
                        context: { ...context, pendingValue: null, pendingHistory: [] },
                      },
                EXTERNAL_SYNC: (args, enq) => {
                  if (args.event.matchedPending) {
                    enq(args.actions.acceptPendingHistory, args);
                  }
                  return {
                    target: "synced",
                    context: { ...args.context, pendingValue: null, pendingHistory: [] },
                  };
                },
                RESET: ({ context }) => ({
                  target: "synced",
                  context: { ...context, pendingValue: null, pendingHistory: [] },
                }),
                ARM_TOKEN: () => ({}),
                DISARM: () => ({}),
                COMPOSITION_START: () => ({}),
                COMPOSITION_END: () => ({}),
                DRAG_START: () => ({}),
                DRAG_END: () => ({}),
                DROP: () => ({}),
                BLUR: () => ({}),
              },
            },
          },
        },
      },
    },
    disposed: {
      on: {
        ARM_TOKEN: () => ({}),
        DISARM: () => ({}),
        COMPOSITION_START: () => ({}),
        COMPOSITION_END: () => ({}),
        DRAG_START: () => ({}),
        DRAG_END: () => ({}),
        DROP: () => ({}),
        BLUR: () => ({}),
        RESET: () => ({}),
        EDIT_COMMITTED: () => ({}),
        EXTERNAL_SYNC: () => ({}),
        PENDING_START: () => ({}),
        PENDING_REPLACE: () => ({}),
        PENDING_DONE: () => ({}),
        DISPOSE: () => ({}),
      },
    },
  },
});
