import { setup, types } from "xstate";
import type { ComboboxStatus } from "../../src/combobox/combobox-context.js";
import { moveIndex, type RovingStep } from "../../src/shared/roving-focus.js";
import type { CountryOption } from "./fixtures/CountryCombobox.vue";

export type ComboboxPresetName = "base" | "reordered" | "replaced" | "empty";
export type CountryValue = "ar" | "au" | "fr" | "de" | "es";

export const COMBOBOX_PRESETS: Readonly<Record<ComboboxPresetName, readonly CountryOption[]>> = {
  base: [
    { value: "ar", label: "Argentina" },
    { value: "au", label: "Australia" },
    { value: "dk", label: "Denmark", disabled: true },
    { value: "fr", label: "France" },
    { value: "de", label: "Germany" },
  ],
  reordered: [
    { value: "de", label: "Germany" },
    { value: "fr", label: "France" },
    { value: "dk", label: "Denmark", disabled: true },
    { value: "au", label: "Australia" },
    { value: "ar", label: "Argentina" },
  ],
  replaced: [
    { value: "es", label: "Spain" },
    { value: "fr", label: "France" },
  ],
  empty: [],
};

const ALL_LABELS: Readonly<Record<CountryValue, string>> = {
  ar: "Argentina",
  au: "Australia",
  fr: "France",
  de: "Germany",
  es: "Spain",
};

function enabledOf(preset: ComboboxPresetName): CountryOption[] {
  return COMBOBOX_PRESETS[preset].filter((item) => !item.disabled);
}

function lastEnabledKey(preset: ComboboxPresetName): string | null {
  return enabledOf(preset).at(-1)?.value ?? null;
}

function signatureOf(preset: ComboboxPresetName): string | null {
  const list = COMBOBOX_PRESETS[preset];
  if (list.length === 0) return null;
  return `${list.length}:${list.at(-1)!.value}`;
}

function stepKey(preset: ComboboxPresetName, currentKey: string | null, step: RovingStep): string | null {
  const enabled = enabledOf(preset);
  if (enabled.length === 0) return null;
  const pos = currentKey === null ? -1 : enabled.findIndex((item) => item.value === currentKey);
  const nextIndex = moveIndex(pos, step, enabled.length, true);
  return enabled[nextIndex]?.value ?? null;
}

function labelFor(value: CountryValue | null): string {
  return value === null ? "" : ALL_LABELS[value];
}

function maybeLoadMore(
  context: ComboboxModelContext,
  highlightedKey: string | null,
): { readonly loadMoreCount: number; readonly lastLoadMoreSig: string | null } {
  const sig = signatureOf(context.preset);
  const last = lastEnabledKey(context.preset);
  if (
    highlightedKey !== null &&
    last !== null &&
    highlightedKey === last &&
    sig !== null &&
    context.status !== "loading" &&
    (sig !== context.lastLoadMoreSig || context.status === "error")
  ) {
    return { loadMoreCount: context.loadMoreCount + 1, lastLoadMoreSig: sig };
  }
  return { loadMoreCount: context.loadMoreCount, lastLoadMoreSig: context.lastLoadMoreSig };
}

export interface ComboboxModelContext {
  readonly preset: ComboboxPresetName;
  readonly status: ComboboxStatus;
  readonly chosen: CountryValue | null;
  readonly restorable: CountryValue | null;
  readonly inputValue: string;
  readonly highlightedKey: string | null;
  readonly loadMoreCount: number;
  readonly lastLoadMoreSig: string | null;
  readonly focusOnInput: boolean;
}

export const comboboxModel = setup({
  schemas: {
    context: types<ComboboxModelContext>(),
    events: {
      OPEN_ARROW_DOWN: types<{}>(),
      OPEN_ARROW_UP: types<{}>(),
      TYPE: types<{ readonly text: "b" | "fr" }>(),
      CLEAR_TEXT: types<{}>(),
      ARROW_DOWN: types<{}>(),
      ARROW_UP: types<{}>(),
      OPTIONS_CHANGED: types<{ readonly preset: ComboboxPresetName }>(),
      SET_STATUS: types<{ readonly status: ComboboxStatus }>(),
      COMMIT_ENTER: types<{}>(),
      ESCAPE: types<{}>(),
      DISMISS_TAB: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiComboboxWidget" as const,
  initial: "closed",
  context: {
    preset: "base",
    status: "idle",
    chosen: "fr",
    restorable: null,
    inputValue: "France",
    highlightedKey: null,
    loadMoreCount: 0,
    lastLoadMoreSig: null,
    focusOnInput: false,
  },
  states: {
    closed: {
      on: {
        OPEN_ARROW_DOWN: ({ context }) => {
          const highlightedKey = enabledOf(context.preset)[0]?.value ?? null;
          const lm = maybeLoadMore(context, highlightedKey);
          return {
            target: "open.pristine",
            context: {
              ...context,
              highlightedKey,
              restorable: null,
              focusOnInput: true,
              ...lm,
            },
          };
        },
        OPEN_ARROW_UP: ({ context }) => {
          const highlightedKey = enabledOf(context.preset).at(-1)?.value ?? null;
          const lm = maybeLoadMore(context, highlightedKey);
          return {
            target: "open.pristine",
            context: {
              ...context,
              highlightedKey,
              restorable: null,
              focusOnInput: true,
              ...lm,
            },
          };
        },
        TYPE: ({ context, event }) => ({
          target: "open.typing",
          context: {
            ...context,
            inputValue: context.inputValue + event.text,
            highlightedKey: null,
            restorable: null,
            focusOnInput: true,
          },
        }),
        OPTIONS_CHANGED: ({ context, event }) => ({
          context: {
            ...context,
            preset: event.preset,
            lastLoadMoreSig: signatureOf(event.preset) !== context.lastLoadMoreSig ? null : context.lastLoadMoreSig,
          },
        }),
        SET_STATUS: ({ context, event }) => ({
          context: { ...context, status: event.status },
        }),
      },
    },
    open: {
      initial: "pristine",
      on: {
        ARROW_DOWN: ({ context }) => {
          const highlightedKey = stepKey(context.preset, context.highlightedKey, 1);
          const lm = maybeLoadMore(context, highlightedKey);
          return { context: { ...context, highlightedKey, ...lm } };
        },
        ARROW_UP: ({ context }) => {
          const highlightedKey = stepKey(context.preset, context.highlightedKey, -1);
          const lm = maybeLoadMore(context, highlightedKey);
          return { context: { ...context, highlightedKey, ...lm } };
        },
        OPTIONS_CHANGED: ({ context, event }) => {
          const enabled = enabledOf(event.preset);
          const kept =
            context.highlightedKey !== null && enabled.some((item) => item.value === context.highlightedKey)
              ? context.highlightedKey
              : null;
          return {
            context: {
              ...context,
              preset: event.preset,
              highlightedKey: kept,
              lastLoadMoreSig: signatureOf(event.preset) !== context.lastLoadMoreSig ? null : context.lastLoadMoreSig,
            },
          };
        },
        SET_STATUS: ({ context, event }) => ({
          context: { ...context, status: event.status },
        }),
        COMMIT_ENTER: ({ context }) => {
          if (context.highlightedKey === null) return {};
          const picked = enabledOf(context.preset).find((item) => item.value === context.highlightedKey);
          if (picked === undefined) return {};
          const chosen = picked.value as CountryValue;
          return {
            target: "closed",
            context: {
              ...context,
              chosen,
              restorable: null,
              inputValue: picked.label,
              highlightedKey: null,
              focusOnInput: true,
            },
          };
        },
      },
      states: {
        pristine: {
          on: {
            TYPE: ({ context, event }) => ({
              target: "typing",
              context: {
                ...context,
                inputValue: context.inputValue + event.text,
                highlightedKey: null,
                restorable: null,
              },
            }),
            CLEAR_TEXT: ({ context }) => {
              if (context.inputValue === "") return {};
              if (context.chosen !== null) {
                return {
                  target: "cleared",
                  context: {
                    ...context,
                    restorable: context.chosen,
                    chosen: null,
                    inputValue: "",
                    highlightedKey: null,
                  },
                };
              }
              return {
                target: "typing",
                context: { ...context, inputValue: "", highlightedKey: null },
              };
            },
            ESCAPE: ({ context }) => ({
              target: "#jokiComboboxWidget.closed",
              context: { ...context, highlightedKey: null, restorable: null, focusOnInput: true },
            }),
            DISMISS_TAB: ({ context }) => ({
              target: "#jokiComboboxWidget.closed",
              context: { ...context, highlightedKey: null, restorable: null, focusOnInput: false },
            }),
          },
        },
        typing: {
          on: {
            TYPE: ({ context, event }) => ({
              context: {
                ...context,
                inputValue: context.inputValue + event.text,
                highlightedKey: null,
              },
            }),
            CLEAR_TEXT: ({ context }) => {
              if (context.inputValue === "") return {};
              if (context.chosen !== null) {
                return {
                  target: "cleared",
                  context: {
                    ...context,
                    restorable: context.chosen,
                    chosen: null,
                    inputValue: "",
                    highlightedKey: null,
                  },
                };
              }
              return { context: { ...context, inputValue: "", highlightedKey: null } };
            },
            ESCAPE: ({ context }) => ({
              target: "#jokiComboboxWidget.closed",
              context: {
                ...context,
                inputValue: labelFor(context.chosen),
                highlightedKey: null,
                restorable: null,
                focusOnInput: true,
              },
            }),
            DISMISS_TAB: ({ context }) => ({
              target: "#jokiComboboxWidget.closed",
              context: {
                ...context,
                inputValue: labelFor(context.chosen),
                highlightedKey: null,
                restorable: null,
                focusOnInput: false,
              },
            }),
          },
        },
        cleared: {
          on: {
            TYPE: ({ context, event }) => ({
              context: {
                ...context,
                inputValue: context.inputValue + event.text,
                highlightedKey: null,
              },
            }),
            ESCAPE: ({ context }) => {
              const restored = context.restorable;
              return {
                target: "#jokiComboboxWidget.closed",
                context: {
                  ...context,
                  chosen: restored,
                  restorable: null,
                  inputValue: labelFor(restored),
                  highlightedKey: null,
                  focusOnInput: true,
                },
              };
            },
            DISMISS_TAB: ({ context }) => ({
              target: "#jokiComboboxWidget.closed",
              context: {
                ...context,
                restorable: null,
                inputValue: labelFor(context.chosen),
                highlightedKey: null,
                focusOnInput: false,
              },
            }),
          },
        },
      },
    },
  },
});
