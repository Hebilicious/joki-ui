import { setup, types } from "xstate";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type CommandPagesChangeReason = "item-press" | "back" | "escape-key" | (string & {});

export interface CommandPagesChangeDetails {
  readonly reason: CommandPagesChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface PendingPageSync {
  readonly nextPages: readonly string[];
  readonly nextQueries: readonly string[];
  readonly nextQuery: string;
}

interface CommandPagesMachineInput {
  readonly initialPages: readonly string[];
}

interface CommandPagesMachineContext {
  readonly pages: readonly string[];
  readonly queries: readonly string[];
  readonly pending: PendingPageSync | null;
}

export function samePages(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function commonPrefixLength(a: readonly string[], b: readonly string[]): number {
  const limit = Math.min(a.length, b.length);
  let index = 0;
  while (index < limit && a[index] === b[index]) index += 1;
  return index;
}

function externalContext(
  context: CommandPagesMachineContext,
  pages: readonly string[],
): CommandPagesMachineContext {
  const nextPages = [...pages];
  const prefix = commonPrefixLength(context.pages, nextPages);
  return {
    pages: nextPages,
    queries: context.queries.slice(0, prefix),
    pending: null,
  };
}

export const commandPagesMachine = setup({
  schemas: {
    input: types<CommandPagesMachineInput>(),
    context: types<CommandPagesMachineContext>(),
    events: {
      PUSH: types<{ readonly page: string; readonly query: string }>(),
      POP: types<{}>(),
      STAGE_CONTROLLED: types<{ readonly pending: PendingPageSync }>(),
      SYNC_EXPIRED: types<{ readonly expected: PendingPageSync }>(),
      SYNC_PAGES: types<{ readonly pages: readonly string[] }>(),
    },
  },
}).createMachine({
  id: "jokiCommandPages" as const,
  initial: "root",
  context: ({ input }) => ({
    pages: [...input.initialPages],
    queries: [],
    pending: null,
  }),
  on: {
    PUSH: ({ context, event }) => ({
      target: ".nested",
      context: {
        pages: [...context.pages, event.page],
        queries: [...context.queries.slice(0, context.pages.length), event.query],
        pending: null,
      },
    }),
    STAGE_CONTROLLED: ({ context, event }) => ({
      target: ".awaiting",
      context: {
        ...context,
        pending: event.pending,
      },
    }),
    SYNC_PAGES: ({ context, event }) => {
      if (samePages(context.pages, event.pages)) return {};
      const next = externalContext(context, event.pages);
      return {
        target: next.pages.length === 0 ? ".root" : ".nested",
        context: next,
      };
    },
  },
  states: {
    root: {
      always: ({ context }) => (context.pages.length > 0 ? { target: "nested" } : undefined),
    },
    nested: {
      on: {
        POP: ({ context }) => {
          const nextPages = context.pages.slice(0, -1);
          return {
            target: nextPages.length === 0 ? "root" : "nested",
            context: {
              pages: nextPages,
              queries: context.queries.slice(0, nextPages.length),
              pending: null,
            },
          };
        },
      },
    },
    awaiting: {
      on: {
        SYNC_PAGES: ({ context, event }) => {
          if (context.pending !== null && samePages(context.pending.nextPages, event.pages)) {
            const nextPages = [...event.pages];
            return {
              target: nextPages.length === 0 ? "root" : "nested",
              context: {
                pages: nextPages,
                queries: context.pending.nextQueries,
                pending: null,
              },
            };
          }
          if (samePages(context.pages, event.pages)) {
            return {
              target: context.pages.length === 0 ? "root" : "nested",
              context: { ...context, pending: null },
            };
          }
          const next = externalContext(context, event.pages);
          return {
            target: next.pages.length === 0 ? "root" : "nested",
            context: next,
          };
        },
        SYNC_EXPIRED: ({ context, event }) =>
          context.pending === event.expected
            ? {
                target: context.pages.length === 0 ? "root" : "nested",
                context: { ...context, pending: null },
              }
            : {},
      },
    },
  },
});
