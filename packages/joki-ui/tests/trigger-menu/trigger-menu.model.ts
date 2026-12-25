import { setup, types } from "xstate";
import { PEOPLE, type DemoItem } from "./fixtures/demo-data.js";

export type QueryChar = "a" | "l" | "z";

export interface TriggerMenuModelContext {
  readonly value: string;
  readonly query: string;
  readonly triggerStart: number;
  readonly activeIndex: number;
  readonly navigated: boolean;
  readonly dismissedAt: number | null;
}

function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function matchingPeople(query: string): readonly DemoItem[] {
  if (query === "") return PEOPLE;
  const needle = fold(query);
  return PEOPLE.filter(
    (item) =>
      fold(item.label).includes(needle) ||
      (item.keywords?.some((keyword) => fold(keyword).includes(needle)) ?? false),
  );
}

function firstEnabledIndex(items: readonly DemoItem[]): number {
  return items.findIndex((item) => !item.disabled);
}

function stepActive(items: readonly DemoItem[], activeIndex: number, step: 1 | -1): number {
  const enabled = items.flatMap((item, index) => (item.disabled ? [] : [index]));
  if (enabled.length === 0) return -1;
  const pos = enabled.indexOf(activeIndex);
  if (pos < 0) return step > 0 ? enabled[0]! : enabled[enabled.length - 1]!;
  return enabled[(pos + step + enabled.length) % enabled.length]!;
}

export const triggerMenuModel = setup({
  schemas: {
    context: types<TriggerMenuModelContext>(),
    events: {
      TYPE_TRIGGER: types<{}>(),
      TYPE_CHAR: types<{ char: QueryChar }>(),
      BACKSPACE: types<{}>(),
      TYPE_SPACE: types<{}>(),
      ARROW_DOWN: types<{}>(),
      ARROW_UP: types<{}>(),
      COMMIT_ENTER: types<{}>(),
      COMMIT_TAB: types<{}>(),
      ESCAPE: types<{}>(),
      REOPEN_SHORTCUT: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiTriggerMenuWidget" as const,
  initial: "closed",
  context: {
    value: "",
    query: "",
    triggerStart: -1,
    activeIndex: -1,
    navigated: false,
    dismissedAt: null,
  },
  states: {
    closed: {
      on: {
        TYPE_TRIGGER: ({ context }) => {
          const prefix = context.value === "" || context.value.endsWith(" ") ? "" : " ";
          const triggerStart = context.value.length + prefix.length;
          const value = `${context.value}${prefix}@`;
          const items = matchingPeople("");
          return {
            target: "open",
            context: {
              value,
              query: "",
              triggerStart,
              activeIndex: firstEnabledIndex(items),
              navigated: false,
              dismissedAt: context.dismissedAt,
            },
          };
        },
        TYPE_CHAR: ({ context, event }) => {
          if (context.dismissedAt === null) return undefined;
          const value = `${context.value}${event.char}`;
          return {
            context: {
              ...context,
              value,
              query: value.slice(context.dismissedAt + 1),
            },
          };
        },
        REOPEN_SHORTCUT: ({ context }) => {
          if (context.dismissedAt === null) return undefined;
          const query = context.value.slice(context.dismissedAt + 1);
          const items = matchingPeople(query);
          if (items.length === 0) return undefined;
          return {
            target: "open",
            context: {
              value: context.value,
              query,
              triggerStart: context.dismissedAt,
              activeIndex: firstEnabledIndex(items),
              navigated: false,
              dismissedAt: null,
            },
          };
        },
        ESCAPE: () => ({}),
      },
    },
    open: {
      on: {
        TYPE_CHAR: ({ context, event }) => {
          const query = `${context.query}${event.char}`;
          const value = `${context.value}${event.char}`;
          const items = matchingPeople(query);
          if (items.length === 0) {
            return {
              target: "emptyHidden",
              context: {
                ...context,
                value,
                query,
                activeIndex: -1,
                navigated: false,
              },
            };
          }
          return {
            context: {
              ...context,
              value,
              query,
              activeIndex: firstEnabledIndex(items),
              navigated: false,
            },
          };
        },
        BACKSPACE: ({ context }) => {
          const value = context.value.slice(0, -1);
          if (context.query.length === 0) {
            return {
              target: "closed",
              context: {
                value,
                query: "",
                triggerStart: -1,
                activeIndex: -1,
                navigated: false,
                dismissedAt: null,
              },
            };
          }
          const query = context.query.slice(0, -1);
          const items = matchingPeople(query);
          return {
            context: {
              ...context,
              value,
              query,
              activeIndex: firstEnabledIndex(items),
              navigated: false,
            },
          };
        },
        TYPE_SPACE: ({ context }) => ({
          target: "closed",
          context: {
            value: `${context.value} `,
            query: "",
            triggerStart: -1,
            activeIndex: -1,
            navigated: false,
            dismissedAt: null,
          },
        }),
        ARROW_DOWN: ({ context }) => ({
          context: {
            ...context,
            activeIndex: stepActive(matchingPeople(context.query), context.activeIndex, 1),
            navigated: true,
          },
        }),
        ARROW_UP: ({ context }) => ({
          context: {
            ...context,
            activeIndex: stepActive(matchingPeople(context.query), context.activeIndex, -1),
            navigated: true,
          },
        }),
        COMMIT_ENTER: ({ context }) => {
          const picked = matchingPeople(context.query)[context.activeIndex];
          if (picked === undefined || picked.disabled) return undefined;
          const value = `${context.value.slice(0, context.triggerStart)}@${picked.label} `;
          return {
            target: "closed",
            context: {
              value,
              query: "",
              triggerStart: -1,
              activeIndex: -1,
              navigated: false,
              dismissedAt: null,
            },
          };
        },
        COMMIT_TAB: ({ context }) => {
          const picked = matchingPeople(context.query)[context.activeIndex];
          if (picked === undefined || picked.disabled) return undefined;
          const value = `${context.value.slice(0, context.triggerStart)}@${picked.label} `;
          return {
            target: "closed",
            context: {
              value,
              query: "",
              triggerStart: -1,
              activeIndex: -1,
              navigated: false,
              dismissedAt: null,
            },
          };
        },
        ESCAPE: ({ context }) => ({
          target: "closed",
          context: {
            value: context.value,
            query: context.query,
            triggerStart: -1,
            activeIndex: -1,
            navigated: false,
            dismissedAt: context.triggerStart,
          },
        }),
      },
    },
    emptyHidden: {
      on: {
        BACKSPACE: ({ context }) => {
          const value = context.value.slice(0, -1);
          const query = context.query.slice(0, -1);
          const items = matchingPeople(query);
          if (items.length === 0) {
            return {
              context: {
                ...context,
                value,
                query,
              },
            };
          }
          return {
            target: "open",
            context: {
              ...context,
              value,
              query,
              activeIndex: firstEnabledIndex(items),
              navigated: false,
            },
          };
        },
        TYPE_SPACE: ({ context }) => ({
          target: "closed",
          context: {
            value: `${context.value} `,
            query: "",
            triggerStart: -1,
            activeIndex: -1,
            navigated: false,
            dismissedAt: null,
          },
        }),
      },
    },
  },
});
