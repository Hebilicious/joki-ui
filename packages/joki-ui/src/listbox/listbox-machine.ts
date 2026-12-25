import { setup, types } from "xstate";
import type { RangeAnchor } from "./listbox-range.js";

export interface StandaloneListboxContext {
  readonly highlighted: string | null;
  readonly remembered: string | null;
  readonly anchor: RangeAnchor | null;
}

function pruneCommon(
  context: StandaloneListboxContext,
  keys: readonly string[],
  enabled: readonly string[],
): Pick<StandaloneListboxContext, "remembered" | "anchor"> {
  const remembered = context.remembered !== null && enabled.includes(context.remembered) ? context.remembered : null;
  const anchor = context.anchor !== null && keys.includes(context.anchor.key) ? context.anchor : null;
  return { remembered, anchor };
}

export const standaloneListboxMachine = setup({
  schemas: {
    context: types<StandaloneListboxContext>(),
    events: {
      FOCUS_OPTION: types<{ readonly key: string; readonly enabled: boolean }>(),
      BLUR: types<{}>(),
      SET_ANCHOR: types<{ readonly anchor: RangeAnchor | null }>(),
      EXTERNAL_VALUE_CHANGE: types<{}>(),
      OPTIONS_CHANGED: types<{ readonly keys: readonly string[]; readonly enabled: readonly string[] }>(),
    },
  },
}).createMachine({
  id: "standaloneListbox" as const,
  initial: "idle",
  context: {
    highlighted: null,
    remembered: null,
    anchor: null,
  },
  on: {
    SET_ANCHOR: ({ context, event }) => ({
      context: { ...context, anchor: event.anchor },
    }),
  },
  states: {
    idle: {
      on: {
        FOCUS_OPTION: ({ context, event }) => ({
          target: "focused",
          context: {
            ...context,
            highlighted: event.key,
            remembered: event.enabled ? event.key : context.remembered,
          },
        }),
        BLUR: () => ({}),
        EXTERNAL_VALUE_CHANGE: ({ context }) => ({
          context: { ...context, remembered: null, anchor: null },
        }),
        OPTIONS_CHANGED: ({ context, event }) => {
          const next = pruneCommon(context, event.keys, event.enabled);
          if (next.remembered === context.remembered && next.anchor === context.anchor) return {};
          return { context: { ...context, ...next } };
        },
      },
    },
    focused: {
      on: {
        FOCUS_OPTION: ({ context, event }) => ({
          context: {
            ...context,
            highlighted: event.key,
            remembered: event.enabled ? event.key : context.remembered,
          },
        }),
        BLUR: ({ context }) => ({
          target: "idle",
          context: { ...context, highlighted: null },
        }),
        EXTERNAL_VALUE_CHANGE: ({ context }) => ({
          context: { ...context, anchor: null },
        }),
        OPTIONS_CHANGED: ({ context, event }) => {
          const common = pruneCommon(context, event.keys, event.enabled);
          const highlighted =
            context.highlighted !== null && event.keys.includes(context.highlighted)
              ? context.highlighted
              : (event.enabled[0] ?? null);
          const remembered =
            highlighted !== null && event.enabled.includes(highlighted) ? highlighted : common.remembered;
          if (
            highlighted === context.highlighted &&
            remembered === context.remembered &&
            common.anchor === context.anchor
          ) {
            return {};
          }
          return {
            context: {
              highlighted,
              remembered,
              anchor: common.anchor,
            },
          };
        },
      },
    },
  },
});
