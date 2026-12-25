import { setup, types } from "xstate";
import { allToggled, rangeSelection, toggledKeys, type RangeAnchor } from "../../src/listbox/listbox-range.js";
import { stepListboxIndex, type ListboxStep } from "../../src/shared/listbox-core.js";
import type { ToppingItem } from "./fixtures/toppings.ts";

export type ListboxPreset = "full" | "trimmed" | "allDisabled";
export type OptionValue = "basil" | "cheese" | "garlic" | "mushroom" | "olive" | "onion" | "pepper";

export const LISTBOX_PRESETS: Readonly<Record<ListboxPreset, readonly ToppingItem[]>> = {
  full: [
    { value: "basil", label: "Basil" },
    { value: "cheese", label: "Cheese" },
    { value: "garlic", label: "Garlic" },
    { value: "mushroom", label: "Mushroom" },
    { value: "olive", label: "Olive", disabled: true },
    { value: "onion", label: "Onion" },
    { value: "pepper", label: "Pepper" },
  ],
  trimmed: [
    { value: "basil", label: "Basil" },
    { value: "cheese", label: "Cheese" },
    { value: "onion", label: "Onion" },
  ],
  allDisabled: [{ value: "olive", label: "Olive", disabled: true }],
};

function enabledValues(preset: ListboxPreset): string[] {
  return LISTBOX_PRESETS[preset].filter((item) => !item.disabled).map((item) => item.value);
}

function tabStopOf(preset: ListboxPreset, selected: readonly string[], remembered: string | null): string | null {
  const enabled = enabledValues(preset);
  if (remembered !== null && enabled.includes(remembered)) return remembered;
  const firstSelected = enabled.find((val) => selected.includes(val));
  return firstSelected ?? enabled[0] ?? null;
}

function stepValue(preset: ListboxPreset, current: string | null, step: ListboxStep, loop: boolean): string | null {
  const items = LISTBOX_PRESETS[preset];
  const currentIndex = current === null ? -1 : items.findIndex((item) => item.value === current);
  const nextIndex = stepListboxIndex(items, currentIndex, step, loop);
  return nextIndex >= 0 ? (items[nextIndex]?.value ?? null) : null;
}

export interface SingleListboxModelContext {
  readonly preset: ListboxPreset;
  readonly selected: string | null;
  readonly highlighted: string | null;
  readonly remembered: string | null;
}

export const singleListboxModel = setup({
  schemas: {
    context: types<SingleListboxModelContext>(),
    events: {
      FOCUS_STOP: types<{}>(),
      ARROW_DOWN: types<{}>(),
      ARROW_UP: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      CLICK: types<{ value: OptionValue }>(),
      BLUR: types<{}>(),
      MODEL_SET: types<{ value: OptionValue | null }>(),
      OPTIONS_CHANGED: types<{ preset: ListboxPreset }>(),
    },
  },
}).createMachine({
  id: "singleListboxWidget" as const,
  initial: "idle",
  context: {
    preset: "full",
    selected: "cheese",
    highlighted: null,
    remembered: null,
  },
  states: {
    idle: {
      on: {
        FOCUS_STOP: ({ context }) => {
          const stop = tabStopOf(context.preset, context.selected ? [context.selected] : [], context.remembered);
          if (stop === null) return undefined;
          return {
            target: "focused",
            context: { ...context, highlighted: stop, remembered: stop },
          };
        },
        CLICK: ({ context, event }) => {
          const item = LISTBOX_PRESETS[context.preset].find((entry) => entry.value === event.value);
          if (item === undefined) return undefined;
          if (item.disabled) {
            return {
              target: "focused",
              context: { ...context, highlighted: item.value },
            };
          }
          return {
            target: "focused",
            context: {
              ...context,
              selected: item.value,
              highlighted: item.value,
              remembered: item.value,
            },
          };
        },
        MODEL_SET: ({ context, event }) => ({
          context: { ...context, selected: event.value, remembered: null },
        }),
        OPTIONS_CHANGED: ({ context, event }) => {
          const enabled = enabledValues(event.preset);
          const remembered = context.remembered !== null && enabled.includes(context.remembered) ? context.remembered : null;
          return { context: { ...context, preset: event.preset, remembered } };
        },
      },
    },
    focused: {
      on: {
        ARROW_DOWN: ({ context }) => {
          const next = stepValue(context.preset, context.highlighted, 1, true);
          if (next === null) return undefined;
          return { context: { ...context, highlighted: next, remembered: next, selected: next } };
        },
        ARROW_UP: ({ context }) => {
          const next = stepValue(context.preset, context.highlighted, -1, true);
          if (next === null) return undefined;
          return { context: { ...context, highlighted: next, remembered: next, selected: next } };
        },
        HOME: ({ context }) => {
          const next = stepValue(context.preset, context.highlighted, "first", true);
          if (next === null) return undefined;
          return { context: { ...context, highlighted: next, remembered: next, selected: next } };
        },
        END: ({ context }) => {
          const next = stepValue(context.preset, context.highlighted, "last", true);
          if (next === null) return undefined;
          return { context: { ...context, highlighted: next, remembered: next, selected: next } };
        },
        CLICK: ({ context, event }) => {
          const item = LISTBOX_PRESETS[context.preset].find((entry) => entry.value === event.value);
          if (item === undefined) return undefined;
          if (item.disabled) return { context: { ...context, highlighted: item.value } };
          return {
            context: { ...context, selected: item.value, highlighted: item.value, remembered: item.value },
          };
        },
        BLUR: ({ context }) => ({
          target: "idle",
          context: { ...context, highlighted: null },
        }),
        MODEL_SET: ({ context, event }) => ({
          context: { ...context, selected: event.value },
        }),
        OPTIONS_CHANGED: ({ context, event }) => {
          const keys = LISTBOX_PRESETS[event.preset].map((entry) => entry.value);
          const enabled = enabledValues(event.preset);
          const highlighted =
            context.highlighted !== null && keys.includes(context.highlighted)
              ? context.highlighted
              : (enabled[0] ?? null);
          const remembered =
            highlighted !== null && enabled.includes(highlighted)
              ? highlighted
              : context.remembered !== null && enabled.includes(context.remembered)
                ? context.remembered
                : null;
          return { context: { ...context, preset: event.preset, highlighted, remembered } };
        },
      },
    },
  },
});

export interface MultiListboxModelContext {
  readonly selected: readonly string[];
  readonly highlighted: string | null;
  readonly remembered: string | null;
  readonly anchor: RangeAnchor | null;
}

export const MULTI_ITEMS: readonly ToppingItem[] = [
  { value: "cheese", label: "Cheese" },
  { value: "garlic", label: "Garlic" },
  { value: "olive", label: "Olive", disabled: true },
  { value: "onion", label: "Onion" },
];
const MULTI_ORDER = MULTI_ITEMS.map((item) => item.value);
const MULTI_ENABLED = MULTI_ITEMS.filter((item) => !item.disabled).map((item) => item.value);
const isMultiSelectable = (val: string) => MULTI_ENABLED.includes(val);

function stepMultiValue(current: string | null, step: ListboxStep, loop: boolean): string | null {
  const currentIndex = current === null ? -1 : MULTI_ITEMS.findIndex((item) => item.value === current);
  const nextIndex = stepListboxIndex(MULTI_ITEMS, currentIndex, step, loop);
  return nextIndex >= 0 ? (MULTI_ITEMS[nextIndex]?.value ?? null) : null;
}

export const multiListboxModel = setup({
  schemas: {
    context: types<MultiListboxModelContext>(),
    events: {
      CLICK: types<{ value: OptionValue }>(),
      SHIFT_CLICK: types<{ value: OptionValue }>(),
      ARROW_DOWN: types<{}>(),
      SHIFT_ARROW_DOWN: types<{}>(),
      SHIFT_ARROW_UP: types<{}>(),
      SPACE: types<{}>(),
      CTRL_A: types<{}>(),
      MODEL_SET: types<{ values: readonly OptionValue[] }>(),
    },
  },
}).createMachine({
  id: "multiListboxWidget" as const,
  initial: "idle",
  context: {
    selected: [],
    highlighted: null,
    remembered: null,
    anchor: null,
  },
  states: {
    idle: {
      on: {
        CLICK: ({ context, event }) => {
          if (!isMultiSelectable(event.value)) {
            return { target: "focused", context: { ...context, highlighted: event.value } };
          }
          const next = toggledKeys(context.selected, event.value);
          return {
            target: "focused",
            context: {
              selected: next,
              highlighted: event.value,
              remembered: event.value,
              anchor: next.length > 0 ? { key: event.value, base: next } : null,
            },
          };
        },
        MODEL_SET: ({ context, event }) => ({
          context: { ...context, selected: [...event.values], remembered: null, anchor: null },
        }),
      },
    },
    focused: {
      on: {
        CLICK: ({ context, event }) => {
          if (!isMultiSelectable(event.value)) {
            return { context: { ...context, highlighted: event.value } };
          }
          const next = toggledKeys(context.selected, event.value);
          return {
            context: {
              ...context,
              selected: next,
              highlighted: event.value,
              remembered: event.value,
              anchor: next.length > 0 ? { key: event.value, base: next } : null,
            },
          };
        },
        SHIFT_CLICK: ({ context, event }) => {
          if (!isMultiSelectable(event.value)) {
            return { context: { ...context, highlighted: event.value } };
          }
          const anchor = context.anchor ?? { key: event.value, base: context.selected };
          const next = rangeSelection(MULTI_ORDER, anchor, event.value, {
            additive: true,
            selectable: isMultiSelectable,
          });
          return {
            context: {
              ...context,
              selected: next,
              highlighted: event.value,
              remembered: event.value,
              anchor,
            },
          };
        },
        ARROW_DOWN: ({ context }) => {
          const next = stepMultiValue(context.highlighted, 1, true);
          if (next === null) return undefined;
          return { context: { ...context, highlighted: next, remembered: next } };
        },
        SHIFT_ARROW_DOWN: ({ context }) => {
          const next = stepMultiValue(context.highlighted, 1, false);
          if (next === null) return undefined;
          const anchor =
            context.anchor ?? { key: context.highlighted ?? next, base: context.selected };
          const selected = rangeSelection(MULTI_ORDER, anchor, next, {
            additive: true,
            selectable: isMultiSelectable,
          });
          return {
            context: {
              ...context,
              selected,
              highlighted: next,
              remembered: next,
              anchor,
            },
          };
        },
        SHIFT_ARROW_UP: ({ context }) => {
          const next = stepMultiValue(context.highlighted, -1, false);
          if (next === null) return undefined;
          const anchor =
            context.anchor ?? { key: context.highlighted ?? next, base: context.selected };
          const selected = rangeSelection(MULTI_ORDER, anchor, next, {
            additive: true,
            selectable: isMultiSelectable,
          });
          return {
            context: {
              ...context,
              selected,
              highlighted: next,
              remembered: next,
              anchor,
            },
          };
        },
        SPACE: ({ context }) => {
          if (context.highlighted === null || !isMultiSelectable(context.highlighted)) return undefined;
          const next = toggledKeys(context.selected, context.highlighted);
          return {
            context: {
              ...context,
              selected: next,
              anchor: next.length > 0 ? { key: context.highlighted, base: next } : null,
            },
          };
        },
        CTRL_A: ({ context }) => ({
          context: {
            ...context,
            selected: allToggled(context.selected, MULTI_ENABLED),
            anchor: allToggled(context.selected, MULTI_ENABLED).length === 0 ? null : context.anchor,
          },
        }),
        MODEL_SET: ({ context, event }) => ({
          context: { ...context, selected: [...event.values], anchor: null },
        }),
      },
    },
  },
});

export function singleTabStop(context: SingleListboxModelContext): string | null {
  return tabStopOf(context.preset, context.selected ? [context.selected] : [], context.remembered);
}
