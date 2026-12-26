import { setup, types } from "xstate";
import type { Token } from "../../src/shared/text-editor.js";
import type { TokenDeletion } from "../../src/token-input/token-input-context.js";
import {
  normalizeValue,
  offsetText,
  replaceRange,
  tokenAt,
  tokensOf,
  valueLength,
  type TokenInputValue,
} from "../../src/token-input/token-input-model.js";

export interface TokenInputMbtContext {
  readonly policy: TokenDeletion;
  readonly value: TokenInputValue;
  readonly caret: number;
  readonly armedIndex: number | null;
  readonly readonly: boolean;
  readonly history: readonly { readonly value: TokenInputValue; readonly caret: number }[];
  readonly historyIndex: number;
}

export const TOKEN_INPUT_MODEL_FILE_A: Token = {
  type: "file",
  value: "src/a.ts",
  label: "a.ts",
  data: { trigger: "@" },
};

export const TOKEN_INPUT_MODEL_FILE_B: Token = {
  type: "file",
  value: "src/b.ts",
  label: "b.ts",
  data: { trigger: "@" },
};

function recordHistory(ctx: TokenInputMbtContext, next: TokenInputValue, nextCaret: number): TokenInputMbtContext {
  const normalized = normalizeValue(next);
  const clamped = Math.max(0, Math.min(nextCaret, valueLength(normalized)));
  const history = [...ctx.history.slice(0, ctx.historyIndex + 1), { value: normalized, caret: clamped }];
  return {
    ...ctx,
    value: normalized,
    caret: clamped,
    armedIndex: null,
    history,
    historyIndex: history.length - 1,
  };
}

export function createTokenInputModel(policy: TokenDeletion) {
  const initial: TokenInputValue = [];
  return setup({
    schemas: {
      context: types<TokenInputMbtContext>(),
      events: {
        INSERT_TEXT: types<{ readonly text: "a" | "b" }>(),
        INSERT_TOKEN: types<{}>(),
        PASTE_TOKEN: types<{}>(),
        BACKSPACE: types<{}>(),
        DELETE_FWD: types<{}>(),
        ARROW_LEFT: types<{}>(),
        ARROW_RIGHT: types<{}>(),
        CLICK_REMOVE_FIRST: types<{}>(),
        UNDO: types<{}>(),
        REDO: types<{}>(),
        FORM_RESET: types<{}>(),
        TOGGLE_READONLY: types<{}>(),
      },
    },
  }).createMachine({
    id: `tokenInputBehavioral_${policy}`,
    initial: "idle",
    context: {
      policy,
      value: initial,
      caret: 0,
      armedIndex: null,
      readonly: false,
      history: [{ value: initial, caret: 0 }],
      historyIndex: 0,
    },
    states: {
      idle: {
        on: {
          INSERT_TEXT: ({ context, event }) => {
            if (context.readonly || valueLength(context.value) >= 6) return {};
            const next = replaceRange(context.value, { start: context.caret, end: context.caret }, [event.text]);
            return { target: "idle", context: recordHistory(context, next, context.caret + 1) };
          },
          INSERT_TOKEN: ({ context }) => {
            if (context.readonly || tokensOf(context.value).length >= 2) return {};
            const range = { start: context.caret, end: context.caret };
            const afterChar = offsetText(context.value)[range.end];
            const needsSpace = afterChar === undefined || !/\s/.test(afterChar);
            const inserted: TokenInputValue = needsSpace
              ? [{ ...TOKEN_INPUT_MODEL_FILE_A, id: undefined }, " "]
              : [{ ...TOKEN_INPUT_MODEL_FILE_A, id: undefined }];
            const next = replaceRange(context.value, range, inserted);
            return { target: "idle", context: recordHistory(context, next, range.start + (needsSpace ? 2 : 1)) };
          },
          PASTE_TOKEN: ({ context }) => {
            if (context.readonly || tokensOf(context.value).length >= 2) return {};
            const next = replaceRange(
              context.value,
              { start: context.caret, end: context.caret },
              [{ ...TOKEN_INPUT_MODEL_FILE_B, id: undefined }],
            );
            return { target: "idle", context: recordHistory(context, next, context.caret + 1) };
          },
          BACKSPACE: ({ context }) => {
            if (context.readonly || context.caret === 0) return {};
            const prev = context.caret - 1;
            const tok = tokenAt(context.value, prev);
            if (tok !== undefined && context.policy === "select") {
              return { target: "armed", context: { ...context, armedIndex: prev } };
            }
            if (tok !== undefined && context.policy === "revert") {
              const trigger = typeof tok.data?.trigger === "string" ? tok.data.trigger : "";
              const reverted = `${trigger}${tok.label}`;
              const next = replaceRange(context.value, { start: prev, end: prev + 1 }, [reverted]);
              return { target: "idle", context: recordHistory(context, next, prev + reverted.length) };
            }
            const next = replaceRange(context.value, { start: prev, end: context.caret }, []);
            return { target: "idle", context: recordHistory(context, next, prev) };
          },
          DELETE_FWD: ({ context }) => {
            if (context.readonly || context.caret >= valueLength(context.value)) return {};
            const tok = tokenAt(context.value, context.caret);
            if (tok !== undefined && context.policy === "select") {
              return { target: "armed", context: { ...context, armedIndex: context.caret } };
            }
            if (tok !== undefined && context.policy === "revert") {
              const trigger = typeof tok.data?.trigger === "string" ? tok.data.trigger : "";
              const reverted = `${trigger}${tok.label}`;
              const next = replaceRange(context.value, { start: context.caret, end: context.caret + 1 }, [reverted]);
              return { target: "idle", context: recordHistory(context, next, context.caret + reverted.length) };
            }
            const next = replaceRange(context.value, { start: context.caret, end: context.caret + 1 }, []);
            return { target: "idle", context: recordHistory(context, next, context.caret) };
          },
          ARROW_LEFT: ({ context }) =>
            context.caret > 0 ? { target: "idle", context: { ...context, caret: context.caret - 1 } } : {},
          ARROW_RIGHT: ({ context }) =>
            context.caret < valueLength(context.value)
              ? { target: "idle", context: { ...context, caret: context.caret + 1 } }
              : {},
          CLICK_REMOVE_FIRST: ({ context }) => {
            if (context.readonly) return {};
            const first = tokensOf(context.value)[0];
            if (!first) return {};
            const idx = context.value.indexOf(first);
            const next = normalizeValue(context.value.filter((_, i) => i !== idx));
            const nextCaret = Math.min(context.caret, valueLength(next));
            return { target: "idle", context: recordHistory(context, next, nextCaret) };
          },
          UNDO: ({ context }) => {
            if (context.readonly || context.historyIndex <= 0) return {};
            const nextIndex = context.historyIndex - 1;
            const entry = context.history[nextIndex]!;
            return {
              target: "idle",
              context: { ...context, value: entry.value, caret: entry.caret, historyIndex: nextIndex },
            };
          },
          REDO: ({ context }) => {
            if (context.readonly || context.historyIndex >= context.history.length - 1) return {};
            const nextIndex = context.historyIndex + 1;
            const entry = context.history[nextIndex]!;
            return {
              target: "idle",
              context: { ...context, value: entry.value, caret: entry.caret, historyIndex: nextIndex },
            };
          },
          FORM_RESET: ({ context }) => {
            if (valueLength(context.value) === 0) return {};
            return { target: "idle", context: recordHistory(context, [], 0) };
          },
          TOGGLE_READONLY: ({ context }) => ({
            target: "idle",
            context: { ...context, readonly: !context.readonly },
          }),
        },
      },
      armed: {
        on: {
          BACKSPACE: ({ context }) => {
            if (context.readonly || context.armedIndex === null) return {};
            const next = replaceRange(context.value, { start: context.armedIndex, end: context.armedIndex + 1 }, []);
            return { target: "idle", context: recordHistory(context, next, context.armedIndex) };
          },
          DELETE_FWD: ({ context }) => {
            if (context.readonly || context.armedIndex === null) return {};
            const next = replaceRange(context.value, { start: context.armedIndex, end: context.armedIndex + 1 }, []);
            return { target: "idle", context: recordHistory(context, next, context.armedIndex) };
          },
          ARROW_LEFT: ({ context }) =>
            context.armedIndex !== null
              ? { target: "idle", context: { ...context, caret: context.armedIndex, armedIndex: null } }
              : {},
          ARROW_RIGHT: ({ context }) =>
            context.armedIndex !== null
              ? { target: "idle", context: { ...context, caret: context.armedIndex + 1, armedIndex: null } }
              : {},
        },
      },
    },
  });
}
