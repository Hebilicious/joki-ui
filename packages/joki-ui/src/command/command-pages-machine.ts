import { setup, types } from "xstate";

export type CommandPagesChangeReason = "item-press" | "back" | "escape-key" | "imperative";

export interface CommandPagesChangeDetails {
  readonly reason: CommandPagesChangeReason;
  readonly event?: Event | undefined;
  readonly cancel: () => void;
  readonly canceled: boolean;
}

export interface PendingPageSync {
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
  readonly pending: PendingPageSync | null;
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

export function effectivePageState(context: CommandPagesMachineContext): {
  readonly pages: readonly string[];
  readonly queries: readonly string[];
} {
  return context.pending === null
    ? { pages: context.pages, queries: context.queries }
    : { pages: context.pending.nextPages, queries: context.pending.nextQueries };
}

function settledTarget(pages: readonly string[]): ".root" | ".nested" {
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
    PUSH: ({ context, event }) => {
      const { pages, queries } = effectivePageState(context);
      return {
        target: ".nested",
        context: {
          pages: [...pages, event.page],
          queries: [...queries.slice(0, pages.length), event.query],
          pending: null,
        },
      };
    },
    SET_PAGES: ({ context, event }) => {
      if (samePages(context.pages, event.pages)) return {};
      const nextPages = [...event.pages];
      const prefix = commonPrefixLength(context.pages, nextPages);
      return {
        target: settledTarget(nextPages),
        context: {
          pages: nextPages,
          queries: context.queries.slice(0, prefix),
          pending: null,
        },
      };
    },
    STAGE_CONTROLLED: ({ context, event }) => ({
      target: ".awaiting",
      context: {
        ...context,
        pending:
          context.pending === null
            ? event.pending
            : { ...event.pending, previousQuery: context.pending.previousQuery },
      },
    }),
    SYNC_PAGES: ({ context, event }) => {
      if (context.pending !== null && samePages(context.pending.nextPages, event.pages)) {
        const nextPages = [...event.pages];
        return {
          target: settledTarget(nextPages),
          context: {
            pages: nextPages,
            queries: context.pending.nextQueries,
            pending: null,
          },
        };
      }
      if (samePages(context.pages, event.pages)) {
        return context.pending !== null
          ? { target: settledTarget(context.pages), context: { ...context, pending: null } }
          : {};
      }
      const nextPages = [...event.pages];
      const prefix = commonPrefixLength(context.pages, nextPages);
      return {
        target: settledTarget(nextPages),
        context: {
          pages: nextPages,
          queries: context.queries.slice(0, prefix),
          pending: null,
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
              pending: null,
            },
          };
        },
      },
    },
    awaiting: {
      on: {
        POP: ({ context }) => {
          const { pages, queries } = effectivePageState(context);
          if (pages.length === 0) return {};
          const nextPages = pages.slice(0, -1);
          return {
            target: nextPages.length === 0 ? "root" : "nested",
            context: {
              pages: nextPages,
              queries: queries.slice(0, nextPages.length),
              pending: null,
            },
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
