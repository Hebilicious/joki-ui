import { createCallbackLogic, setup, types } from "xstate";
import { mapDismissed, type DismissedMatch, type TextRange, type TriggerMatch } from "./trigger-match.js";

export type TriggerMenuAsyncStatus = "idle" | "loading" | "error";

export type TriggerMenuOpenChangeReason =
  | "input-change"
  | "caret-move"
  | "item-press"
  | "escape-key"
  | "outside-press"
  | "focus-out"
  | "imperative"
  | "shortcut";

export type TriggerMenuQueryChangeReason = "input-change" | "shortcut" | "imperative";

export interface TriggerMenuItemLike {
  readonly value: string;
  readonly label: string;
  readonly keywords?: readonly string[];
  readonly disabled?: boolean;
}

export type TriggerItemsLoader<Item extends TriggerMenuItemLike = TriggerMenuItemLike> = (
  query: string,
  context: { readonly signal: AbortSignal },
) => Promise<readonly Item[]> | readonly Item[];

export interface LoadOptionsActorInput {
  readonly loader: TriggerItemsLoader<TriggerMenuItemLike>;
  readonly query: string;
  readonly debounce: number;
}

const loadOptionsActor = createCallbackLogic<{ type: never }, LoadOptionsActorInput>(({ input, sendBack }) => {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const run = async (): Promise<void> => {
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
  };

  if (input.debounce > 0) {
    timer = setTimeout(() => {
      timer = undefined;
      void run();
    }, input.debounce);
  } else {
    void run();
  }

  return () => {
    if (timer !== undefined) clearTimeout(timer);
    controller.abort();
  };
});

export interface TriggerMenuMachineInput {
  readonly hasEmpty: () => boolean;
  readonly autoHighlight: () => boolean;
  readonly getLoader: (
    ruleIndex: number,
  ) => { readonly loader: TriggerItemsLoader<TriggerMenuItemLike>; readonly debounce: number } | null;
  readonly onCommit: (
    item: TriggerMenuItemLike,
    match: TriggerMatch,
    ruleIndex: number,
    options: { readonly tab: boolean; readonly event?: Event | undefined },
  ) => void;
}

export interface TriggerMenuMachineContext {
  readonly input: TriggerMenuMachineInput;
  readonly match: TriggerMatch | null;
  readonly ruleIndex: number;
  readonly activeIndex: number;
  readonly navigated: boolean;
  readonly items: readonly TriggerMenuItemLike[];
  readonly isAsync: boolean;
  readonly dismissed: readonly DismissedMatch[];
  readonly lastReason: TriggerMenuOpenChangeReason | null;
}

type TriggerMenuMachineEvent =
  | { readonly type: "EDIT_TRACKED"; readonly range: TextRange; readonly inserted: number }
  | {
      readonly type: "MATCH";
      readonly match: TriggerMatch;
      readonly ruleIndex: number;
      readonly items: readonly TriggerMenuItemLike[];
      readonly isAsync: boolean;
      readonly reason: TriggerMenuOpenChangeReason;
      readonly forceReopen?: boolean;
    }
  | { readonly type: "SETTLED" }
  | { readonly type: "MOVE"; readonly index: number; readonly navigated?: boolean }
  | { readonly type: "ITEMS_CHANGED"; readonly items: readonly TriggerMenuItemLike[] }
  | { readonly type: "LOAD_SUCCESS"; readonly query: string; readonly items: readonly TriggerMenuItemLike[] }
  | { readonly type: "LOAD_ERROR"; readonly query: string }
  | { readonly type: "COMMIT"; readonly tab: boolean; readonly event?: Event | undefined }
  | { readonly type: "DISMISS"; readonly reason: TriggerMenuOpenChangeReason; readonly remember?: boolean }
  | { readonly type: "CLOSE"; readonly reason: TriggerMenuOpenChangeReason };

type Payload<Type extends TriggerMenuMachineEvent["type"]> = Omit<
  Extract<TriggerMenuMachineEvent, { type: Type }>,
  "type"
>;

export function pickInitialActive(items: readonly TriggerMenuItemLike[], autoHighlight: boolean): number {
  if (!autoHighlight || items.length === 0) return -1;
  return items.findIndex((item) => !item.disabled);
}

function isDismissedMatch(dismissed: readonly DismissedMatch[], match: TriggerMatch): boolean {
  return dismissed.some((entry) => entry.start === match.start && entry.trigger === match.trigger);
}

function shiftDismissed(
  dismissed: readonly DismissedMatch[],
  range: TextRange,
  inserted: number,
): readonly DismissedMatch[] {
  if (dismissed.length === 0) return dismissed;
  return dismissed.flatMap((entry) => mapDismissed(entry, range, inserted) ?? []);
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

function nextActiveForSync(
  context: TriggerMenuMachineContext,
  items: readonly TriggerMenuItemLike[],
  keepNavigated: boolean,
): { readonly activeIndex: number; readonly navigated: boolean } {
  if (keepNavigated && context.navigated && context.activeIndex >= 0 && context.activeIndex < items.length) {
    const current = items[context.activeIndex];
    if (current !== undefined && !current.disabled) {
      return { activeIndex: context.activeIndex, navigated: true };
    }
  }
  return {
    activeIndex: pickInitialActive(items, context.input.autoHighlight()),
    navigated: false,
  };
}

function targetForEmpty(hasEmpty: boolean, needsSettle: boolean): string {
  if (hasEmpty) return "#jokiTriggerMenu.active.open";
  return needsSettle ? "#jokiTriggerMenu.active.settling" : "#jokiTriggerMenu.active.emptyHidden";
}

function canCommit(context: TriggerMenuMachineContext): boolean {
  const item = context.items[context.activeIndex];
  return item !== undefined && !item.disabled && context.match !== null;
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
      DISMISS: types<Payload<"DISMISS">>(),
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
      context.input.onCommit(item, context.match, context.ruleIndex, { tab: event.tab, event: event.event });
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
        dismissed: shiftDismissed(context.dismissed, event.range, event.inserted),
      },
    }),
  },
  states: {
    closed: {
      on: {
        MATCH: ({ context, event }) => {
          if (!event.forceReopen && isDismissedMatch(context.dismissed, event.match)) {
            return {};
          }
          const dismissed = event.forceReopen
            ? context.dismissed.filter(
                (entry) => !(entry.start === event.match.start && entry.trigger === event.match.trigger),
              )
            : context.dismissed;

          if (event.isAsync) {
            return {
              target: "#jokiTriggerMenu.active.loading",
              reenter: true,
              context: {
                ...context,
                match: event.match,
                ruleIndex: event.ruleIndex,
                activeIndex: -1,
                navigated: false,
                items: [],
                isAsync: true,
                dismissed,
                lastReason: event.reason,
              },
            };
          }

          const activeIndex = pickInitialActive(event.items, context.input.autoHighlight());
          const target =
            event.items.length > 0 ? "#jokiTriggerMenu.active.open" : targetForEmpty(context.input.hasEmpty(), true);

          return {
            target,
            context: {
              ...context,
              match: event.match,
              ruleIndex: event.ruleIndex,
              activeIndex,
              navigated: false,
              items: event.items,
              isAsync: false,
              dismissed,
              lastReason: event.reason,
            },
          };
        },
      },
    },
    active: {
      initial: "open",
      on: {
        MATCH: ({ context, event }) => {
          if (!event.forceReopen && isDismissedMatch(context.dismissed, event.match)) {
            return {
              target: "#jokiTriggerMenu.closed",
              context: closedContext(context, event.reason),
            };
          }
          const dismissed = event.forceReopen
            ? context.dismissed.filter(
                (entry) => !(entry.start === event.match.start && entry.trigger === event.match.trigger),
              )
            : context.dismissed;
          const sameOrigin =
            context.match !== null &&
            context.match.start === event.match.start &&
            context.match.trigger === event.match.trigger &&
            context.ruleIndex === event.ruleIndex;

          if (event.isAsync) {
            const sameQuery =
              sameOrigin && context.match?.query === event.match.query && context.isAsync && !event.forceReopen;
            if (sameQuery) {
              return {
                context: {
                  ...context,
                  match: event.match,
                  dismissed,
                },
              };
            }
            return {
              target: "#jokiTriggerMenu.active.loading",
              reenter: true,
              context: {
                ...context,
                match: event.match,
                ruleIndex: event.ruleIndex,
                activeIndex: sameOrigin ? context.activeIndex : -1,
                navigated: false,
                items: sameOrigin ? context.items : [],
                isAsync: true,
                dismissed,
                lastReason: event.reason,
              },
            };
          }

          const sameQuery = sameOrigin && context.match?.query === event.match.query && !context.isAsync;
          const { activeIndex, navigated } = nextActiveForSync(context, event.items, sameQuery);
          const target =
            event.items.length > 0 ? "#jokiTriggerMenu.active.open" : targetForEmpty(context.input.hasEmpty(), false);

          return {
            target,
            context: {
              ...context,
              match: event.match,
              ruleIndex: event.ruleIndex,
              activeIndex,
              navigated,
              items: event.items,
              isAsync: false,
              dismissed,
              lastReason: event.reason,
            },
          };
        },
        DISMISS: ({ context, event }) => {
          const dismissed =
            event.remember && context.match !== null
              ? [
                  ...context.dismissed.filter(
                    (entry) => !(entry.start === context.match!.start && entry.trigger === context.match!.trigger),
                  ),
                  {
                    trigger: context.match.trigger,
                    start: context.match.start,
                    end: context.match.end,
                  },
                ]
              : context.dismissed;
          return {
            target: "#jokiTriggerMenu.closed",
            context: closedContext(context, event.reason, dismissed),
          };
        },
        CLOSE: ({ context, event }) => ({
          target: "#jokiTriggerMenu.closed",
          context: closedContext(context, event.reason),
        }),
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
                    activeIndex: pickInitialActive(event.items, context.input.autoHighlight()),
                    navigated: false,
                  },
                };
              }
              return { context: { ...context, items: event.items } };
            },
            SETTLED: ({ context }) => {
              if (context.items.length > 0 || context.input.hasEmpty()) {
                return {
                  target: "#jokiTriggerMenu.active.open",
                  context: {
                    ...context,
                    activeIndex: pickInitialActive(context.items, context.input.autoHighlight()),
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
            input: ({ context }) => {
              const entry = context.input.getLoader(context.ruleIndex);
              return {
                loader: entry?.loader ?? (() => []),
                query: context.match?.query ?? "",
                debounce: entry?.debounce ?? 0,
              };
            },
          },
          on: {
            MOVE: ({ context, event }) => ({
              context: {
                ...context,
                activeIndex: event.index,
                navigated: event.navigated ?? context.navigated,
              },
            }),
            COMMIT: (args, enq) => {
              if (!canCommit(args.context)) return {};
              enq(args.actions.commitSelection, args);
              return { target: "#jokiTriggerMenu.closed", context: closedContext(args.context, "item-press") };
            },
            LOAD_SUCCESS: ({ context, event }) => {
              if (context.match === null || context.match.query !== event.query) return {};
              const activeIndex = pickInitialActive(event.items, context.input.autoHighlight());
              const target =
                event.items.length > 0
                  ? "#jokiTriggerMenu.active.open"
                  : targetForEmpty(context.input.hasEmpty(), false);
              return {
                target,
                context: {
                  ...context,
                  items: event.items,
                  activeIndex,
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
                context: {
                  ...context,
                  items: [],
                  activeIndex: -1,
                  navigated: false,
                },
              };
            },
          },
        },
        open: {
          on: {
            MOVE: ({ context, event }) => ({
              context: {
                ...context,
                activeIndex: event.index,
                navigated: event.navigated ?? context.navigated,
              },
            }),
            ITEMS_CHANGED: ({ context, event }) => {
              const { activeIndex, navigated } = nextActiveForSync(context, event.items, true);
              const target =
                event.items.length > 0 || context.input.hasEmpty()
                  ? undefined
                  : "#jokiTriggerMenu.active.emptyHidden";
              return {
                ...(target === undefined ? {} : { target }),
                context: {
                  ...context,
                  items: event.items,
                  activeIndex,
                  navigated,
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
            MATCH: ({ context, event }) => {
              if (!event.isAsync) return undefined;
              return {
                target: "#jokiTriggerMenu.active.loading",
                reenter: true,
                context: {
                  ...context,
                  match: event.match,
                  ruleIndex: event.ruleIndex,
                  activeIndex: -1,
                  navigated: false,
                  items: [],
                  isAsync: true,
                  lastReason: event.reason,
                },
              };
            },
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
              const activeIndex = pickInitialActive(event.items, context.input.autoHighlight());
              return {
                target: "#jokiTriggerMenu.active.open",
                context: {
                  ...context,
                  items: event.items,
                  activeIndex,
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
