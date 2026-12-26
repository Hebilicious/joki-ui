import { setup, types } from "xstate";

export type LockKind = "none" | "disabled" | "readonly";
export type SwatchHex = "#ef4444" | "#22c55e" | "#3b82f6";
export type SliderKey = "ArrowRight" | "Shift+ArrowLeft" | "Home" | "End";
export type AreaKey = "ArrowUp" | "ArrowLeft" | "Home" | "End";
export type DragSource = "area" | "slider";

export const SWATCHES: readonly SwatchHex[] = ["#ef4444", "#22c55e", "#3b82f6"];
export const INITIAL_HEX = "#3b82f6";
export const INITIAL_OKLCH = "oklch(0.7 0.1 150)";

interface HsvPoint {
  readonly hue: number;
  readonly sat: number;
  readonly val: number;
}

function rgbToHsv(r: number, g: number, b: number): HsvPoint {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const hue =
    delta === 0
      ? 0
      : max === r
        ? (((g - b) / delta) % 6 + 6) % 6 * 60
        : max === g
          ? ((b - r) / delta + 2) * 60
          : ((r - g) / delta + 4) * 60;
  return {
    hue,
    sat: max === 0 ? 0 : (delta / max) * 100,
    val: (max / 255) * 100,
  };
}

const KNOWN_COLORS: Readonly<Record<string, { readonly hex: string; readonly hsv: HsvPoint }>> = {
  "#3b82f6": { hex: "#3b82f6", hsv: rgbToHsv(0x3b, 0x82, 0xf6) },
  "#ef4444": { hex: "#ef4444", hsv: rgbToHsv(0xef, 0x44, 0x44) },
  "#22c55e": { hex: "#22c55e", hsv: rgbToHsv(0x22, 0xc5, 0x5e) },
  "#663399": { hex: "#663399", hsv: rgbToHsv(0x66, 0x33, 0x99) },
  rebeccapurple: { hex: "#663399", hsv: rgbToHsv(0x66, 0x33, 0x99) },
};

const INITIAL_HSV: HsvPoint = KNOWN_COLORS[INITIAL_HEX]!.hsv;

function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}

function hsvToHex(hsv: HsvPoint): string {
  const h = ((hsv.hue % 360) + 360) % 360;
  const s = clamp(hsv.sat, 0, 100) / 100;
  const v = clamp(hsv.val, 0, 100) / 100;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const byte = (n: number) =>
    Math.round(clamp(n + m, 0, 1) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${byte(r)}${byte(g)}${byte(b)}`;
}

export function expectedSwatch(hex: string): SwatchHex | null {
  return hex === "#ef4444" || hex === "#22c55e" || hex === "#3b82f6" ? hex : null;
}

export interface ColorPickerModelContext {
  readonly hsv: HsvPoint;
  readonly value: string;
  readonly draftText: string | null;
  readonly dragSource: DragSource | null;
  readonly dragStartValue: string | null;
  readonly dragChangedValue: string | null;
  readonly cancelChanges: boolean;
  readonly lockKind: LockKind;
  readonly committedOnLastEvent: boolean;
}

function applyHsv(
  context: ColorPickerModelContext,
  nextHsv: HsvPoint,
  explicitHex: string | null,
  commit: boolean,
): { readonly next: ColorPickerModelContext; readonly changedValue: string | null } {
  const nextValue = explicitHex ?? hsvToHex(nextHsv);
  if (nextValue === context.value) {
    return { next: { ...context, hsv: nextHsv, committedOnLastEvent: false }, changedValue: null };
  }
  if (context.cancelChanges) {
    return { next: { ...context, committedOnLastEvent: false }, changedValue: null };
  }
  return {
    next: { ...context, hsv: nextHsv, value: nextValue, committedOnLastEvent: commit },
    changedValue: nextValue,
  };
}

function applyDragPoint(
  context: ColorPickerModelContext,
  source: DragSource,
  fraction: number,
): { readonly next: ColorPickerModelContext; readonly changedValue: string | null } {
  const nextHsv: HsvPoint =
    source === "slider"
      ? { ...context.hsv, hue: Math.round(clamp(fraction, 0, 1) * 360) }
      : {
          ...context.hsv,
          sat: Math.round(clamp(fraction, 0, 1) * 100),
          val: Math.round(clamp(1 - fraction, 0, 1) * 100),
        };
  if (
    nextHsv.hue === context.hsv.hue &&
    nextHsv.sat === context.hsv.sat &&
    nextHsv.val === context.hsv.val
  ) {
    return { next: { ...context, committedOnLastEvent: false }, changedValue: null };
  }
  return applyHsv(context, nextHsv, null, false);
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

function commitDraft(context: ColorPickerModelContext): ColorPickerModelContext {
  const draft = context.draftText;
  const cleared: ColorPickerModelContext = { ...context, draftText: null, committedOnLastEvent: false };
  const known = draft === null ? undefined : KNOWN_COLORS[draft];
  if (known === undefined) return cleared;
  return applyHsv(cleared, known.hsv, known.hex, true).next;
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
    hsv: INITIAL_HSV,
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
        SLIDER_KEY: ({ context, event }) => {
          const cur = context.hsv.hue;
          const target =
            event.key === "ArrowRight"
              ? cur + 1
              : event.key === "Shift+ArrowLeft"
                ? cur - 10
                : event.key === "Home"
                  ? 0
                  : 360;
          const nextHue = Math.round(clamp(target, 0, 360));
          if (nextHue === cur) return { context: { ...context, committedOnLastEvent: false } };
          return {
            context: applyHsv(context, { ...context.hsv, hue: nextHue }, null, true).next,
          };
        },
        AREA_KEY: ({ context, event }) => {
          let nextSat = context.hsv.sat;
          let nextVal = context.hsv.val;
          if (event.key === "ArrowUp") nextVal = Math.round(clamp(nextVal + 1, 0, 100));
          else if (event.key === "ArrowLeft") nextSat = Math.round(clamp(nextSat - 1, 0, 100));
          else if (event.key === "Home") nextSat = 0;
          else nextSat = 100;
          if (event.key === "ArrowUp") nextSat = Math.round(clamp(nextSat, 0, 100));
          else nextVal = Math.round(clamp(nextVal, 0, 100));
          if (nextSat === context.hsv.sat && nextVal === context.hsv.val) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return {
            context: applyHsv(context, { ...context.hsv, sat: nextSat, val: nextVal }, null, true).next,
          };
        },
        DRAG_START: ({ context, event }) => {
          const startValue = context.value;
          const { next, changedValue } = applyDragPoint(context, event.source, event.fraction);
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
          const known = KNOWN_COLORS[event.value]!;
          return { context: applyHsv(context, known.hsv, known.hex, true).next };
        },
        CONTROLLER_SET: ({ context, event }) => {
          const known = KNOWN_COLORS[event.value];
          if (known === undefined) return { context: { ...context, committedOnLastEvent: false } };
          return { context: applyHsv(context, known.hsv, known.hex, false).next };
        },
        FORM_RESET: ({ context }) => ({
          context: applyHsv(context, INITIAL_HSV, INITIAL_HEX, false).next,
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
          const { next, changedValue } = applyDragPoint(context, source, event.fraction);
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
        TEXT_ENTER: ({ context }) => ({
          target: "idle",
          context: commitDraft(context),
        }),
        TEXT_BLUR: ({ context }) => ({
          target: "idle",
          context: commitDraft(context),
        }),
        TEXT_ESCAPE: ({ context }) => ({
          target: "idle",
          context: { ...context, draftText: null, committedOnLastEvent: false },
        }),
        CONTROLLER_SET: ({ context, event }) => {
          const known = KNOWN_COLORS[event.value];
          if (known === undefined) return { context: { ...context, committedOnLastEvent: false } };
          const applied = applyHsv(context, known.hsv, known.hex, false);
          if (applied.changedValue === null && known.hex !== context.value) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return {
            target: "idle",
            context: { ...applied.next, draftText: null },
          };
        },
        FORM_RESET: ({ context }) => ({
          target: "idle",
          context: applyHsv({ ...context, draftText: null }, INITIAL_HSV, INITIAL_HEX, false).next,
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

export type OklchChromaBand = "initial-0.1" | "blue-0.12" | "srgb-edge" | "oog-0.38";

export interface OklchModelContext {
  readonly exactValue: string | null;
  readonly hueBand: "green" | "blue";
  readonly chromaBand: OklchChromaBand;
  readonly lightnessBand: "70" | "60";
  readonly outOfGamut: boolean;
  readonly dragChanged: boolean;
  readonly cancelChanges: boolean;
  readonly committedOnLastEvent: boolean;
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
    exactValue: INITIAL_OKLCH,
    hueBand: "green" as const,
    chromaBand: "initial-0.1" as OklchChromaBand,
    lightnessBand: "70" as const,
    outOfGamut: false,
    dragChanged: false,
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
          const oog = event.chromaFraction > 0.7;
          if (context.cancelChanges) {
            return {
              target: "dragging",
              context: { ...context, dragChanged: false, committedOnLastEvent: false },
            };
          }
          const changed = oog || context.exactValue !== INITIAL_OKLCH;
          return {
            target: "dragging",
            context: {
              ...context,
              exactValue: changed ? null : context.exactValue,
              chromaBand: oog ? "oog-0.38" : "initial-0.1",
              lightnessBand: "70",
              outOfGamut: oog,
              dragChanged: changed,
              committedOnLastEvent: false,
            },
          };
        },
        AREA_KEY_END: ({ context }) => {
          if (context.cancelChanges) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return {
            context: {
              ...context,
              exactValue: null,
              chromaBand: "srgb-edge",
              outOfGamut: false,
              committedOnLastEvent: true,
            },
          };
        },
        MODEL_SET: ({ context, event }) => ({
          context: {
            ...context,
            exactValue: event.value,
            hueBand: event.value === "oklch(0.6 0.12 250)" ? "blue" : "green",
            chromaBand: event.value === "oklch(0.6 0.12 250)" ? "blue-0.12" : "initial-0.1",
            lightnessBand: event.value === "oklch(0.6 0.12 250)" ? "60" : "70",
            outOfGamut: false,
            committedOnLastEvent: false,
          },
        }),
      },
    },
    dragging: {
      on: {
        AREA_DRAG_MOVE: ({ context, event }) => {
          const oog = event.chromaFraction > 0.7;
          if (context.cancelChanges) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return {
            context: {
              ...context,
              exactValue: null,
              chromaBand: oog ? "oog-0.38" : "initial-0.1",
              lightnessBand: "70",
              outOfGamut: oog,
              dragChanged: true,
              committedOnLastEvent: false,
            },
          };
        },
        AREA_DRAG_END: ({ context }) => ({
          target: "idle",
          context: {
            ...context,
            chromaBand: context.outOfGamut ? "srgb-edge" : context.chromaBand,
            outOfGamut: false,
            dragChanged: false,
            committedOnLastEvent: context.dragChanged,
          },
        }),
      },
    },
  },
});
