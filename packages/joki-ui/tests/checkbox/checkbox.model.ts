import { setup, types } from "xstate";
import type { CheckedState } from "../../src/shared/toggle-control.js";

export interface CheckboxModelContext {
  readonly checked: CheckedState;
  readonly initial: CheckedState;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly submits: number;
}

export const checkboxModel = setup({
  schemas: {
    context: types<CheckboxModelContext>(),
    events: {
      CLICK: types<{}>(),
      CLICK_LABEL: types<{}>(),
      PRESS_SPACE: types<{}>(),
      PRESS_ENTER: types<{}>(),
      MODEL_SET: types<{ value: CheckedState }>(),
      SET_DISABLED: types<{ value: boolean }>(),
      SET_READONLY: types<{ value: boolean }>(),
      FORM_RESET: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiCheckboxWidget" as const,
  initial: "ready",
  context: {
    checked: false,
    initial: false,
    disabled: false,
    readonly: false,
    submits: 0,
  },
  states: {
    ready: {
      on: {
        CLICK: ({ context }) => ({
          context:
            context.disabled || context.readonly ? context : { ...context, checked: context.checked !== true },
        }),
        CLICK_LABEL: ({ context }) => ({
          context:
            context.disabled || context.readonly ? context : { ...context, checked: context.checked !== true },
        }),
        PRESS_SPACE: ({ context }) => ({
          context:
            context.disabled || context.readonly ? context : { ...context, checked: context.checked !== true },
        }),
        PRESS_ENTER: ({ context }) => ({
          context: context.disabled ? context : { ...context, submits: context.submits + 1 },
        }),
        MODEL_SET: ({ context, event }) => ({
          context: { ...context, checked: event.value },
        }),
        SET_DISABLED: ({ context, event }) => ({
          context: { ...context, disabled: event.value },
        }),
        SET_READONLY: ({ context, event }) => ({
          context: { ...context, readonly: event.value },
        }),
        FORM_RESET: ({ context }) => ({
          context: { ...context, checked: context.initial },
        }),
      },
    },
  },
});

export type GroupItem = "a" | "b" | "c";
const ALL_ITEMS: readonly GroupItem[] = ["a", "b", "c"];

function orderItems(items: readonly GroupItem[]): GroupItem[] {
  const unique = new Set(items);
  return ALL_ITEMS.filter((item) => unique.has(item));
}

export interface CheckboxGroupModelContext {
  readonly value: readonly GroupItem[];
  readonly initial: readonly GroupItem[];
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly disableC: boolean;
}

export function expectedParentState(value: readonly GroupItem[]): CheckedState {
  const count = ALL_ITEMS.filter((item) => value.includes(item)).length;
  if (count === 0) return false;
  return count === ALL_ITEMS.length ? true : "indeterminate";
}

export const checkboxGroupModel = setup({
  schemas: {
    context: types<CheckboxGroupModelContext>(),
    events: {
      TOGGLE_CHILD: types<{ item: GroupItem }>(),
      TOGGLE_PARENT: types<{}>(),
      MODEL_SET: types<{ value: readonly GroupItem[] }>(),
      SET_DISABLED: types<{ value: boolean }>(),
      SET_READONLY: types<{ value: boolean }>(),
      SET_DISABLE_C: types<{ value: boolean }>(),
      FORM_RESET: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiCheckboxGroupWidget" as const,
  initial: "ready",
  context: {
    value: ["a"],
    initial: ["a"],
    disabled: false,
    readonly: false,
    disableC: false,
  },
  states: {
    ready: {
      on: {
        TOGGLE_CHILD: ({ context, event }) => {
          if (context.disabled || context.readonly) return { context };
          if (event.item === "c" && context.disableC) return { context };
          const has = context.value.includes(event.item);
          const next = has
            ? context.value.filter((item) => item !== event.item)
            : orderItems([...context.value, event.item]);
          return { context: { ...context, value: next } };
        },
        TOGGLE_PARENT: ({ context }) => {
          if (context.disabled || context.readonly) return { context };
          const locked = (item: GroupItem) => item === "c" && context.disableC;
          const allEnabledChecked = ALL_ITEMS.every((item) => locked(item) || context.value.includes(item));
          const shouldCheck = expectedParentState(context.value) !== true && !allEnabledChecked;
          const next = shouldCheck
            ? orderItems([...context.value, ...ALL_ITEMS.filter((item) => !locked(item))])
            : orderItems(context.value.filter((item) => locked(item)));
          return { context: { ...context, value: next } };
        },
        MODEL_SET: ({ context, event }) => ({
          context: { ...context, value: orderItems(event.value) },
        }),
        SET_DISABLED: ({ context, event }) => ({
          context: { ...context, disabled: event.value },
        }),
        SET_READONLY: ({ context, event }) => ({
          context: { ...context, readonly: event.value },
        }),
        SET_DISABLE_C: ({ context, event }) => ({
          context: { ...context, disableC: event.value },
        }),
        FORM_RESET: ({ context }) => ({
          context: { ...context, value: orderItems(context.initial) },
        }),
      },
    },
  },
});
