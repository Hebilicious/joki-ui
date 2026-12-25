import { setup, types } from "xstate";

import { moveIndex, type RovingStep } from "../../src/shared/roving-focus.js";
import { commandsForPage, type PaletteCommand } from "./fixtures/command-pages-data.js";

function sameStack(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function sharedPrefix(a: readonly string[], b: readonly string[]): number {
  const limit = Math.min(a.length, b.length);
  let index = 0;
  while (index < limit && a[index] === b[index]) index += 1;
  return index;
}

export type CommandQuery = "" | "them" | "acc" | "da" | "zzz";

export interface CommandModelContext {
  readonly pages: readonly string[];
  readonly queries: readonly string[];
  readonly query: string;
  readonly active: number;
  readonly lastSelected: string | null;
  readonly lastReason: string | null;
  readonly lastEscapePrevented: boolean | null;
}

function currentItems(pages: readonly string[], query: string): readonly PaletteCommand[] {
  return commandsForPage(pages.at(-1) ?? null, query);
}

function enabledOf(items: readonly PaletteCommand[]): number[] {
  return items.flatMap((item, index) => (item.disabled ? [] : [index]));
}

function firstEnabled(pages: readonly string[], query: string): number {
  return enabledOf(currentItems(pages, query))[0] ?? -1;
}

function stepActive(context: CommandModelContext, step: RovingStep): number {
  const enabled = enabledOf(currentItems(context.pages, context.query));
  const pos = enabled.indexOf(context.active);
  const next = enabled[moveIndex(pos, step, enabled.length, true)];
  return next ?? context.active;
}

export const commandPagesModel = setup({
  schemas: {
    context: types<CommandModelContext>(),
    events: {
      TYPE: types<{ readonly query: CommandQuery }>(),
      ARROW_DOWN: types<{}>(),
      ARROW_UP: types<{}>(),
      ENTER: types<{}>(),
      BACKSPACE: types<{}>(),
      ESCAPE: types<{}>(),
      SYNC_PAGES: types<{ readonly pages: readonly string[] }>(),
    },
  },
}).createMachine({
  id: "jokiCommandPagesWidget" as const,
  initial: "root",
  context: {
    pages: [],
    queries: [],
    query: "",
    active: 0,
    lastSelected: null,
    lastReason: null,
    lastEscapePrevented: null,
  },
  on: {
    TYPE: ({ context, event }) =>
      event.query === context.query
        ? {}
        : {
            context: {
              ...context,
              query: event.query,
              active: firstEnabled(context.pages, event.query),
            },
          },
    ARROW_DOWN: ({ context }) => ({
      context: {
        ...context,
        active: stepActive(context, 1),
      },
    }),
    ARROW_UP: ({ context }) => ({
      context: {
        ...context,
        active: stepActive(context, -1),
      },
    }),
    ENTER: ({ context }) => {
      const item = context.active >= 0 ? currentItems(context.pages, context.query)[context.active] : undefined;
      if (item === undefined || item.disabled) return {};
      if (item.page !== undefined) {
        const nextPages = [...context.pages, item.page];
        const nextQueries = [...context.queries.slice(0, context.pages.length), context.query];
        return {
          target: ".nested",
          context: {
            ...context,
            pages: nextPages,
            queries: nextQueries,
            query: "",
            active: firstEnabled(nextPages, ""),
            lastReason: "item-press",
          },
        };
      }
      return {
        context: {
          ...context,
          lastSelected: item.id,
        },
      };
    },
    SYNC_PAGES: ({ context, event }) => {
      if (sameStack(context.pages, event.pages)) return {};
      const nextPages = [...event.pages];
      const prefix = sharedPrefix(context.pages, nextPages);
      return {
        target: nextPages.length === 0 ? ".root" : ".nested",
        context: {
          ...context,
          pages: nextPages,
          queries: context.queries.slice(0, prefix),
          active: firstEnabled(nextPages, context.query),
        },
      };
    },
  },
  states: {
    root: {
      on: {
        BACKSPACE: ({ context }) => {
          if (context.query === "") return {};
          const nextQuery = context.query.slice(0, -1);
          return {
            context: {
              ...context,
              query: nextQuery,
              active: firstEnabled(context.pages, nextQuery),
            },
          };
        },
        ESCAPE: ({ context }) => {
          if (context.query === "") {
            return {
              context: {
                ...context,
                lastEscapePrevented: false,
              },
            };
          }
          return {
            context: {
              ...context,
              query: "",
              active: firstEnabled(context.pages, ""),
              lastEscapePrevented: true,
            },
          };
        },
      },
    },
    nested: {
      on: {
        BACKSPACE: ({ context }) => {
          if (context.query !== "") {
            const nextQuery = context.query.slice(0, -1);
            return {
              context: {
                ...context,
                query: nextQuery,
                active: firstEnabled(context.pages, nextQuery),
              },
            };
          }
          const nextPages = context.pages.slice(0, -1);
          const restored = context.queries[nextPages.length] ?? "";
          return {
            target: nextPages.length === 0 ? "root" : "nested",
            context: {
              ...context,
              pages: nextPages,
              queries: context.queries.slice(0, nextPages.length),
              query: restored,
              active: firstEnabled(nextPages, restored),
              lastReason: "back",
            },
          };
        },
        ESCAPE: ({ context }) => {
          if (context.query !== "") {
            return {
              context: {
                ...context,
                query: "",
                active: firstEnabled(context.pages, ""),
                lastEscapePrevented: true,
              },
            };
          }
          const nextPages = context.pages.slice(0, -1);
          const restored = context.queries[nextPages.length] ?? "";
          return {
            target: nextPages.length === 0 ? "root" : "nested",
            context: {
              ...context,
              pages: nextPages,
              queries: context.queries.slice(0, nextPages.length),
              query: restored,
              active: firstEnabled(nextPages, restored),
              lastReason: "escape-key",
              lastEscapePrevented: true,
            },
          };
        },
      },
    },
  },
});
