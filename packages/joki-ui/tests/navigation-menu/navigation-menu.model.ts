import { setup, types } from "xstate";

export const NAV_TRIGGERS = ["products", "guides"] as const;
export type NavTriggerKey = (typeof NAV_TRIGGERS)[number];

export const TOP_LEVEL_STOPS = ["products", "guides", "pricing"] as const;
export type TopLevelStop = (typeof TOP_LEVEL_STOPS)[number];

export type FocusLocation =
  | { readonly kind: "outside" }
  | { readonly kind: "top"; readonly item: TopLevelStop }
  | { readonly kind: "panel"; readonly item: NavTriggerKey };

export interface NavMenuModelContext {
  readonly openValue: NavTriggerKey | null;
  readonly opener: "hover" | "pointer" | "keyboard" | "imperative" | null;
  readonly focus: FocusLocation;
}

function stepTop(current: TopLevelStop, delta: 1 | -1 | "first" | "last"): TopLevelStop {
  if (delta === "first") return TOP_LEVEL_STOPS[0];
  if (delta === "last") return TOP_LEVEL_STOPS[TOP_LEVEL_STOPS.length - 1]!;
  const index = TOP_LEVEL_STOPS.indexOf(current);
  const next = Math.max(0, Math.min(TOP_LEVEL_STOPS.length - 1, index + delta));
  return TOP_LEVEL_STOPS[next]!;
}

export const navigationMenuModel = setup({
  schemas: {
    context: types<NavMenuModelContext>(),
    events: {
      CLICK_TRIGGER: types<{ readonly value: NavTriggerKey }>(),
      HOVER_TRIGGER: types<{ readonly value: NavTriggerKey }>(),
      HOVER_LEAVE: types<{}>(),
      FOCUS_TOP: types<{ readonly item: TopLevelStop }>(),
      ARROW_NEXT: types<{}>(),
      ARROW_PREV: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      ARROW_DOWN_ENTER: types<{}>(),
      ESCAPE: types<{}>(),
      CLICK_PANEL_LINK: types<{}>(),
      OUTSIDE_PRESS: types<{}>(),
      MODEL_SET: types<{ readonly value: NavTriggerKey | null }>(),
    },
  },
}).createMachine({
  id: "jokiNavigationMenuWidget" as const,
  initial: "closed",
  context: () => ({
    openValue: null,
    opener: null,
    focus: { kind: "outside" },
  }),
  on: {
    FOCUS_TOP: ({ context, event }) => ({
      context: { ...context, focus: { kind: "top", item: event.item } },
    }),
    ARROW_NEXT: ({ context }) => {
      if (context.focus.kind !== "top") return {};
      return {
        context: { ...context, focus: { kind: "top", item: stepTop(context.focus.item, 1) } },
      };
    },
    ARROW_PREV: ({ context }) => {
      if (context.focus.kind !== "top") return {};
      return {
        context: { ...context, focus: { kind: "top", item: stepTop(context.focus.item, -1) } },
      };
    },
    HOME: ({ context }) => {
      if (context.focus.kind !== "top") return {};
      return {
        context: { ...context, focus: { kind: "top", item: stepTop(context.focus.item, "first") } },
      };
    },
    END: ({ context }) => {
      if (context.focus.kind !== "top") return {};
      return {
        context: { ...context, focus: { kind: "top", item: stepTop(context.focus.item, "last") } },
      };
    },
    OUTSIDE_PRESS: () => ({
      target: ".closed",
      context: {
        openValue: null,
        opener: null,
        focus: { kind: "outside" },
      },
    }),
    MODEL_SET: ({ context, event }) => {
      if (event.value === context.openValue) return {};
      if (event.value === null) {
        return {
          target: ".closed",
          context: {
            openValue: null,
            opener: null,
            focus: context.focus.kind === "panel" ? { kind: "outside" } : context.focus,
          },
        };
      }
      return {
        target: ".open",
        context: {
          openValue: event.value,
          opener: "imperative",
          focus:
            context.focus.kind === "panel"
              ? { kind: "top", item: context.focus.item }
              : context.focus,
        },
      };
    },
  },
  states: {
    closed: {
      on: {
        CLICK_TRIGGER: ({ event }) => ({
          target: "open",
          context: {
            openValue: event.value,
            opener: "pointer",
            focus: { kind: "top", item: event.value },
          },
        }),
        HOVER_TRIGGER: ({ context, event }) => ({
          target: "open",
          context: {
            ...context,
            openValue: event.value,
            opener: "hover",
          },
        }),
        ARROW_DOWN_ENTER: ({ context }) => {
          if (context.focus.kind !== "top" || context.focus.item === "pricing") return {};
          return {
            target: "open",
            context: {
              openValue: context.focus.item,
              opener: "keyboard",
              focus: { kind: "panel", item: context.focus.item },
            },
          };
        },
      },
    },
    open: {
      on: {
        CLICK_TRIGGER: ({ context, event }) => {
          if (context.openValue !== event.value) {
            return {
              context: {
                openValue: event.value,
                opener: "pointer",
                focus: { kind: "top", item: event.value },
              },
            };
          }
          if (context.opener === "hover") {
            return {
              context: {
                openValue: event.value,
                opener: "pointer",
                focus: { kind: "top", item: event.value },
              },
            };
          }
          return {
            target: "closed",
            context: {
              openValue: null,
              opener: null,
              focus: { kind: "top", item: event.value },
            },
          };
        },
        HOVER_TRIGGER: ({ context, event }) => {
          if (context.openValue === event.value) return {};
          return {
            context: {
              openValue: event.value,
              opener: "hover",
              focus:
                context.focus.kind === "panel"
                  ? { kind: "top", item: context.focus.item }
                  : context.focus,
            },
          };
        },
        HOVER_LEAVE: ({ context }) => {
          if (context.opener !== "hover" || context.focus.kind === "panel") return {};
          return {
            target: "closed",
            context: {
              ...context,
              openValue: null,
              opener: null,
            },
          };
        },
        ARROW_DOWN_ENTER: ({ context }) => {
          if (context.focus.kind !== "top" || context.focus.item === "pricing") return {};
          return {
            context: {
              openValue: context.focus.item,
              opener: "keyboard",
              focus: { kind: "panel", item: context.focus.item },
            },
          };
        },
        ESCAPE: ({ context }) => ({
          target: "closed",
          context: {
            openValue: null,
            opener: null,
            focus:
              context.focus.kind === "outside"
                ? { kind: "outside" }
                : { kind: "top", item: context.openValue! },
          },
        }),
        CLICK_PANEL_LINK: () => ({
          target: "closed",
          context: {
            openValue: null,
            opener: null,
            focus: { kind: "outside" },
          },
        }),
      },
    },
  },
});
