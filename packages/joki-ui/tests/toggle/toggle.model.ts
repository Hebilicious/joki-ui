import { setup, types } from "xstate";

export const ALL_TOGGLES = ["bold", "italic", "strike", "underline"] as const;
export type ToggleKey = (typeof ALL_TOGGLES)[number];
export type EnabledToggleKey = Exclude<ToggleKey, "strike">;

function isDisabledToggle(key: ToggleKey): boolean {
  return key === "strike";
}

function stepToggle(current: ToggleKey, step: 1 | -1, loop: boolean): ToggleKey {
  const index = ALL_TOGGLES.indexOf(current);
  const next = index + step;
  if (loop) return ALL_TOGGLES[(next + ALL_TOGGLES.length) % ALL_TOGGLES.length]!;
  return ALL_TOGGLES[Math.min(Math.max(next, 0), ALL_TOGGLES.length - 1)]!;
}

function nextPressed(
  current: readonly ToggleKey[],
  key: ToggleKey,
  multiple: boolean,
  deselectable: boolean,
): readonly ToggleKey[] {
  if (isDisabledToggle(key)) return current;
  const active = current.includes(key);
  if (multiple) {
    const next = active ? current.filter((item) => item !== key) : [...current, key];
    return ALL_TOGGLES.filter((item) => next.includes(item));
  }
  if (active) return deselectable ? [] : current;
  return [key];
}

export interface ToggleGroupModelInput {
  readonly multiple: boolean;
  readonly deselectable: boolean;
  readonly loop: boolean;
}

export interface ToggleGroupModelContext {
  readonly multiple: boolean;
  readonly deselectable: boolean;
  readonly loop: boolean;
  readonly pressed: readonly ToggleKey[];
  readonly focused: ToggleKey | undefined;
  readonly remembered: ToggleKey | undefined;
}

function moveFocus(context: ToggleGroupModelContext, target: ToggleKey) {
  return {
    context: {
      ...context,
      focused: target,
      remembered: target,
    },
  };
}

export const toggleGroupModel = setup({
  schemas: {
    input: types<ToggleGroupModelInput>(),
    context: types<ToggleGroupModelContext>(),
    events: {
      FOCUS_ITEM: types<{ value: ToggleKey }>(),
      CLICK_ITEM: types<{ value: ToggleKey }>(),
      ARROW_RIGHT: types<{}>(),
      ARROW_LEFT: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      SPACE: types<{}>(),
      ENTER: types<{}>(),
      LEAVE: types<{}>(),
      MODEL_SET: types<{ value: readonly EnabledToggleKey[] }>(),
      MODEL_CLEAR: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiToggleGroupWidget" as const,
  initial: "outside",
  context: ({ input }) => ({
    multiple: input.multiple,
    deselectable: input.deselectable,
    loop: input.loop,
    pressed: [],
    focused: undefined,
    remembered: undefined,
  }),
  on: {
    FOCUS_ITEM: ({ context, event }) => ({
      target: ".focused",
      context: { ...context, focused: event.value, remembered: event.value },
    }),
    CLICK_ITEM: ({ context, event }) => ({
      target: ".focused",
      context: {
        ...context,
        focused: event.value,
        remembered: event.value,
        pressed: nextPressed(context.pressed, event.value, context.multiple, context.deselectable),
      },
    }),
    MODEL_SET: ({ context, event }) => ({
      context: { ...context, pressed: [...event.value] },
    }),
    MODEL_CLEAR: ({ context }) => ({
      context: { ...context, pressed: [] },
    }),
  },
  states: {
    outside: {},
    focused: {
      on: {
        ARROW_RIGHT: ({ context }) => moveFocus(context, stepToggle(context.focused!, 1, context.loop)),
        ARROW_LEFT: ({ context }) => moveFocus(context, stepToggle(context.focused!, -1, context.loop)),
        HOME: ({ context }) => moveFocus(context, ALL_TOGGLES[0]),
        END: ({ context }) => moveFocus(context, ALL_TOGGLES[ALL_TOGGLES.length - 1]!),
        SPACE: ({ context }) => ({
          context: {
            ...context,
            pressed: nextPressed(context.pressed, context.focused!, context.multiple, context.deselectable),
          },
        }),
        ENTER: ({ context }) => ({
          context: {
            ...context,
            pressed: nextPressed(context.pressed, context.focused!, context.multiple, context.deselectable),
          },
        }),
        LEAVE: ({ context }) => ({
          target: "outside",
          context: { ...context, focused: undefined },
        }),
      },
    },
  },
});
