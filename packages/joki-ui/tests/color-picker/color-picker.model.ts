import { setup, types } from "xstate";
import { colorDistance } from "../../src/color-picker/color-compare.js";
import type { Color } from "../../src/color-picker/color-convert.js";
import { formatColor } from "../../src/color-picker/color-format.js";
import { isInGamut, toGamut } from "../../src/color-picker/color-gamut.js";
import {
  channelOf,
  colorIn,
  defaultAxes,
  readChannel,
  shown,
  snapChannelValue,
  withChannel,
} from "../../src/color-picker/color-picker-channels.js";

export type LockKind = "none" | "disabled" | "readonly";
export type SwatchHex = "#ef4444" | "#22c55e" | "#3b82f6";
export type SliderKey = "ArrowRight" | "Shift+ArrowLeft" | "Home" | "End";
export type AreaKey = "ArrowUp" | "ArrowLeft" | "Home" | "End";
export type DragSource = "area" | "slider";

export const SWATCHES: readonly SwatchHex[] = ["#ef4444", "#22c55e", "#3b82f6"];
export const INITIAL_HEX = "#3b82f6";
export const INITIAL_OKLCH = "oklch(0.7 0.1 150)";

const INITIAL_HSV: Color = colorIn(INITIAL_HEX, "hsv")!;
const INITIAL_OKLCH_COLOR: Color = colorIn(INITIAL_OKLCH, "oklch")!;

export interface ColorPickerModelContext {
  readonly color: Color;
  readonly value: string;
  readonly draftText: string | null;
  readonly dragSource: DragSource | null;
  readonly dragStartValue: string | null;
  readonly dragChangedValue: string | null;
  readonly cancelChanges: boolean;
  readonly lockKind: LockKind;
  readonly committedOnLastEvent: boolean;
}

function formatHsvHex(color: Color): string {
  return formatColor(shown(color, "srgb"), "hex");
}

function formatOklchSrgb(color: Color): string {
  return formatColor(shown(color, "srgb"), "oklch");
}

export function matchingSwatch(color: Color): SwatchHex | null {
  const current = shown(color, "srgb");
  for (const hex of SWATCHES) {
    const parsed = colorIn(hex, "hsv")!;
    const candidate = shown(parsed, "srgb");
    if (colorDistance(candidate, current) < 0.002 && Math.abs(candidate.alpha - current.alpha) < 0.005) {
      return hex;
    }
  }
  return null;
}

function applyHsvColor(
  context: ColorPickerModelContext,
  nextColor: Color,
  commit: boolean,
): ColorPickerModelContext {
  const nextValue = formatHsvHex(nextColor);
  if (nextValue === context.value) {
    return { ...context, color: nextColor, committedOnLastEvent: false };
  }
  if (context.cancelChanges) {
    return { ...context, committedOnLastEvent: false };
  }
  return {
    ...context,
    color: nextColor,
    value: nextValue,
    committedOnLastEvent: commit,
  };
}

function applyHsvDragPoint(
  context: ColorPickerModelContext,
  source: DragSource,
  fraction: number,
): { readonly next: ColorPickerModelContext; readonly changedValue: string | null } {
  let nextColor: Color;
  if (source === "slider") {
    const spec = channelOf("hsv", "hue");
    const snapped = snapChannelValue(fraction * spec.max, spec);
    if (snapped === readChannel(context.color, spec)) {
      return { next: { ...context, committedOnLastEvent: false }, changedValue: null };
    }
    nextColor = withChannel(context.color, spec, snapped);
  } else {
    const xSpec = channelOf("hsv", defaultAxes.hsv.x);
    const ySpec = channelOf("hsv", defaultAxes.hsv.y);
    const nextX = snapChannelValue(fraction * xSpec.max, xSpec);
    const nextY = snapChannelValue((1 - fraction) * ySpec.max, ySpec);
    if (nextX === readChannel(context.color, xSpec) && nextY === readChannel(context.color, ySpec)) {
      return { next: { ...context, committedOnLastEvent: false }, changedValue: null };
    }
    nextColor = withChannel(withChannel(context.color, xSpec, nextX), ySpec, nextY);
  }
  const nextValue = formatHsvHex(nextColor);
  if (nextValue === context.value) {
    return { next: { ...context, color: nextColor, committedOnLastEvent: false }, changedValue: null };
  }
  if (context.cancelChanges) {
    return { next: { ...context, committedOnLastEvent: false }, changedValue: null };
  }
  return {
    next: { ...context, color: nextColor, value: nextValue, committedOnLastEvent: false },
    changedValue: nextValue,
  };
}

function finishDrag(context: ColorPickerModelContext): ColorPickerModelContext {
  const committed = context.dragChangedValue ?? context.value;
  const didCommit = context.dragStartValue !== null && context.dragStartValue !== committed;
  return {
    ...context,
    dragSource: null,
    dragStartValue: null,
    dragChangedValue: null,
    committedOnLastEvent: didCommit,
  };
}

function applySliderKey(context: ColorPickerModelContext, key: SliderKey): ColorPickerModelContext {
  const spec = channelOf("hsv", "hue");
  const cur = readChannel(context.color, spec);
  const target =
    key === "ArrowRight"
      ? cur + spec.step
      : key === "Shift+ArrowLeft"
        ? cur - spec.step * 10
        : key === "Home"
          ? 0
          : spec.max;
  const snapped = snapChannelValue(target, spec);
  if (snapped === cur) return { ...context, committedOnLastEvent: false };
  return applyHsvColor(context, withChannel(context.color, spec, snapped), true);
}

function applyAreaKey(context: ColorPickerModelContext, key: AreaKey): ColorPickerModelContext {
  const xSpec = channelOf("hsv", defaultAxes.hsv.x);
  const ySpec = channelOf("hsv", defaultAxes.hsv.y);
  const curX = readChannel(context.color, xSpec);
  const curY = readChannel(context.color, ySpec);
  let targetX = curX;
  let targetY = curY;
  if (key === "ArrowUp") targetY = curY + ySpec.step;
  else if (key === "ArrowLeft") targetX = curX - xSpec.step;
  else if (key === "Home") targetX = 0;
  else targetX = xSpec.max;
  const nextX = snapChannelValue(targetX, xSpec);
  const nextY = snapChannelValue(targetY, ySpec);
  if (nextX === curX && nextY === curY) return { ...context, committedOnLastEvent: false };
  return applyHsvColor(context, withChannel(withChannel(context.color, xSpec, nextX), ySpec, nextY), true);
}

export const colorPickerModel = setup({
  schemas: {
    context: types<ColorPickerModelContext>(),
    events: {
      SLIDER_KEY: types<{ readonly key: SliderKey }>(),
      AREA_KEY: types<{ readonly key: AreaKey }>(),
      DRAG_START: types<{ readonly source: DragSource; readonly fraction: number }>(),
      DRAG_MOVE: types<{ readonly fraction: number }>(),
      DRAG_END: types<{}>(),
      DRAG_CANCEL: types<{}>(),
      TEXT_TYPE: types<{ readonly text: string }>(),
      TEXT_ENTER: types<{}>(),
      TEXT_BLUR: types<{}>(),
      TEXT_ESCAPE: types<{}>(),
      PICK_SWATCH: types<{ readonly value: SwatchHex }>(),
      CONTROLLER_SET: types<{ readonly value: string }>(),
      SET_CANCEL: types<{ readonly cancel: boolean }>(),
      SET_LOCK: types<{ readonly lockKind: LockKind }>(),
      FORM_RESET: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiColorPickerWidget" as const,
  initial: "idle",
  context: {
    color: INITIAL_HSV,
    value: INITIAL_HEX,
    draftText: null,
    dragSource: null,
    dragStartValue: null,
    dragChangedValue: null,
    cancelChanges: false,
    lockKind: "none" as LockKind,
    committedOnLastEvent: false,
  },
  on: {
    SET_CANCEL: ({ context, event }) => ({
      context: { ...context, cancelChanges: event.cancel, committedOnLastEvent: false },
    }),
  },
  states: {
    idle: {
      on: {
        SLIDER_KEY: ({ context, event }) => ({
          context: applySliderKey(context, event.key),
        }),
        AREA_KEY: ({ context, event }) => ({
          context: applyAreaKey(context, event.key),
        }),
        DRAG_START: ({ context, event }) => {
          const startValue = context.value;
          const { next, changedValue } = applyHsvDragPoint(context, event.source, event.fraction);
          return {
            target: "dragging",
            context: {
              ...next,
              draftText: null,
              dragSource: event.source,
              dragStartValue: startValue,
              dragChangedValue: changedValue,
              committedOnLastEvent: false,
            },
          };
        },
        TEXT_TYPE: ({ context, event }) => ({
          target: "editingText",
          context: { ...context, draftText: event.text, committedOnLastEvent: false },
        }),
        PICK_SWATCH: ({ context, event }) => {
          const parsed = colorIn(event.value, "hsv");
          if (parsed === null) return { context: { ...context, committedOnLastEvent: false } };
          return { context: applyHsvColor(context, parsed, true) };
        },
        CONTROLLER_SET: ({ context, event }) => {
          const parsed = colorIn(event.value, "hsv");
          if (parsed === null) return { context: { ...context, committedOnLastEvent: false } };
          return { context: applyHsvColor(context, parsed, false) };
        },
        FORM_RESET: ({ context }) => ({
          context: applyHsvColor(context, INITIAL_HSV, false),
        }),
        SET_LOCK: ({ context, event }) =>
          event.lockKind === "none"
            ? { context: { ...context, committedOnLastEvent: false } }
            : { target: "locked", context: { ...context, lockKind: event.lockKind, committedOnLastEvent: false } },
      },
    },
    dragging: {
      on: {
        DRAG_MOVE: ({ context, event }) => {
          const source = context.dragSource;
          if (source === null) return { context: { ...context, committedOnLastEvent: false } };
          const { next, changedValue } = applyHsvDragPoint(context, source, event.fraction);
          return {
            context: {
              ...next,
              dragChangedValue: changedValue ?? context.dragChangedValue,
              committedOnLastEvent: false,
            },
          };
        },
        DRAG_END: ({ context }) => ({
          target: "idle",
          context: finishDrag(context),
        }),
        DRAG_CANCEL: ({ context }) => ({
          target: "idle",
          context: finishDrag(context),
        }),
        SLIDER_KEY: ({ context }) => ({ context: { ...context, committedOnLastEvent: false } }),
        SET_LOCK: ({ context, event }) =>
          event.lockKind === "none"
            ? { context: { ...context, committedOnLastEvent: false } }
            : {
                target: "locked",
                context: { ...finishDrag(context), lockKind: event.lockKind },
              },
      },
    },
    editingText: {
      on: {
        TEXT_TYPE: ({ context, event }) => ({
          context: { ...context, draftText: event.text, committedOnLastEvent: false },
        }),
        TEXT_ENTER: ({ context }) => {
          const draft = context.draftText;
          const cleared: ColorPickerModelContext = { ...context, draftText: null, committedOnLastEvent: false };
          const parsed = draft === null ? null : colorIn(draft, "hsv");
          return {
            target: "idle",
            context: parsed === null ? cleared : applyHsvColor(cleared, parsed, true),
          };
        },
        TEXT_BLUR: ({ context }) => {
          const draft = context.draftText;
          const cleared: ColorPickerModelContext = { ...context, draftText: null, committedOnLastEvent: false };
          const parsed = draft === null ? null : colorIn(draft, "hsv");
          return {
            target: "idle",
            context: parsed === null ? cleared : applyHsvColor(cleared, parsed, true),
          };
        },
        TEXT_ESCAPE: ({ context }) => ({
          target: "idle",
          context: { ...context, draftText: null, committedOnLastEvent: false },
        }),
        CONTROLLER_SET: ({ context, event }) => {
          const parsed = colorIn(event.value, "hsv");
          if (parsed === null) return { context: { ...context, committedOnLastEvent: false } };
          const next = applyHsvColor(context, parsed, false);
          if (next.value === context.value && formatHsvHex(parsed) !== context.value) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return {
            target: "idle",
            context: { ...next, draftText: null },
          };
        },
        FORM_RESET: ({ context }) => ({
          target: "idle",
          context: applyHsvColor({ ...context, draftText: null }, INITIAL_HSV, false),
        }),
        SET_LOCK: ({ context, event }) =>
          event.lockKind === "none"
            ? { context: { ...context, committedOnLastEvent: false } }
            : {
                target: "locked",
                context: { ...context, draftText: null, lockKind: event.lockKind, committedOnLastEvent: false },
              },
      },
    },
    locked: {
      on: {
        SLIDER_KEY: ({ context }) => ({ context: { ...context, committedOnLastEvent: false } }),
        PICK_SWATCH: ({ context }) => ({ context: { ...context, committedOnLastEvent: false } }),
        SET_LOCK: ({ context, event }) =>
          event.lockKind === "none"
            ? { target: "idle", context: { ...context, lockKind: "none", committedOnLastEvent: false } }
            : { context: { ...context, lockKind: event.lockKind, committedOnLastEvent: false } },
      },
    },
  },
});

export interface OklchModelContext {
  readonly color: Color;
  readonly value: string;
  readonly dragStartValue: string | null;
  readonly dragChangedValue: string | null;
  readonly cancelChanges: boolean;
  readonly committedOnLastEvent: boolean;
}

function applyOklchArea(
  context: OklchModelContext,
  chromaFraction: number,
  lightnessFraction: number,
): { readonly next: OklchModelContext; readonly changedValue: string | null } {
  const xSpec = channelOf("oklch", "chroma");
  const ySpec = channelOf("oklch", "lightness");
  const nextX = snapChannelValue(chromaFraction * xSpec.max, xSpec);
  const nextY = snapChannelValue((1 - lightnessFraction) * ySpec.max, ySpec);
  if (nextX === readChannel(context.color, xSpec) && nextY === readChannel(context.color, ySpec)) {
    return { next: { ...context, committedOnLastEvent: false }, changedValue: null };
  }
  const nextColor = withChannel(withChannel(context.color, xSpec, nextX), ySpec, nextY);
  const nextValue = formatOklchSrgb(nextColor);
  if (nextValue === context.value) {
    return { next: { ...context, color: nextColor, committedOnLastEvent: false }, changedValue: null };
  }
  if (context.cancelChanges) {
    return { next: { ...context, committedOnLastEvent: false }, changedValue: null };
  }
  return {
    next: { ...context, color: nextColor, value: nextValue, committedOnLastEvent: false },
    changedValue: nextValue,
  };
}

function snapAndCommitOklch(context: OklchModelContext): OklchModelContext {
  const snapped = isInGamut(context.color, "srgb") ? context.color : toGamut(context.color, "srgb");
  const committed = context.dragChangedValue ?? context.value;
  const didCommit = context.dragStartValue !== null && context.dragStartValue !== committed;
  return {
    ...context,
    color: snapped,
    dragStartValue: null,
    dragChangedValue: null,
    committedOnLastEvent: didCommit,
  };
}

export const oklchControlledModel = setup({
  schemas: {
    context: types<OklchModelContext>(),
    events: {
      AREA_DRAG_START: types<{ readonly chromaFraction: number }>(),
      AREA_DRAG_MOVE: types<{ readonly chromaFraction: number }>(),
      AREA_DRAG_END: types<{}>(),
      AREA_KEY_END: types<{}>(),
      MODEL_SET: types<{ readonly value: string }>(),
      SET_CANCEL: types<{ readonly cancel: boolean }>(),
    },
  },
}).createMachine({
  id: "jokiColorPickerOklchWidget" as const,
  initial: "idle",
  context: {
    color: INITIAL_OKLCH_COLOR,
    value: INITIAL_OKLCH,
    dragStartValue: null,
    dragChangedValue: null,
    cancelChanges: false,
    committedOnLastEvent: false,
  },
  on: {
    SET_CANCEL: ({ context, event }) => ({
      context: { ...context, cancelChanges: event.cancel, committedOnLastEvent: false },
    }),
  },
  states: {
    idle: {
      on: {
        AREA_DRAG_START: ({ context, event }) => {
          const startValue = context.value;
          const { next, changedValue } = applyOklchArea(context, event.chromaFraction, 0.3);
          return {
            target: "dragging",
            context: {
              ...next,
              dragStartValue: startValue,
              dragChangedValue: changedValue,
              committedOnLastEvent: false,
            },
          };
        },
        AREA_KEY_END: ({ context }) => {
          const xSpec = channelOf("oklch", "chroma");
          const ySpec = channelOf("oklch", "lightness");
          const curX = readChannel(context.color, xSpec);
          const curY = readChannel(context.color, ySpec);
          const nextX = snapChannelValue(xSpec.max, xSpec);
          const nextY = snapChannelValue(curY, ySpec);
          if (nextX === curX && nextY === curY) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          const nextColor = withChannel(withChannel(context.color, xSpec, nextX), ySpec, nextY);
          const nextValue = formatOklchSrgb(nextColor);
          if (nextValue === context.value) {
            return {
              context: {
                ...context,
                color: isInGamut(nextColor, "srgb") ? nextColor : toGamut(nextColor, "srgb"),
                committedOnLastEvent: false,
              },
            };
          }
          if (context.cancelChanges) return { context: { ...context, committedOnLastEvent: false } };
          return {
            context: {
              ...context,
              color: isInGamut(nextColor, "srgb") ? nextColor : toGamut(nextColor, "srgb"),
              value: nextValue,
              committedOnLastEvent: true,
            },
          };
        },
        MODEL_SET: ({ context, event }) => {
          const parsed = colorIn(event.value, "oklch") ?? context.color;
          return {
            context: {
              ...context,
              value: event.value,
              color: event.value === formatOklchSrgb(context.color) ? context.color : parsed,
              committedOnLastEvent: false,
            },
          };
        },
      },
    },
    dragging: {
      on: {
        AREA_DRAG_MOVE: ({ context, event }) => {
          const { next, changedValue } = applyOklchArea(context, event.chromaFraction, 0.3);
          return {
            context: {
              ...next,
              dragChangedValue: changedValue ?? context.dragChangedValue,
              committedOnLastEvent: false,
            },
          };
        },
        AREA_DRAG_END: ({ context }) => ({
          target: "idle",
          context: snapAndCommitOklch(context),
        }),
      },
    },
  },
});
