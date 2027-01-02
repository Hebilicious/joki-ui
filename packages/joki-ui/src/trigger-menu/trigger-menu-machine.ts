import { createCallbackLogic, setup, types } from "xstate";
import type {
  TriggerItemsLoader,
  TriggerMenuAsyncStatus,
  TriggerMenuItemData,
  TriggerMenuOpenChangeReason,
  TriggerMenuQueryChangeReason,
} from "./trigger-context.js";
import { mapDismissed, type DismissedMatch, type TextRange, type TriggerMatch } from "./trigger-match.js";

export type {
  TriggerItemsLoader,
  TriggerMenuAsyncStatus,
  TriggerMenuItemData,
  TriggerMenuOpenChangeReason,
  TriggerMenuQueryChangeReason,
};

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

export type OpenChangeDecision = "allow" | "defer" | "cancel";

export interface TriggerMenuMachineInput {
  readonly hasEmpty: () => boolean;
  readonly getLoader: (ruleIndex: number) => TriggerItemsLoader<TriggerMenuItemData> | null;
  readonly onCommit: (
    item: TriggerMenuItemData,
    match: TriggerMatch,
    ruleIndex: number,
    event?: Event,
  ) => void;
  readonly canOpenChange?: (
    open: boolean,
    reason: TriggerMenuOpenChangeReason,
    trigger: string | null,
  ) => OpenChangeDecision;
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
  readonly pendingRemember: DismissedMatch | null;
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
  readonly sync?: boolean;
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
  | {
      readonly type: "CLOSE";
      readonly reason: TriggerMenuOpenChangeReason;
      readonly remember?: boolean;
      readonly invalidate?: boolean;
    }
  | { readonly type: "SYNC_CLOSE" };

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
    pendingRemember: null,
    lastReason: reason,
  };
}

function appendDismissed(
  dismissed: readonly DismissedMatch[],
  entry: DismissedMatch | null,
): readonly DismissedMatch[] {
  if (entry === null) return dismissed;
  return [
    ...dismissed.filter((existing) => !(existing.start === entry.start && existing.trigger === entry.trigger)),
    entry,
  ];
}

function decideOpenChange(
  context: TriggerMenuMachineContext,
  open: boolean,
  reason: TriggerMenuOpenChangeReason,
  trigger: string | null,
): OpenChangeDecision {
  return context.input.canOpenChange?.(open, reason, trigger) ?? "allow";
}

function canCommit(context: TriggerMenuMachineContext): boolean {
  const item = context.items[context.activeIndex];
  return item !== undefined && !item.disabled && context.match !== null;
}

function invalidatedOpenContext(
  context: TriggerMenuMachineContext,
  reason: TriggerMenuOpenChangeReason,
  pendingRemember: DismissedMatch | null = null,
): TriggerMenuMachineContext {
  return {
    ...context,
    match: null,
    ruleIndex: -1,
    activeIndex: -1,
    navigated: false,
    items: [],
    isAsync: false,
    pendingRemember,
    lastReason: reason,
  };
}

function closeActive(
  context: TriggerMenuMachineContext,
  event: Extract<TriggerMenuMachineEvent, { type: "CLOSE" }>,
  wasOpen: boolean,
) {
  if (wasOpen) {
    const decision = decideOpenChange(context, false, event.reason, null);
    if (decision === "cancel") {
      if (event.invalidate) {
        return {
          target: "#jokiTriggerMenu.active.open",
          context: invalidatedOpenContext(context, event.reason),
        };
      }
      return {};
    }
    if (decision === "defer") {
      const remembered =
        event.remember && context.match !== null
          ? { trigger: context.match.trigger, start: context.match.start, end: context.match.end }
          : null;
      if (event.invalidate) {
        return {
          target: "#jokiTriggerMenu.active.open",
          context: invalidatedOpenContext(context, event.reason, remembered),
        };
      }
      return {
        context: {
          ...context,
          pendingRemember: remembered,
          lastReason: event.reason,
        },
      };
    }
  }
  const dismissed = appendDismissed(
    context.dismissed,
    event.remember && context.match !== null
      ? { trigger: context.match.trigger, start: context.match.start, end: context.match.end }
      : null,
  );
  return {
    target: "#jokiTriggerMenu.closed",
    context: closedContext(context, event.reason, dismissed),
  };
}

function syncCloseActive(context: TriggerMenuMachineContext) {
  const dismissed = appendDismissed(context.dismissed, context.pendingRemember);
  return {
    target: "#jokiTriggerMenu.closed",
    context: closedContext(context, context.pendingRemember !== null ? (context.lastReason ?? "escape-key") : "imperative", dismissed),
  };
}

function handleMatch(
  context: TriggerMenuMachineContext,
  event: MatchEvent,
  mode: "closed" | "active" | "error",
  wasOpen: boolean,
) {
  if (!event.forceReopen && isDismissedMatch(context.dismissed, event.match)) {
    if (mode === "closed") return {};
    if (wasOpen && !event.sync && decideOpenChange(context, false, event.reason, null) !== "allow") {
      return {
        target: "#jokiTriggerMenu.active.open",
        context: {
          ...context,
          match: event.match,
          items: [],
          activeIndex: -1,
          navigated: false,
          isAsync: false,
          pendingRemember: null,
          lastReason: event.reason,
        },
      };
    }
    return { target: "#jokiTriggerMenu.closed", context: closedContext(context, event.reason) };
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
      return { context: { ...context, match: event.match, dismissed, pendingRemember: null } };
    }
    if (!wasOpen && !event.sync && decideOpenChange(context, true, event.reason, event.match.trigger) !== "allow") {
      return {};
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
        pendingRemember: null,
        lastReason: event.reason,
      },
    };
  }

  const sameQuery = mode === "active" && sameOrigin && context.match?.query === event.match.query && !context.isAsync;
  const current = sameQuery && context.navigated ? event.items[context.activeIndex] : undefined;
  const keepNavigated = current !== undefined && !current.disabled;
  const activeIndex = keepNavigated ? context.activeIndex : firstEnabledIndex(event.items);
  const willOpen = event.items.length > 0 || context.input.hasEmpty();
  let target = willOpen
    ? "#jokiTriggerMenu.active.open"
    : mode === "closed"
      ? "#jokiTriggerMenu.active.settling"
      : "#jokiTriggerMenu.active.emptyHidden";

  if (willOpen && !wasOpen) {
    if (!event.sync && decideOpenChange(context, true, event.reason, event.match.trigger) !== "allow") {
      return {};
    }
  } else if (!willOpen && wasOpen) {
    if (!event.sync && decideOpenChange(context, false, event.reason, null) !== "allow") {
      target = "#jokiTriggerMenu.active.open";
    }
  }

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
      pendingRemember: null,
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
      SYNC_CLOSE: types<Payload<"SYNC_CLOSE">>(),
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
    pendingRemember: null,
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
        pendingRemember:
          context.pendingRemember === null
            ? null
            : mapDismissed(context.pendingRemember, event.range, event.inserted),
      },
    }),
  },
  states: {
    closed: {
      on: {
        MATCH: ({ context, event }) => handleMatch(context, event, "closed", false),
      },
    },
    active: {
      initial: "open",
      on: {
        SYNC_CLOSE: ({ context }) => syncCloseActive(context),
      },
      states: {
        settling: {
          on: {
            MATCH: ({ context, event }) => handleMatch(context, event, "active", false),
            CLOSE: ({ context, event }) => closeActive(context, event, false),
            ITEMS_CHANGED: ({ context, event }) => {
              if (event.items.length > 0) {
                const reason = context.lastReason ?? "input-change";
                if (decideOpenChange(context, true, reason, context.match?.trigger ?? null) !== "allow") {
                  return { target: "#jokiTriggerMenu.closed", context: closedContext(context, reason) };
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
              }
              return { context: { ...context, items: event.items } };
            },
            SETTLED: ({ context }) => {
              if (context.items.length > 0 || context.input.hasEmpty()) {
                const reason = context.lastReason ?? "input-change";
                if (decideOpenChange(context, true, reason, context.match?.trigger ?? null) !== "allow") {
                  return { target: "#jokiTriggerMenu.closed", context: closedContext(context, reason) };
                }
                return {
                  target: "#jokiTriggerMenu.active.open",
                  context: {
                    ...context,
                    activeIndex: firstEnabledIndex(context.items),
                    navigated: false,
                  },
                };
              }
              return { target: "#jokiTriggerMenu.active.emptyHidden" };
            },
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
            MATCH: ({ context, event }) => handleMatch(context, event, "active", true),
            CLOSE: ({ context, event }) => closeActive(context, event, true),
            MOVE: ({ context, event }) => ({
              context: { ...context, activeIndex: event.index, navigated: event.navigated ?? context.navigated },
            }),
            COMMIT: (args, enq) => {
              if (!canCommit(args.context)) return {};
              enq(args.actions.commitSelection, args);
              if (decideOpenChange(args.context, false, "item-press", null) !== "allow") {
                return { context: { ...args.context, pendingRemember: null } };
              }
              return { target: "#jokiTriggerMenu.closed", context: closedContext(args.context, "item-press") };
            },
            LOAD_SUCCESS: ({ context, event }) => {
              if (context.match === null || context.match.query !== event.query) return {};
              const willStayOpen = event.items.length > 0 || context.input.hasEmpty();
              if (!willStayOpen) {
                const reason = context.lastReason ?? "input-change";
                if (decideOpenChange(context, false, reason, null) !== "allow") {
                  return {
                    target: "#jokiTriggerMenu.active.open",
                    context: {
                      ...context,
                      items: event.items,
                      activeIndex: -1,
                      navigated: false,
                    },
                  };
                }
              }
              return {
                target: willStayOpen ? "#jokiTriggerMenu.active.open" : "#jokiTriggerMenu.active.emptyHidden",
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
            MATCH: ({ context, event }) => handleMatch(context, event, "active", true),
            CLOSE: ({ context, event }) => closeActive(context, event, true),
            MOVE: ({ context, event }) => ({
              context: { ...context, activeIndex: event.index, navigated: event.navigated ?? context.navigated },
            }),
            ITEMS_CHANGED: ({ context, event }) => {
              const current = context.navigated ? event.items[context.activeIndex] : undefined;
              const keepNavigated = current !== undefined && !current.disabled;
              const shouldHide = event.items.length === 0 && !context.input.hasEmpty();
              const hideAllowed =
                !shouldHide || decideOpenChange(context, false, "input-change", null) === "allow";
              const target = shouldHide && hideAllowed ? "#jokiTriggerMenu.active.emptyHidden" : undefined;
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
              if (decideOpenChange(args.context, false, "item-press", null) !== "allow") {
                return { context: { ...args.context, pendingRemember: null } };
              }
              return { target: "#jokiTriggerMenu.closed", context: closedContext(args.context, "item-press") };
            },
          },
        },
        error: {
          initial: "settling",
          states: {
            settling: {
              on: {
                MATCH: ({ context, event }) => handleMatch(context, event, "error", true),
                CLOSE: ({ context, event }) => closeActive(context, event, true),
                SETTLED: ({ context }) => {
                  if (context.input.hasEmpty()) {
                    return { target: "#jokiTriggerMenu.active.error.shown" };
                  }
                  const reason = context.lastReason ?? "input-change";
                  if (decideOpenChange(context, false, reason, null) !== "allow") {
                    return { target: "#jokiTriggerMenu.active.error.shown" };
                  }
                  return { target: "#jokiTriggerMenu.active.error.hidden" };
                },
              },
            },
            shown: {
              on: {
                MATCH: ({ context, event }) => handleMatch(context, event, "error", true),
                CLOSE: ({ context, event }) => closeActive(context, event, true),
              },
            },
            hidden: {
              on: {
                MATCH: ({ context, event }) => handleMatch(context, event, "error", context.input.hasEmpty()),
                CLOSE: ({ context, event }) => closeActive(context, event, context.input.hasEmpty()),
              },
            },
          },
        },
        emptyHidden: {
          on: {
            MATCH: ({ context, event }) => handleMatch(context, event, "active", false),
            CLOSE: ({ context, event }) => closeActive(context, event, false),
            ITEMS_CHANGED: ({ context, event }) => {
              if (event.items.length === 0 && !context.input.hasEmpty()) {
                return { context: { ...context, items: event.items, activeIndex: -1 } };
              }
              if (decideOpenChange(context, true, "input-change", context.match?.trigger ?? null) !== "allow") {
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
