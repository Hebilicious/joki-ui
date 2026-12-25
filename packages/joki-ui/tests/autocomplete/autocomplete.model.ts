import { setup, types } from "xstate";
import type { AutocompleteStatus } from "../../src/autocomplete/autocomplete-context.js";
import { moveIndex, type RovingStep } from "../../src/shared/roving-focus.js";
import type { FruitOption } from "./fixtures/FruitAutocomplete.vue";

export type AutocompletePresetName = "base" | "reordered" | "replaced" | "empty";

export const AUTOCOMPLETE_PRESETS: Readonly<Record<AutocompletePresetName, readonly FruitOption[]>> = {
  base: [
    { value: "apple", label: "Apple" },
    { value: "apricot", label: "Apricot" },
    { value: "cherry", label: "Cherry", disabled: true },
    { value: "lemon", label: "Lemon" },
    { value: "lime", label: "Lime" },
  ],
  reordered: [
    { value: "lime", label: "Lime" },
    { value: "lemon", label: "Lemon" },
    { value: "cherry", label: "Cherry", disabled: true },
    { value: "apricot", label: "Apricot" },
    { value: "apple", label: "Apple" },
  ],
  replaced: [
    { value: "peach", label: "Peach" },
    { value: "lemon", label: "Lemon" },
  ],
  empty: [],
};

function visibleOf(preset: AutocompletePresetName, query: string): FruitOption[] {
  const list = AUTOCOMPLETE_PRESETS[preset];
  if (query === "") return [...list];
  const needle = query.toLowerCase();
  return list.filter((item) => item.label.toLowerCase().includes(needle));
}

function enabledOf(preset: AutocompletePresetName, query: string): FruitOption[] {
  return visibleOf(preset, query).filter((item) => !item.disabled);
}

function lastEnabledKey(preset: AutocompletePresetName, query: string): string | null {
  return enabledOf(preset, query).at(-1)?.value ?? null;
}

function visibleItemsSnapshot(preset: AutocompletePresetName, query: string): string | null {
  const list = visibleOf(preset, query);
  return list.length === 0 ? null : list.map((item) => item.value).join(",");
}

function completionFor(preset: AutocompletePresetName, query: string): FruitOption | undefined {
  if (query === "") return undefined;
  const needle = query.toLowerCase();
  return enabledOf(preset, query).find((item) => item.label.toLowerCase().startsWith(needle));
}

function stepKey(
  preset: AutocompletePresetName,
  query: string,
  currentKey: string | null,
  step: RovingStep,
): string | null {
  const enabled = enabledOf(preset, query);
  if (enabled.length === 0) return null;
  const pos = currentKey === null ? -1 : enabled.findIndex((item) => item.value === currentKey);
  const nextIndex = moveIndex(pos, step, enabled.length, true);
  return enabled[nextIndex]?.value ?? null;
}

function maybeLoadMore(
  context: AutocompleteModelContext,
  highlightedKey: string | null,
  query = context.query,
): { readonly loadMoreCount: number; readonly lastLoadedVisibleItems: string | null } {
  const snapshot = visibleItemsSnapshot(context.preset, query);
  const last = lastEnabledKey(context.preset, query);
  if (
    highlightedKey !== null &&
    last !== null &&
    highlightedKey === last &&
    snapshot !== null &&
    context.status !== "loading" &&
    (snapshot !== context.lastLoadedVisibleItems || context.status === "error")
  ) {
    return { loadMoreCount: context.loadMoreCount + 1, lastLoadedVisibleItems: snapshot };
  }
  return { loadMoreCount: context.loadMoreCount, lastLoadedVisibleItems: context.lastLoadedVisibleItems };
}

function resetLoadedIfListChanged(
  lastLoadedVisibleItems: string | null,
  preset: AutocompletePresetName,
  query: string,
): string | null {
  const snapshot = visibleItemsSnapshot(preset, query);
  return snapshot !== lastLoadedVisibleItems ? null : lastLoadedVisibleItems;
}

function typedTransition(context: AutocompleteModelContext, char: "l" | "z") {
  const nextQuery = context.query + char;
  const clearedLoaded = resetLoadedIfListChanged(context.lastLoadedVisibleItems, context.preset, nextQuery);
  const match = completionFor(context.preset, nextQuery);
  const completed = match !== undefined ? nextQuery + match.label.slice(nextQuery.length) : nextQuery;
  const hasSuffix = match !== undefined && completed !== nextQuery;
  const highlightedKey = match?.value ?? enabledOf(context.preset, nextQuery)[0]?.value ?? null;
  const baseContext = { ...context, lastLoadedVisibleItems: clearedLoaded };
  const lm = maybeLoadMore(baseContext, highlightedKey, nextQuery);
  return {
    target: hasSuffix ? ("#jokiAutocompleteWidget.open.inlineCompleted" as const) : ("#jokiAutocompleteWidget.open.idle" as const),
    context: {
      ...baseContext,
      value: completed,
      query: nextQuery,
      highlightedKey,
      highlightSource: "auto" as const,
      focusOnInput: true,
      ...lm,
    },
  };
}

function arrowStepTransition(context: AutocompleteModelContext, step: 1 | -1) {
  const highlightedKey = stepKey(context.preset, context.query, context.highlightedKey, step);
  const lm = maybeLoadMore(context, highlightedKey);
  if (highlightedKey === null) {
    return { context: { ...context, highlightedKey, ...lm } };
  }
  const picked = enabledOf(context.preset, context.query).find((item) => item.value === highlightedKey);
  return {
    target: "#jokiAutocompleteWidget.open.previewing" as const,
    context: {
      ...context,
      value: picked?.label ?? context.value,
      highlightedKey,
      highlightSource: "user" as const,
      ...lm,
    },
  };
}

export interface AutocompleteModelContext {
  readonly preset: AutocompletePresetName;
  readonly status: AutocompleteStatus;
  readonly value: string;
  readonly query: string;
  readonly highlightedKey: string | null;
  readonly highlightSource: "none" | "user" | "auto";
  readonly loadMoreCount: number;
  readonly lastLoadedVisibleItems: string | null;
  readonly focusOnInput: boolean;
}

export const autocompleteModel = setup({
  schemas: {
    context: types<AutocompleteModelContext>(),
    events: {
      OPEN_ARROW_DOWN: types<{}>(),
      OPEN_ARROW_UP: types<{}>(),
      TYPE: types<{ readonly char: "l" | "z" }>(),
      ACCEPT_INLINE: types<{}>(),
      ARROW_DOWN: types<{}>(),
      ARROW_UP: types<{}>(),
      ITEMS_CHANGED: types<{ readonly preset: AutocompletePresetName }>(),
      SET_STATUS: types<{ readonly status: AutocompleteStatus }>(),
      COMMIT_ENTER: types<{}>(),
      ESCAPE: types<{}>(),
      DISMISS_TAB: types<{}>(),
      CLEAR_CLICK: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiAutocompleteWidget" as const,
  initial: "closed",
  context: {
    preset: "base",
    status: "idle",
    value: "",
    query: "",
    highlightedKey: null,
    highlightSource: "none",
    loadMoreCount: 0,
    lastLoadedVisibleItems: null,
    focusOnInput: false,
  },
  states: {
    closed: {
      on: {
        OPEN_ARROW_DOWN: ({ context }) => {
          const highlightedKey = enabledOf(context.preset, context.query)[0]?.value ?? null;
          const lm = maybeLoadMore(context, highlightedKey);
          return {
            target: "open.idle",
            context: {
              ...context,
              highlightedKey,
              highlightSource: highlightedKey !== null ? "user" : "none",
              focusOnInput: true,
              ...lm,
            },
          };
        },
        OPEN_ARROW_UP: ({ context }) => {
          const highlightedKey = enabledOf(context.preset, context.query).at(-1)?.value ?? null;
          const lm = maybeLoadMore(context, highlightedKey);
          return {
            target: "open.idle",
            context: {
              ...context,
              highlightedKey,
              highlightSource: highlightedKey !== null ? "user" : "none",
              focusOnInput: true,
              ...lm,
            },
          };
        },
        TYPE: ({ context, event }) => typedTransition(context, event.char),
        ITEMS_CHANGED: ({ context, event }) => ({
          context: {
            ...context,
            preset: event.preset,
            lastLoadedVisibleItems: resetLoadedIfListChanged(context.lastLoadedVisibleItems, event.preset, context.query),
          },
        }),
        SET_STATUS: ({ context, event }) => ({
          context: { ...context, status: event.status },
        }),
        CLEAR_CLICK: ({ context }) => {
          if (context.value === "") return {};
          return {
            context: {
              ...context,
              value: "",
              query: "",
              focusOnInput: true,
              lastLoadedVisibleItems: resetLoadedIfListChanged(context.lastLoadedVisibleItems, context.preset, ""),
            },
          };
        },
      },
    },
    open: {
      initial: "idle",
      on: {
        TYPE: ({ context, event }) => typedTransition(context, event.char),
        ARROW_DOWN: ({ context }) => arrowStepTransition(context, 1),
        ARROW_UP: ({ context }) => arrowStepTransition(context, -1),
        ITEMS_CHANGED: ({ context, event }) => {
          const enabled = enabledOf(event.preset, context.query);
          const stillEnabled =
            context.highlightedKey !== null && enabled.some((item) => item.value === context.highlightedKey);
          let highlightedKey: string | null;
          let highlightSource: "none" | "user" | "auto";
          if (context.highlightSource === "user" && stillEnabled) {
            highlightedKey = context.highlightedKey;
            highlightSource = "user";
          } else if (context.query.length > 0) {
            const preferred = completionFor(event.preset, context.query)?.value;
            highlightedKey = preferred ?? enabled[0]?.value ?? null;
            highlightSource = "auto";
          } else if (stillEnabled) {
            highlightedKey = context.highlightedKey;
            highlightSource = context.highlightSource;
          } else {
            highlightedKey = null;
            highlightSource = "none";
          }
          return {
            context: {
              ...context,
              preset: event.preset,
              highlightedKey,
              highlightSource,
              lastLoadedVisibleItems: resetLoadedIfListChanged(context.lastLoadedVisibleItems, event.preset, context.query),
            },
          };
        },
        SET_STATUS: ({ context, event }) => ({
          context: { ...context, status: event.status },
        }),
        COMMIT_ENTER: ({ context }) => {
          if (context.highlightedKey !== null) {
            const picked = enabledOf(context.preset, context.query).find(
              (item) => item.value === context.highlightedKey,
            );
            if (picked !== undefined) {
              return {
                target: "closed",
                context: {
                  ...context,
                  value: picked.label,
                  query: picked.label,
                  highlightedKey: null,
                  highlightSource: "none",
                  focusOnInput: true,
                  lastLoadedVisibleItems: resetLoadedIfListChanged(context.lastLoadedVisibleItems, context.preset, picked.label),
                },
              };
            }
          }
          return {
            target: "closed",
            context: {
              ...context,
              query: context.value,
              highlightedKey: null,
              highlightSource: "none",
              focusOnInput: true,
              lastLoadedVisibleItems: resetLoadedIfListChanged(context.lastLoadedVisibleItems, context.preset, context.value),
            },
          };
        },
        CLEAR_CLICK: ({ context }) => {
          if (context.value === "") return {};
          return {
            target: "closed",
            context: {
              ...context,
              value: "",
              query: "",
              highlightedKey: null,
              highlightSource: "none",
              focusOnInput: true,
              lastLoadedVisibleItems: resetLoadedIfListChanged(context.lastLoadedVisibleItems, context.preset, ""),
            },
          };
        },
      },
      states: {
        idle: {
          on: {
            ESCAPE: ({ context }) => ({
              target: "#jokiAutocompleteWidget.closed",
              context: { ...context, highlightedKey: null, highlightSource: "none", focusOnInput: true },
            }),
            DISMISS_TAB: ({ context }) => ({
              target: "#jokiAutocompleteWidget.closed",
              context: { ...context, highlightedKey: null, highlightSource: "none", focusOnInput: false },
            }),
          },
        },
        inlineCompleted: {
          on: {
            ACCEPT_INLINE: ({ context }) => ({
              target: "idle",
              context: {
                ...context,
                query: context.value,
                lastLoadedVisibleItems: resetLoadedIfListChanged(context.lastLoadedVisibleItems, context.preset, context.value),
              },
            }),
            ESCAPE: ({ context }) => ({
              target: "#jokiAutocompleteWidget.closed",
              context: {
                ...context,
                value: context.query,
                highlightedKey: null,
                highlightSource: "none",
                focusOnInput: true,
              },
            }),
            DISMISS_TAB: ({ context }) => ({
              target: "#jokiAutocompleteWidget.closed",
              context: {
                ...context,
                query: context.value,
                highlightedKey: null,
                highlightSource: "none",
                focusOnInput: false,
                lastLoadedVisibleItems: resetLoadedIfListChanged(context.lastLoadedVisibleItems, context.preset, context.value),
              },
            }),
          },
        },
        previewing: {
          on: {
            ACCEPT_INLINE: ({ context }) => ({
              target: "idle",
              context: {
                ...context,
                query: context.value,
                lastLoadedVisibleItems: resetLoadedIfListChanged(context.lastLoadedVisibleItems, context.preset, context.value),
              },
            }),
            ESCAPE: ({ context }) => ({
              target: "#jokiAutocompleteWidget.closed",
              context: {
                ...context,
                value: context.query,
                highlightedKey: null,
                highlightSource: "none",
                focusOnInput: true,
              },
            }),
            DISMISS_TAB: ({ context }) => ({
              target: "#jokiAutocompleteWidget.closed",
              context: {
                ...context,
                query: context.value,
                highlightedKey: null,
                highlightSource: "none",
                focusOnInput: false,
                lastLoadedVisibleItems: resetLoadedIfListChanged(context.lastLoadedVisibleItems, context.preset, context.value),
              },
            }),
          },
        },
      },
    },
  },
});
