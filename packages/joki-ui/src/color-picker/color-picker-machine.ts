import { createCallbackLogic, setup, types } from "xstate";

export type ColorPickerDragSource = "area" | "slider";
export type ColorPickerDragReason = "track-press" | "drag";

export interface ColorPickerDragCommitPayload {
  readonly startValue: string | null;
  readonly lastChangedValue: string | null;
  readonly reason: ColorPickerDragReason;
  readonly event: Event | undefined;
}

export interface ColorPickerEyeDropperPickPayload {
  readonly hex: string;
  readonly event: Event | undefined;
}

export type EyeDropperOpen = (signal: AbortSignal) => Promise<{ readonly sRGBHex: string }>;

export interface ColorPickerMachineInput {
  readonly onDragCommit: (payload: ColorPickerDragCommitPayload) => void;
  readonly onCancelDrag: () => void;
  readonly onEyeDropperPick: (payload: ColorPickerEyeDropperPickPayload) => void;
}

export interface ColorPickerMachineContext {
  readonly input: ColorPickerMachineInput;
  readonly dragSource: ColorPickerDragSource | null;
  readonly startValue: string | null;
  readonly lastChangedValue: string | null;
  readonly dragReason: ColorPickerDragReason | null;
  readonly lastEvent: Event | undefined;
  readonly draftText: string | null;
  readonly eyeDropperSource: symbol | null;
  readonly eyeDropperOpen: EyeDropperOpen | null;
}

type ColorPickerMachineEvent =
  | {
      readonly type: "POINTER_DOWN";
      readonly source: ColorPickerDragSource;
      readonly startValue: string;
      readonly event: Event | undefined;
    }
  | {
      readonly type: "POINTER_MOVE";
      readonly changedValue: string;
      readonly reason: ColorPickerDragReason;
      readonly event: Event | undefined;
    }
  | { readonly type: "RECONCILE_DRAG"; readonly value: string }
  | { readonly type: "POINTER_END"; readonly event: Event | undefined }
  | { readonly type: "POINTER_CANCEL"; readonly event: Event | undefined }
  | { readonly type: "TEXT_INPUT"; readonly text: string }
  | { readonly type: "TEXT_COMMIT" }
  | { readonly type: "TEXT_REVERT" }
  | {
      readonly type: "EYEDROPPER_START";
      readonly source: symbol;
      readonly open: EyeDropperOpen;
      readonly event: Event | undefined;
    }
  | { readonly type: "EYEDROPPER_RESOLVE"; readonly hex: string }
  | { readonly type: "EYEDROPPER_CANCEL"; readonly source?: symbol | undefined }
  | { readonly type: "LOCK" }
  | { readonly type: "UNLOCK" };

type Payload<Type extends ColorPickerMachineEvent["type"]> = Omit<
  Extract<ColorPickerMachineEvent, { type: Type }>,
  "type"
>;

const CLEARED_FIELDS = {
  dragSource: null,
  startValue: null,
  lastChangedValue: null,
  dragReason: null,
  lastEvent: undefined,
  draftText: null,
  eyeDropperSource: null,
  eyeDropperOpen: null,
} as const;

const pickEyeDropperActor = createCallbackLogic<
  { type: never },
  { readonly open: EyeDropperOpen | null }
>(({ input, sendBack }) => {
  if (input.open === null) {
    queueMicrotask(() => sendBack({ type: "EYEDROPPER_CANCEL" }));
    return () => {};
  }
  const controller = new AbortController();
  let active = true;
  let promise: Promise<{ readonly sRGBHex: string }>;
  try {
    promise = input.open(controller.signal);
  } catch {
    queueMicrotask(() => {
      if (active) sendBack({ type: "EYEDROPPER_CANCEL" });
    });
    return () => {
      active = false;
      controller.abort();
    };
  }
  void Promise.resolve(promise).then(
    (result) => {
      if (!active) return;
      if (typeof result?.sRGBHex === "string") {
        sendBack({ type: "EYEDROPPER_RESOLVE", hex: result.sRGBHex });
      } else {
        sendBack({ type: "EYEDROPPER_CANCEL" });
      }
    },
    () => {
      if (active) sendBack({ type: "EYEDROPPER_CANCEL" });
    },
  );
  return () => {
    active = false;
    controller.abort();
  };
});

function enterDragging(
  context: ColorPickerMachineContext,
  event: Extract<ColorPickerMachineEvent, { type: "POINTER_DOWN" }>,
) {
  return {
    target: "dragging" as const,
    context: {
      ...context,
      ...CLEARED_FIELDS,
      dragSource: event.source,
      startValue: event.startValue,
      dragReason: "track-press" as const,
      lastEvent: event.event,
    },
  };
}

function enterPicking(
  context: ColorPickerMachineContext,
  event: Extract<ColorPickerMachineEvent, { type: "EYEDROPPER_START" }>,
) {
  return {
    target: "picking" as const,
    context: {
      ...context,
      ...CLEARED_FIELDS,
      eyeDropperSource: event.source,
      eyeDropperOpen: event.open,
      lastEvent: event.event,
    },
  };
}

function commitPayload(
  context: ColorPickerMachineContext,
  event: Event | undefined,
): ColorPickerDragCommitPayload {
  return {
    startValue: context.startValue,
    lastChangedValue: context.lastChangedValue,
    reason: context.dragReason ?? "track-press",
    event: event ?? context.lastEvent,
  };
}

function endDrag(
  args: {
    readonly context: ColorPickerMachineContext;
    readonly event: { readonly event: Event | undefined };
    readonly actions: {
      readonly dragCommit: (
        a: { context: ColorPickerMachineContext },
        params: ColorPickerDragCommitPayload,
      ) => void;
    };
  },
  enq: (
    action: (a: { context: ColorPickerMachineContext }, params: ColorPickerDragCommitPayload) => void,
    a: { context: ColorPickerMachineContext },
    params: ColorPickerDragCommitPayload,
  ) => void,
) {
  enq(args.actions.dragCommit, args, commitPayload(args.context, args.event.event));
  return {
    target: "idle" as const,
    context: { ...args.context, ...CLEARED_FIELDS },
  };
}

export const colorPickerMachine = setup({
  schemas: {
    input: types<ColorPickerMachineInput>(),
    context: types<ColorPickerMachineContext>(),
    events: {
      POINTER_DOWN: types<Payload<"POINTER_DOWN">>(),
      POINTER_MOVE: types<Payload<"POINTER_MOVE">>(),
      RECONCILE_DRAG: types<Payload<"RECONCILE_DRAG">>(),
      POINTER_END: types<Payload<"POINTER_END">>(),
      POINTER_CANCEL: types<Payload<"POINTER_CANCEL">>(),
      TEXT_INPUT: types<Payload<"TEXT_INPUT">>(),
      TEXT_COMMIT: types<Payload<"TEXT_COMMIT">>(),
      TEXT_REVERT: types<Payload<"TEXT_REVERT">>(),
      EYEDROPPER_START: types<Payload<"EYEDROPPER_START">>(),
      EYEDROPPER_RESOLVE: types<Payload<"EYEDROPPER_RESOLVE">>(),
      EYEDROPPER_CANCEL: types<Payload<"EYEDROPPER_CANCEL">>(),
      LOCK: types<Payload<"LOCK">>(),
      UNLOCK: types<Payload<"UNLOCK">>(),
    },
  },
  actors: {
    pickEyeDropper: pickEyeDropperActor,
  },
  actions: {
    dragCommit: ({ context }: { context: ColorPickerMachineContext }, params: ColorPickerDragCommitPayload) => {
      context.input.onDragCommit(params);
    },
    cancelDrag: ({ context }: { context: ColorPickerMachineContext }) => {
      context.input.onCancelDrag();
    },
    eyeDropperPick: (
      { context }: { context: ColorPickerMachineContext },
      params: ColorPickerEyeDropperPickPayload,
    ) => {
      context.input.onEyeDropperPick(params);
    },
  },
}).createMachine({
  id: "colorPicker" as const,
  initial: "idle",
  context: ({ input }) => ({
    input,
    ...CLEARED_FIELDS,
  }),
  states: {
    idle: {
      on: {
        POINTER_DOWN: ({ context, event }) => enterDragging(context, event),
        TEXT_INPUT: ({ context, event }) => ({
          target: "editingText",
          context: { ...context, ...CLEARED_FIELDS, draftText: event.text },
        }),
        EYEDROPPER_START: ({ context, event }) => enterPicking(context, event),
        LOCK: ({ context }) => ({
          target: "locked",
          context: { ...context, ...CLEARED_FIELDS },
        }),
      },
    },
    dragging: {
      on: {
        POINTER_MOVE: ({ context, event }) => ({
          context: {
            ...context,
            lastChangedValue: event.changedValue,
            dragReason: event.reason === "drag" ? "drag" : (context.dragReason ?? "track-press"),
            lastEvent: event.event,
          },
        }),
        RECONCILE_DRAG: ({ context, event }) => ({
          context: {
            ...context,
            lastChangedValue: event.value,
          },
        }),
        POINTER_END: endDrag,
        POINTER_CANCEL: endDrag,
        LOCK: (args, enq) => {
          enq(args.actions.cancelDrag, args);
          enq(args.actions.dragCommit, args, commitPayload(args.context, args.context.lastEvent));
          return {
            target: "locked",
            context: { ...args.context, ...CLEARED_FIELDS },
          };
        },
      },
    },
    editingText: {
      on: {
        TEXT_INPUT: ({ context, event }) => ({
          context: { ...context, draftText: event.text },
        }),
        TEXT_COMMIT: ({ context }) => ({
          target: "idle",
          context: { ...context, ...CLEARED_FIELDS },
        }),
        TEXT_REVERT: ({ context }) => ({
          target: "idle",
          context: { ...context, ...CLEARED_FIELDS },
        }),
        POINTER_DOWN: ({ context, event }) => enterDragging(context, event),
        EYEDROPPER_START: ({ context, event }) => enterPicking(context, event),
        LOCK: ({ context }) => ({
          target: "locked",
          context: { ...context, ...CLEARED_FIELDS },
        }),
      },
    },
    picking: {
      invoke: {
        src: "pickEyeDropper",
        input: ({ context }) => ({ open: context.eyeDropperOpen }),
      },
      on: {
        EYEDROPPER_RESOLVE: (args, enq) => {
          enq(args.actions.eyeDropperPick, args, {
            hex: args.event.hex,
            event: args.context.lastEvent,
          });
          return {
            target: "idle",
            context: { ...args.context, ...CLEARED_FIELDS },
          };
        },
        EYEDROPPER_CANCEL: ({ context, event }) => {
          if (event.source !== undefined && event.source !== context.eyeDropperSource) {
            return { context };
          }
          return {
            target: "idle",
            context: { ...context, ...CLEARED_FIELDS },
          };
        },
        LOCK: ({ context }) => ({
          target: "locked",
          context: { ...context, ...CLEARED_FIELDS },
        }),
      },
    },
    locked: {
      on: {
        UNLOCK: ({ context }) => ({
          target: "idle",
          context: { ...context, ...CLEARED_FIELDS },
        }),
      },
    },
  },
});
