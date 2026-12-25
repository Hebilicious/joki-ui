import { setup, types } from "xstate";

export type CommandPagesChangeReason = "item-press" | "back" | "escape-key" | "imperative";

export interface CommandPagesChangeDetails {
  readonly reason: CommandPagesChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface StagedPageTransition {
  readonly nextPages: readonly string[];
  readonly nextQueries: readonly string[];
  readonly previousQuery: string;
  readonly appliedQuery: string;
}

export interface CommandPagesMachineInput {
  readonly initialPages: readonly string[];
}

export interface CommandPagesMachineContext {
  readonly pages: readonly string[];
  readonly queries: readonly string[];
  readonly staged: StagedPageTransition | null;
}

export function samePages(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function commonPrefixLength(a: readonly string[], b: readonly string[]): number {
  const limit = Math.min(a.length, b.length);
  let index = 0;
  while (index < limit && a[index] === b[index]) index += 1;
  return index;
}

export function createPagesChangeDetails(
  reason: CommandPagesChangeReason,
  event?: Event,
): CommandPagesChangeDetails {
  let isCanceled = false;
  return {
    reason,
    event,
    cancel() {
      isCanceled = true;
    },
    get canceled() {
      return isCanceled;
    },
  };
}

function targetFor(pages: readonly string[]): ".root" | ".nested" {
  return pages.length === 0 ? ".root" : ".nested";
}

export const commandPagesMachine = setup({
  schemas: {
    input: types<CommandPagesMachineInput>(),
    context: types<CommandPagesMachineContext>(),
    events: {
      PUSH: types<{ readonly page: string; readonly query: string }>(),
      POP: types<{}>(),
      SET_PAGES: types<{ readonly pages: readonly string[] }>(),
      STAGE_CONTROLLED: types<{ readonly staged: StagedPageTransition }>(),
      CLEAR_CONTROLLED: types<{ readonly expected: StagedPageTransition }>(),
      SYNC_PAGES: types<{ readonly pages: readonly string[] }>(),
    },
  },
}).createMachine({
  id: "jokiCommandPages" as const,
  initial: "root",
  context: ({ input }) => ({
    pages: [...input.initialPages],
    queries: [],
    staged: null,
  }),
  on: {
    PUSH: ({ context, event }) => ({
      target: ".nested",
      context: {
        pages: [...context.pages, event.page],
        queries: [...context.queries.slice(0, context.pages.length), event.query],
        staged: null,
      },
    }),
    SET_PAGES: ({ context, event }) => {
      if (samePages(context.pages, event.pages)) return {};
      const nextPages = [...event.pages];
      const prefix = commonPrefixLength(context.pages, nextPages);
      return {
        target: targetFor(nextPages),
        context: {
          pages: nextPages,
          queries: context.queries.slice(0, prefix),
          staged: null,
        },
      };
    },
    STAGE_CONTROLLED: ({ context, event }) => ({
      context: {
        ...context,
        staged: event.staged,
      },
    }),
    CLEAR_CONTROLLED: ({ context, event }) =>
      context.staged === event.expected
        ? { context: { ...context, staged: null } }
        : {},
    SYNC_PAGES: ({ context, event }) => {
      if (context.staged !== null && samePages(context.staged.nextPages, event.pages)) {
        const nextPages = [...event.pages];
        return {
          target: targetFor(nextPages),
          context: {
            pages: nextPages,
            queries: context.staged.nextQueries,
            staged: null,
          },
        };
      }
      if (samePages(context.pages, event.pages)) {
        return context.staged !== null ? { context: { ...context, staged: null } } : {};
      }
      const nextPages = [...event.pages];
      const prefix = commonPrefixLength(context.pages, nextPages);
      return {
        target: targetFor(nextPages),
        context: {
          pages: nextPages,
          queries: context.queries.slice(0, prefix),
          staged: null,
        },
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
              staged: null,
            },
          };
        },
      },
    },
  },
});
