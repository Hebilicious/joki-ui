import { setup, types } from "xstate";
import type { TextRange } from "../shared/text-editor.js";
import type { TokenInputValue } from "./token-input-model.js";

export interface TokenInputMachineInput {
  readonly onReconcile: (pendingValue: TokenInputValue) => void;
}

export interface TokenInputMachineContext {
  readonly armedTokenId: string | null;
  readonly draggedRange: TextRange | null;
  readonly pendingValue: TokenInputValue | null;
  readonly onReconcile: (pendingValue: TokenInputValue) => void;
}

export type TokenInputMachineEvent =
  | { readonly type: "ARM_TOKEN"; readonly tokenId: string }
  | { readonly type: "DISARM" }
  | { readonly type: "COMPOSITION_START" }
  | { readonly type: "COMPOSITION_END" }
  | { readonly type: "DRAG_START"; readonly range: TextRange }
  | { readonly type: "DRAG_END" }
  | { readonly type: "DROP" }
  | { readonly type: "BLUR" }
  | { readonly type: "RESET" }
  | { readonly type: "EDIT_COMMITTED"; readonly value: TokenInputValue; readonly controlled: boolean }
  | { readonly type: "EXTERNAL_SYNC" };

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
      EDIT_COMMITTED: types<{ readonly value: TokenInputValue; readonly controlled: boolean }>(),
      EXTERNAL_SYNC: types<{}>(),
    },
  },
  actions: {
    reconcilePending: ({ context }: { context: TokenInputMachineContext }) => {
      if (context.pendingValue !== null) {
        context.onReconcile(context.pendingValue);
      }
    },
  },
}).createMachine({
  id: "tokenInput" as const,
  type: "parallel",
  context: ({ input }) => ({
    armedTokenId: null,
    draggedRange: null,
    pendingValue: null,
    onReconcile: input.onReconcile,
  }),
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
                    context: { ...context, pendingValue: event.value },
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
                context: { ...args.context, pendingValue: null },
              };
            },
          },
          on: {
            EDIT_COMMITTED: ({ context, event }) =>
              event.controlled
                ? {
                    target: "pending",
                    reenter: true,
                    context: { ...context, pendingValue: event.value },
                  }
                : {
                    target: "synced",
                    context: { ...context, pendingValue: null },
                  },
            EXTERNAL_SYNC: ({ context }) => ({
              target: "synced",
              context: { ...context, pendingValue: null },
            }),
            RESET: ({ context }) => ({
              target: "synced",
              context: { ...context, pendingValue: null },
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
});
