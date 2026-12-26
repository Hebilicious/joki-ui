import { setup, types } from "xstate";

export type LockKind = "none" | "disabled" | "readonly";
export type SwatchHex = "#ef4444" | "#22c55e" | "#3b82f6";
export type SliderKey = "Home" | "End";
export type AreaKey = "Home" | "End";
export type DragSource = "area" | "slider";

export const SWATCHES: readonly SwatchHex[] = ["#ef4444", "#22c55e", "#3b82f6"];
export const INITIAL_HEX = "#3b82f6";
export const INITIAL_OKLCH = "oklch(0.7 0.1 150)";

interface ColorPoint {
  readonly hue: number;
  readonly sat: number;
  readonly val: number;
}

const KNOWN_COLORS: Readonly<Record<string, { readonly hex: string; readonly hsv: ColorPoint }>> = {
  "#3b82f6": { hex: "#3b82f6", hsv: { hue: 217, sat: 76, val: 96 } },
  "#ef4444": { hex: "#ef4444", hsv: { hue: 0, sat: 72, val: 94 } },
  "#22c55e": { hex: "#22c55e", hsv: { hue: 142, sat: 83, val: 77 } },
  "#663399": { hex: "#663399", hsv: { hue: 270, sat: 67, val: 60 } },
  rebeccapurple: { hex: "#663399", hsv: { hue: 270, sat: 67, val: 60 } },
};

const INITIAL_HSV: ColorPoint = KNOWN_COLORS[INITIAL_HEX]!.hsv;

export interface ColorPickerModelContext {
  readonly hsv: ColorPoint;
  readonly exactHex: string | null;
  readonly draftText: string | null;
  readonly dragSource: DragSource | null;
  readonly dragStartKey: string | null;
  readonly dragChanged: boolean;
  readonly cancelChanges: boolean;
  readonly lockKind: LockKind;
  readonly committedOnLastEvent: boolean;
}

function pointKey(hsv: ColorPoint): string {
  return hsv.sat === 0 || hsv.val === 0
    ? `gray:${hsv.val}`
    : `${hsv.hue % 360}:${hsv.sat}:${hsv.val}`;
}

export function expectedSwatch(exactHex: string | null): SwatchHex | null {
  return exactHex === "#ef4444" || exactHex === "#22c55e" || exactHex === "#3b82f6" ? exactHex : null;
}

function applyPoint(
  context: ColorPickerModelContext,
  nextHsv: ColorPoint,
  exactHex: string | null,
  commit: boolean,
): { readonly next: ColorPickerModelContext; readonly changed: boolean } {
  const changed = pointKey(nextHsv) !== pointKey(context.hsv);
  if (!changed) {
    return {
      next: { ...context, hsv: nextHsv, committedOnLastEvent: false },
      changed: false,
    };
  }
  if (context.cancelChanges) {
    return { next: { ...context, committedOnLastEvent: false }, changed: false };
  }
  return {
    next: {
      ...context,
      hsv: nextHsv,
      exactHex,
      committedOnLastEvent: commit,
    },
    changed: true,
  };
}

function applyDragPoint(
  context: ColorPickerModelContext,
  source: DragSource,
  fraction: number,
): { readonly next: ColorPickerModelContext; readonly changed: boolean } {
  const nextHsv: ColorPoint =
    source === "slider"
      ? { ...context.hsv, hue: Math.round(fraction * 360) }
      : { ...context.hsv, sat: Math.round(fraction * 100), val: Math.round((1 - fraction) * 100) };
  return applyPoint(context, nextHsv, null, false);
}

function finishDrag(context: ColorPickerModelContext): ColorPickerModelContext {
  const didCommit = context.dragChanged && context.dragStartKey !== null && context.dragStartKey !== pointKey(context.hsv);
  return {
    ...context,
    dragSource: null,
    dragStartKey: null,
    dragChanged: false,
    committedOnLastEvent: didCommit,
  };
}

function commitDraft(context: ColorPickerModelContext): ColorPickerModelContext {
  const draft = context.draftText;
  const cleared: ColorPickerModelContext = { ...context, draftText: null, committedOnLastEvent: false };
  const known = draft === null ? undefined : KNOWN_COLORS[draft];
  if (known === undefined) return cleared;
  return applyPoint(cleared, known.hsv, known.hex, true).next;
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
    exactHex: INITIAL_HEX,
    draftText: null,
    dragSource: null,
    dragStartKey: null,
    dragChanged: false,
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
          const nextHue = event.key === "Home" ? 0 : 360;
          return {
            context: applyPoint(context, { ...context.hsv, hue: nextHue }, null, true).next,
          };
        },
        AREA_KEY: ({ context, event }) => {
          const nextSat = event.key === "Home" ? 0 : 100;
          return {
            context: applyPoint(context, { ...context.hsv, sat: nextSat }, null, true).next,
          };
        },
        DRAG_START: ({ context, event }) => {
          const startKey = pointKey(context.hsv);
          const { next, changed } = applyDragPoint(context, event.source, event.fraction);
          return {
            target: "dragging",
            context: {
              ...next,
              draftText: null,
              dragSource: event.source,
              dragStartKey: startKey,
              dragChanged: changed,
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
          return { context: applyPoint(context, known.hsv, known.hex, true).next };
        },
        CONTROLLER_SET: ({ context, event }) => {
          const known = KNOWN_COLORS[event.value];
          if (known === undefined) return { context: { ...context, committedOnLastEvent: false } };
          return { context: applyPoint(context, known.hsv, known.hex, false).next };
        },
        FORM_RESET: ({ context }) => ({
          context: applyPoint(context, INITIAL_HSV, INITIAL_HEX, false).next,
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
          const { next, changed } = applyDragPoint(context, source, event.fraction);
          return {
            context: {
              ...next,
              dragChanged: context.dragChanged || changed,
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
          const applied = applyPoint(context, known.hsv, known.hex, false);
          if (!applied.changed && pointKey(known.hsv) !== pointKey(context.hsv)) {
            return { context: { ...context, committedOnLastEvent: false } };
          }
          return {
            target: "idle",
            context: { ...applied.next, draftText: null },
          };
        },
        FORM_RESET: ({ context }) => ({
          target: "idle",
          context: applyPoint({ ...context, draftText: null }, INITIAL_HSV, INITIAL_HEX, false).next,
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
  readonly exactValue: string | null;
  readonly outOfGamut: boolean;
  readonly atSrgbEdge: boolean;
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
    outOfGamut: false,
    atSrgbEdge: false,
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
              outOfGamut: oog,
              atSrgbEdge: oog,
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
              outOfGamut: false,
              atSrgbEdge: true,
              committedOnLastEvent: true,
            },
          };
        },
        MODEL_SET: ({ context, event }) => ({
          context: {
            ...context,
            exactValue: event.value,
            outOfGamut: false,
            atSrgbEdge: false,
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
              outOfGamut: oog,
              atSrgbEdge: oog,
              dragChanged: true,
              committedOnLastEvent: false,
            },
          };
        },
        AREA_DRAG_END: ({ context }) => ({
          target: "idle",
          context: {
            ...context,
            outOfGamut: false,
            dragChanged: false,
            committedOnLastEvent: context.dragChanged,
          },
        }),
      },
    },
  },
});
