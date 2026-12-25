import { setup, types } from "xstate";

// Independent oracle for ControlledNumberInput (min=0, max=10, step=1, largeStep=5, smallStep=0.5, initial=5).
const MIN = 0;
const MAX = 10;
const LARGE_STEP = 5;
const INITIAL = 5;

function bound(n: number): number {
  return Math.min(MAX, Math.max(MIN, n));
}

function oracleStep(from: number | null, delta: 1 | -1, size: "step" | "large" | "small"): number {
  const base = from ?? 0;
  if (size === "large") return Math.round(bound(base + delta * LARGE_STEP));
  if (size === "small") {
    const doubled = Math.round(base * 2 * 1e6) / 1e6;
    const aligned = Number.isInteger(doubled) ? doubled : delta > 0 ? Math.floor(doubled) : Math.ceil(doubled);
    return bound((aligned + delta) / 2);
  }
  const aligned = Number.isInteger(base) ? base : delta > 0 ? Math.floor(base) : Math.ceil(base);
  return bound(aligned + delta);
}

function parseDraft(draft: string): number | null | "invalid" {
  const trimmed = draft.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : "invalid";
}

export interface NumberInputModelContext {
  readonly value: number | null;
  readonly draft: string | null;
  readonly startValue: number | null;
  readonly hasPending: boolean;
  readonly commits: number;
  readonly disabled: boolean;
  readonly readonly: boolean;
}

function currentBase(context: NumberInputModelContext): number | null {
  if (context.draft === null) return context.value;
  const parsed = parseDraft(context.draft);
  return parsed === "invalid" ? context.value : parsed;
}

function commitTo(context: NumberInputModelContext, nextValue: number | null): NumberInputModelContext {
  const start = context.hasPending ? context.startValue : context.value;
  const committed = (context.hasPending || nextValue !== context.value) && start !== nextValue;
  return {
    ...context,
    value: nextValue,
    draft: null,
    startValue: null,
    hasPending: false,
    commits: committed ? context.commits + 1 : context.commits,
  };
}

function stepTransition(context: NumberInputModelContext, delta: 1 | -1, size: "step" | "large" | "small") {
  if (context.disabled || context.readonly) return { context };
  if ((delta > 0 && context.value !== null && context.value >= MAX) || (delta < 0 && context.value !== null && context.value <= MIN)) {
    return { context };
  }
  return {
    target: ".idle" as const,
    context: commitTo(context, oracleStep(currentBase(context), delta, size)),
  };
}

function boundTransition(context: NumberInputModelContext, boundValue: number) {
  if (context.disabled || context.readonly) return { context };
  return { target: ".idle" as const, context: commitTo(context, boundValue) };
}

function applyType(context: NumberInputModelContext, text: string): NumberInputModelContext {
  const parsed = parseDraft(text);
  let nextValue = context.value;
  let nextStart = context.startValue;
  let nextPending = context.hasPending;
  if (parsed === null || (parsed !== "invalid" && parsed >= MIN && parsed <= MAX)) {
    if (parsed !== context.value) {
      if (!nextPending) nextStart = context.value;
      nextPending = true;
      nextValue = parsed;
    }
  }
  return { ...context, value: nextValue, draft: text, startValue: nextStart, hasPending: nextPending };
}

function commitDraftTransition(context: NumberInputModelContext) {
  if (context.disabled || context.readonly) return { context };
  const parsed = context.draft === null ? "invalid" : parseDraft(context.draft);
  const nextValue = parsed === null ? null : parsed === "invalid" ? context.value : Math.round(bound(parsed));
  return { target: "idle" as const, context: commitTo(context, nextValue) };
}

export const numberInputModel = setup({
  schemas: {
    context: types<NumberInputModelContext>(),
    events: {
      ARROW_UP: types<{}>(),
      ARROW_DOWN: types<{}>(),
      SHIFT_ARROW_UP: types<{}>(),
      ALT_ARROW_UP: types<{}>(),
      PAGE_DOWN: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      CLICK_INC: types<{}>(),
      CLICK_DEC: types<{}>(),
      TYPE_RAW: types<{ readonly text: string }>(),
      COMMIT_ENTER: types<{}>(),
      COMMIT_BLUR: types<{}>(),
      MODEL_SET: types<{ readonly value: number | null }>(),
      SET_DISABLED: types<{ readonly value: boolean }>(),
      SET_READONLY: types<{ readonly value: boolean }>(),
      FORM_RESET: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiNumberInputWidget" as const,
  initial: "idle",
  context: {
    value: INITIAL,
    draft: null,
    startValue: null,
    hasPending: false,
    commits: 0,
    disabled: false,
    readonly: false,
  },
  on: {
    ARROW_UP: ({ context }) => stepTransition(context, 1, "step"),
    ARROW_DOWN: ({ context }) => stepTransition(context, -1, "step"),
    SHIFT_ARROW_UP: ({ context }) => stepTransition(context, 1, "large"),
    ALT_ARROW_UP: ({ context }) => stepTransition(context, 1, "small"),
    PAGE_DOWN: ({ context }) => stepTransition(context, -1, "large"),
    HOME: ({ context }) => boundTransition(context, MIN),
    END: ({ context }) => boundTransition(context, MAX),
    CLICK_INC: ({ context }) => stepTransition(context, 1, "step"),
    CLICK_DEC: ({ context }) => stepTransition(context, -1, "step"),
    TYPE_RAW: ({ context, event }) =>
      context.disabled || context.readonly
        ? { context }
        : { target: ".editing", context: applyType(context, event.text) },
    MODEL_SET: ({ context, event }) => {
      if (event.value === context.value) return { context };
      const parsed = context.draft === null ? "invalid" : parseDraft(context.draft);
      if (context.draft !== null && parsed === event.value) {
        return { context: { ...context, value: event.value } };
      }
      return { target: ".idle", context: { ...context, value: event.value, draft: null } };
    },
    SET_DISABLED: ({ context, event }) => ({ context: { ...context, disabled: event.value } }),
    SET_READONLY: ({ context, event }) => ({ context: { ...context, readonly: event.value } }),
    FORM_RESET: ({ context }) => ({
      target: ".idle",
      context: { ...context, value: INITIAL, draft: null, startValue: null, hasPending: false },
    }),
  },
  states: {
    idle: {
      on: {
        COMMIT_ENTER: ({ context }) => ({ context }),
        COMMIT_BLUR: ({ context }) => ({ context }),
      },
    },
    editing: {
      on: {
        COMMIT_ENTER: ({ context }) => commitDraftTransition(context),
        COMMIT_BLUR: ({ context }) => commitDraftTransition(context),
      },
    },
  },
});
