import { createCallbackLogic, setup, types } from "xstate";
import { mapDismissed, type DismissedMatch, type TextRange, type TriggerMatch } from "./trigger-match.js";

export type TriggerMenuAsyncStatus = "idle" | "loading" | "error";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type TriggerMenuOpenChangeReason =
  | "input-change"
  | "caret-move"
  | "item-press"
  | "escape-key"
  | "outside-press"
  | "focus-out"
  | "imperative"
  | "shortcut"
  | (string & {});

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type TriggerMenuQueryChangeReason = "input-change" | "shortcut" | "imperative" | (string & {});

export interface TriggerMenuItemData {
  readonly value: string;
  readonly label: string;
  readonly keywords?: readonly string[];
  readonly disabled?: boolean;
  readonly after?: "compose" | "submit" | undefined;
}

export type TriggerItemsLoader<Item extends TriggerMenuItemData = TriggerMenuItemData> = (
  query: string,
  context: { readonly signal: AbortSignal },
) => Promise<readonly Item[]> | readonly Item[];

interface LoadOptionsActorInput {
  readonly loader: TriggerItemsLoader<TriggerMenuItemData>;
  readonly query: string;
}

const loadOptionsActor = createCallbackLogic<{ type: never }, LoadOptionsActorInput>(({ input, sendBack }) => {
  const controller = new AbortController();
  void (async () => {
    try {
      const items = await input.loader(input.query, { signal: controller.signal });
      if (!controller.signal.aborted) {
        sendBack({ type: "LOAD_SUCCESS", query: input.query, items });
      }
    } catch {
      if (!controller.signal.aborted) {
        sendBack({ type: "LOAD_ERROR", query: input.query });
      }
    }
  })();
  return () => controller.abort();
});

export interface TriggerMenuMachineInput {
  readonly hasEmpty: () => boolean;
  readonly getLoader: (ruleIndex: number) => TriggerItemsLoader<TriggerMenuItemData> | null;
  readonly onCommit: (
    item: TriggerMenuItemData,
    match: TriggerMatch,
    ruleIndex: number,
    event?: Event,
  ) => void;
}

export interface TriggerMenuMachineContext {
  readonly input: TriggerMenuMachineInput;
  readonly match: TriggerMatch | null;
  readonly ruleIndex: number;
  readonly activeIndex: number;
  readonly navigated: boolean;
  readonly items: readonly TriggerMenuItemData[];
  readonly isAsync: boolean;
  readonly dismissed: readonly DismissedMatch[];
  readonly lastReason: TriggerMenuOpenChangeReason | null;
}

type MatchEvent = {
  readonly type: "MATCH";
  readonly match: TriggerMatch;
  readonly ruleIndex: number;
  readonly items: readonly TriggerMenuItemData[];
  readonly isAsync: boolean;
  readonly reason: TriggerMenuOpenChangeReason;
  readonly forceReopen?: boolean;
};

type TriggerMenuMachineEvent =
  | { readonly type: "EDIT_TRACKED"; readonly range: TextRange; readonly inserted: number }
  | MatchEvent
  | { readonly type: "SETTLED" }
  | { readonly type: "MOVE"; readonly index: number; readonly navigated?: boolean }
  | { readonly type: "ITEMS_CHANGED"; readonly items: readonly TriggerMenuItemData[] }
  | { readonly type: "LOAD_SUCCESS"; readonly query: string; readonly items: readonly TriggerMenuItemData[] }
  | { readonly type: "LOAD_ERROR"; readonly query: string }
  | { readonly type: "COMMIT"; readonly event?: Event | undefined }
  | { readonly type: "CLOSE"; readonly reason: TriggerMenuOpenChangeReason; readonly remember?: boolean };

type Payload<Type extends TriggerMenuMachineEvent["type"]> = Omit<
  Extract<TriggerMenuMachineEvent, { type: Type }>,
  "type"
>;

function firstEnabledIndex(items: readonly TriggerMenuItemData[]): number {
  return items.findIndex((item) => !item.disabled);
}

function isDismissedMatch(dismissed: readonly DismissedMatch[], match: TriggerMatch): boolean {
  return dismissed.some((entry) => entry.start === match.start && entry.trigger === match.trigger);
}

function closedContext(
  context: TriggerMenuMachineContext,
  reason: TriggerMenuOpenChangeReason,
  dismissed: readonly DismissedMatch[] = context.dismissed,
): TriggerMenuMachineContext {
  return {
    ...context,
    match: null,
    ruleIndex: -1,
    activeIndex: -1,
    navigated: false,
    items: [],
    isAsync: false,
    dismissed,
    lastReason: reason,
  };
}

function canCommit(context: TriggerMenuMachineContext): boolean {
  const item = context.items[context.activeIndex];
  return item !== undefined && !item.disabled && context.match !== null;
}

function handleMatch(
  context: TriggerMenuMachineContext,
  event: MatchEvent,
  mode: "closed" | "active" | "error",
) {
  if (!event.forceReopen && isDismissedMatch(context.dismissed, event.match)) {
    return mode === "closed"
      ? {}
      : { target: "#jokiTriggerMenu.closed", context: closedContext(context, event.reason) };
  }

  const dismissed = event.forceReopen
    ? context.dismissed.filter((entry) => !(entry.start === event.match.start && entry.trigger === event.match.trigger))
    : context.dismissed;
  const sameOrigin =
    mode !== "closed" &&
    context.match !== null &&
    context.match.start === event.match.start &&
    context.match.trigger === event.match.trigger &&
    context.ruleIndex === event.ruleIndex;

  if (event.isAsync) {
    if (
      mode === "active" &&
      sameOrigin &&
      context.match?.query === event.match.query &&
      context.isAsync &&
      !event.forceReopen
    ) {
      return { context: { ...context, match: event.match, dismissed } };
    }
    return {
      target: "#jokiTriggerMenu.active.loading",
      reenter: true,
      context: {
        ...context,
        match: event.match,
        ruleIndex: event.ruleIndex,
        activeIndex: mode === "active" && sameOrigin ? context.activeIndex : -1,
        navigated: false,
        items: mode === "active" && sameOrigin ? context.items : [],
        isAsync: true,
        dismissed,
        lastReason: event.reason,
      },
    };
  }

  const sameQuery = mode === "active" && sameOrigin && context.match?.query === event.match.query && !context.isAsync;
  const current = sameQuery && context.navigated ? event.items[context.activeIndex] : undefined;
  const keepNavigated = current !== undefined && !current.disabled;
  const activeIndex = keepNavigated ? context.activeIndex : firstEnabledIndex(event.items);
  const target =
    event.items.length > 0
      ? "#jokiTriggerMenu.active.open"
      : context.input.hasEmpty()
        ? "#jokiTriggerMenu.active.open"
        : mode === "closed"
          ? "#jokiTriggerMenu.active.settling"
          : "#jokiTriggerMenu.active.emptyHidden";

  return {
    target,
    context: {
      ...context,
      match: event.match,
      ruleIndex: event.ruleIndex,
      activeIndex,
      navigated: keepNavigated,
      items: event.items,
      isAsync: false,
      dismissed,
      lastReason: event.reason,
    },
  };
}

export const triggerMenuMachine = setup({
  schemas: {
    context: types<TriggerMenuMachineContext>(),
    input: types<TriggerMenuMachineInput>(),
    events: {
      EDIT_TRACKED: types<Payload<"EDIT_TRACKED">>(),
      MATCH: types<Payload<"MATCH">>(),
      SETTLED: types<Payload<"SETTLED">>(),
      MOVE: types<Payload<"MOVE">>(),
      ITEMS_CHANGED: types<Payload<"ITEMS_CHANGED">>(),
      LOAD_SUCCESS: types<Payload<"LOAD_SUCCESS">>(),
      LOAD_ERROR: types<Payload<"LOAD_ERROR">>(),
      COMMIT: types<Payload<"COMMIT">>(),
      CLOSE: types<Payload<"CLOSE">>(),
    },
  },
  actors: {
    loadOptions: loadOptionsActor,
  },
  actions: {
    commitSelection: ({
      context,
      event,
    }: {
      context: TriggerMenuMachineContext;
      event: Extract<TriggerMenuMachineEvent, { type: "COMMIT" }>;
    }) => {
      if (context.match === null) return;
      const item = context.items[context.activeIndex];
      if (item === undefined || item.disabled) return;
      context.input.onCommit(item, context.match, context.ruleIndex, event.event);
    },
  },
}).createMachine({
  id: "jokiTriggerMenu" as const,
  initial: "closed",
  context: ({ input }) => ({
    input,
    match: null,
    ruleIndex: -1,
    activeIndex: -1,
    navigated: false,
    items: [],
    isAsync: false,
    dismissed: [],
    lastReason: null,
  }),
  on: {
    EDIT_TRACKED: ({ context, event }) => ({
      context: {
        ...context,
        dismissed:
          context.dismissed.length === 0
            ? context.dismissed
            : context.dismissed.flatMap((entry) => mapDismissed(entry, event.range, event.inserted) ?? []),
      },
    }),
  },
  states: {
    closed: {
      on: {
        MATCH: ({ context, event }) => handleMatch(context, event, "closed"),
      },
    },
    active: {
      initial: "open",
      on: {
        MATCH: ({ context, event }) => handleMatch(context, event, "active"),
        CLOSE: ({ context, event }) => {
          const dismissed =
            event.remember && context.match !== null
              ? [
                  ...context.dismissed.filter(
                    (entry) => !(entry.start === context.match!.start && entry.trigger === context.match!.trigger),
                  ),
                  { trigger: context.match.trigger, start: context.match.start, end: context.match.end },
                ]
              : context.dismissed;
          return {
            target: "#jokiTriggerMenu.closed",
            context: closedContext(context, event.reason, dismissed),
          };
        },
      },
      states: {
        settling: {
          on: {
            ITEMS_CHANGED: ({ context, event }) => {
              if (event.items.length > 0) {
                return {
                  target: "#jokiTriggerMenu.active.open",
                  context: {
                    ...context,
                    items: event.items,
                    activeIndex: firstEnabledIndex(event.items),
                    navigated: false,
                  },
                };
              }
              return { context: { ...context, items: event.items } };
            },
            SETTLED: ({ context }) =>
              context.items.length > 0 || context.input.hasEmpty()
                ? {
                    target: "#jokiTriggerMenu.active.open",
                    context: {
                      ...context,
                      activeIndex: firstEnabledIndex(context.items),
                      navigated: false,
                    },
                  }
                : { target: "#jokiTriggerMenu.active.emptyHidden" },
          },
        },
        loading: {
          invoke: {
            src: "loadOptions",
            input: ({ context }) => ({
              loader: context.input.getLoader(context.ruleIndex) ?? (() => []),
              query: context.match?.query ?? "",
            }),
          },
          on: {
            MOVE: ({ context, event }) => ({
              context: { ...context, activeIndex: event.index, navigated: event.navigated ?? context.navigated },
            }),
            COMMIT: (args, enq) => {
              if (!canCommit(args.context)) return {};
              enq(args.actions.commitSelection, args);
              return { target: "#jokiTriggerMenu.closed", context: closedContext(args.context, "item-press") };
            },
            LOAD_SUCCESS: ({ context, event }) => {
              if (context.match === null || context.match.query !== event.query) return {};
              return {
                target:
                  event.items.length > 0 || context.input.hasEmpty()
                    ? "#jokiTriggerMenu.active.open"
                    : "#jokiTriggerMenu.active.emptyHidden",
                context: {
                  ...context,
                  items: event.items,
                  activeIndex: firstEnabledIndex(event.items),
                  navigated: false,
                },
              };
            },
            LOAD_ERROR: ({ context, event }) => {
              if (context.match === null || context.match.query !== event.query) return {};
              return {
                target: context.input.hasEmpty()
                  ? "#jokiTriggerMenu.active.error.shown"
                  : "#jokiTriggerMenu.active.error.settling",
                context: { ...context, items: [], activeIndex: -1, navigated: false },
              };
            },
          },
        },
        open: {
          on: {
            MOVE: ({ context, event }) => ({
              context: { ...context, activeIndex: event.index, navigated: event.navigated ?? context.navigated },
            }),
            ITEMS_CHANGED: ({ context, event }) => {
              const current = context.navigated ? event.items[context.activeIndex] : undefined;
              const keepNavigated = current !== undefined && !current.disabled;
              const target =
                event.items.length > 0 || context.input.hasEmpty() ? undefined : "#jokiTriggerMenu.active.emptyHidden";
              return {
                ...(target === undefined ? {} : { target }),
                context: {
                  ...context,
                  items: event.items,
                  activeIndex: keepNavigated ? context.activeIndex : firstEnabledIndex(event.items),
                  navigated: keepNavigated,
                },
              };
            },
            COMMIT: (args, enq) => {
              if (!canCommit(args.context)) return {};
              enq(args.actions.commitSelection, args);
              return { target: "#jokiTriggerMenu.closed", context: closedContext(args.context, "item-press") };
            },
          },
        },
        error: {
          initial: "settling",
          on: {
            MATCH: ({ context, event }) => handleMatch(context, event, "error"),
          },
          states: {
            settling: {
              on: {
                SETTLED: ({ context }) => ({
                  target: context.input.hasEmpty()
                    ? "#jokiTriggerMenu.active.error.shown"
                    : "#jokiTriggerMenu.active.error.hidden",
                }),
              },
            },
            shown: {},
            hidden: {},
          },
        },
        emptyHidden: {
          on: {
            ITEMS_CHANGED: ({ context, event }) => {
              if (event.items.length === 0 && !context.input.hasEmpty()) {
                return { context: { ...context, items: event.items, activeIndex: -1 } };
              }
              return {
                target: "#jokiTriggerMenu.active.open",
                context: {
                  ...context,
                  items: event.items,
                  activeIndex: firstEnabledIndex(event.items),
                  navigated: false,
                },
              };
            },
          },
        },
      },
    },
  },
});
