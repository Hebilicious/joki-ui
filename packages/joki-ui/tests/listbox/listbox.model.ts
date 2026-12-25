import { setup, types } from "xstate";
import type { ToppingItem } from "./fixtures/toppings.ts";

interface ModelRangeAnchor {
  readonly key: string;
  readonly base: readonly string[];
}

type ModelStep = 1 | -1 | "first" | "last";

function specStep(items: readonly ToppingItem[], current: string | null, step: ModelStep, loop: boolean): string | null {
  const enabled = items.flatMap((item, index) => (item.disabled ? [] : [{ index, value: item.value }]));
  if (enabled.length === 0) return null;
  if (step === "first") return enabled[0]!.value;
  if (step === "last") return enabled[enabled.length - 1]!.value;
  const currentIndex = current === null ? -1 : items.findIndex((item) => item.value === current);
  const pos = enabled.findIndex((entry) => entry.index === currentIndex);
  if (pos !== -1) {
    const nextPos = pos + step;
    if (loop) return enabled[(nextPos + enabled.length) % enabled.length]!.value;
    return enabled[Math.min(Math.max(nextPos, 0), enabled.length - 1)]!.value;
  }
  if (currentIndex >= 0) {
    if (step > 0) {
      const after = enabled.find((entry) => entry.index > currentIndex);
      return after?.value ?? (loop ? enabled[0]!.value : null);
    }
    const before = [...enabled].reverse().find((entry) => entry.index < currentIndex);
    return before?.value ?? (loop ? enabled[enabled.length - 1]!.value : null);
  }
  return step > 0 ? enabled[0]!.value : enabled[enabled.length - 1]!.value;
}

function specToggle(selected: readonly string[], key: string): string[] {
  return selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key];
}

function specRange(
  order: readonly string[],
  anchor: ModelRangeAnchor,
  to: string,
  selectable: (key: string) => boolean,
): string[] {
  const start = order.indexOf(anchor.key);
  const end = order.indexOf(to);
  if (start === -1 || end === -1) return [...anchor.base];
  const slice = order.slice(Math.min(start, end), Math.max(start, end) + 1).filter(selectable);
  const base = [...anchor.base];
  for (const key of slice) {
    if (!base.includes(key)) base.push(key);
  }
  return base;
}

function specToggleAll(selected: readonly string[], enabled: readonly string[]): string[] {
  const allSelected = enabled.length > 0 && enabled.every((key) => selected.includes(key));
  if (allSelected) return selected.filter((key) => !enabled.includes(key));
  return [...selected, ...enabled.filter((key) => !selected.includes(key))];
}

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

function stepValue(preset: ListboxPreset, current: string | null, step: ModelStep, loop: boolean): string | null {
  return specStep(LISTBOX_PRESETS[preset], current, step, loop);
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
  readonly anchor: ModelRangeAnchor | null;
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

function stepMultiValue(current: string | null, step: ModelStep, loop: boolean): string | null {
  return specStep(MULTI_ITEMS, current, step, loop);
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
          const next = specToggle(context.selected, event.value);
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
          const next = specToggle(context.selected, event.value);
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
          const next = specRange(MULTI_ORDER, anchor, event.value, isMultiSelectable);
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
          const selected = specRange(MULTI_ORDER, anchor, next, isMultiSelectable);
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
          const selected = specRange(MULTI_ORDER, anchor, next, isMultiSelectable);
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
          const next = specToggle(context.selected, context.highlighted);
          return {
            context: {
              ...context,
              selected: next,
              anchor: next.length > 0 ? { key: context.highlighted, base: next } : null,
            },
          };
        },
        CTRL_A: ({ context }) => {
          const selected = specToggleAll(context.selected, MULTI_ENABLED);
          return {
            context: {
              ...context,
              selected,
              anchor: selected.length === 0 ? null : context.anchor,
            },
          };
        },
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
