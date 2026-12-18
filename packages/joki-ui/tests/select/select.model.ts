import { setup, types } from "xstate";

import { activeAfterOptionsChange } from "../../src/shared/listbox-core.js";
import { moveIndex, type RovingStep } from "../../src/shared/roving-focus.js";
import type { SelectOption } from "./fixtures/SelectField.vue";

export type PresetName = "full" | "trimmed" | "disableFirstTwo" | "allDisabled";
export type RegionValue = "balenos" | "calpheon" | "mediah" | "valencia";
export type SearchQuery = "" | "me" | "kam";

export const PRESETS: Readonly<Record<PresetName, readonly SelectOption[]>> = {
  full: [
    { value: "balenos", label: "Balenos" },
    { value: "calpheon", label: "Calpheon" },
    { value: "kamasylvia", label: "Kamasylvia", disabled: true },
    { value: "mediah", label: "Mediah" },
    { value: "valencia", label: "Valencia" },
  ],
  trimmed: [
    { value: "balenos", label: "Balenos" },
    { value: "calpheon", label: "Calpheon" },
    { value: "mediah", label: "Mediah" },
  ],
  disableFirstTwo: [
    { value: "balenos", label: "Balenos", disabled: true },
    { value: "calpheon", label: "Calpheon", disabled: true },
    { value: "mediah", label: "Mediah" },
    { value: "valencia", label: "Valencia" },
  ],
  allDisabled: [{ value: "kamasylvia", label: "Kamasylvia", disabled: true }],
};

function enabledOf(preset: PresetName): number[] {
  return PRESETS[preset].flatMap((option, index) => (option.disabled ? [] : [index]));
}

function openActiveIndex(preset: PresetName, chosen: RegionValue): number {
  const options = PRESETS[preset];
  const enabled = enabledOf(preset);
  const selectedIndex = options.findIndex((option) => option.value === chosen);
  return enabled.includes(selectedIndex) ? selectedIndex : (enabled[0] ?? -1);
}

function stepActive(preset: PresetName, active: number, step: RovingStep): number {
  const enabled = enabledOf(preset);
  const pos = enabled.indexOf(active);
  const next = enabled[moveIndex(pos, step, enabled.length, false)];
  return next ?? active;
}

export interface SelectModelContext {
  readonly preset: PresetName;
  readonly chosen: RegionValue;
  readonly active: number;
  readonly focusOnTrigger: boolean;
}

/**
 * Behavioral specification for a rendered `<JokiSelect>` (select-only mode) with reactive options
 * and controlled `v-model`.
 *
 * Covers opening via click or ArrowDown, arrow/Home/End roving over enabled options, dynamic
 * `OPTIONS_CHANGED` while open/navigated (preserving active when still enabled, falling back to
 * first enabled, or clearing to `-1` when all options are disabled), Enter commit (including no-op
 * when no enabled option is active), Escape cancel, and external controlled `v-model` updates.
 */
export const selectModel = setup({
  schemas: {
    context: types<SelectModelContext>(),
    events: {
      OPEN_CLICK: types<{}>(),
      OPEN_ARROW_DOWN: types<{}>(),
      ARROW_DOWN: types<{}>(),
      ARROW_UP: types<{}>(),
      HOME: types<{}>(),
      END: types<{}>(),
      OPTIONS_CHANGED: types<{ preset: PresetName }>(),
      COMMIT_ENTER: types<{}>(),
      ESCAPE: types<{}>(),
      MODEL_SET: types<{ value: RegionValue }>(),
    },
  },
}).createMachine({
  id: "jokiSelectWidget" as const,
  initial: "closed",
  context: { preset: "full", chosen: "calpheon", active: -1, focusOnTrigger: false },
  states: {
    closed: {
      on: {
        OPEN_CLICK: ({ context }) => ({
          target: "open",
          context: {
            ...context,
            active: openActiveIndex(context.preset, context.chosen),
            focusOnTrigger: true,
          },
        }),
        OPEN_ARROW_DOWN: ({ context }) => ({
          target: "open",
          context: {
            ...context,
            active: openActiveIndex(context.preset, context.chosen),
            focusOnTrigger: true,
          },
        }),
        OPTIONS_CHANGED: ({ context, event }) => ({
          context: { ...context, preset: event.preset },
        }),
        MODEL_SET: ({ context, event }) => ({
          context: { ...context, chosen: event.value },
        }),
      },
    },
    open: {
      on: {
        ARROW_DOWN: ({ context }) => ({
          context: { ...context, active: stepActive(context.preset, context.active, 1) },
        }),
        ARROW_UP: ({ context }) => ({
          context: { ...context, active: stepActive(context.preset, context.active, -1) },
        }),
        HOME: ({ context }) => ({
          context: { ...context, active: stepActive(context.preset, context.active, "first") },
        }),
        END: ({ context }) => ({
          context: { ...context, active: stepActive(context.preset, context.active, "last") },
        }),
        OPTIONS_CHANGED: ({ context, event }) => ({
          context: {
            ...context,
            preset: event.preset,
            active: activeAfterOptionsChange(context.active, enabledOf(event.preset)),
          },
        }),
        COMMIT_ENTER: ({ context }) => {
          const picked = context.active >= 0 ? PRESETS[context.preset][context.active] : undefined;
          const chosen = picked && !picked.disabled ? (picked.value as RegionValue) : context.chosen;
          return {
            target: "closed",
            context: { ...context, chosen, active: -1, focusOnTrigger: true },
          };
        },
        ESCAPE: ({ context }) => ({
          target: "closed",
          context: { ...context, active: -1, focusOnTrigger: true },
        }),
        MODEL_SET: ({ context, event }) => ({
          context: { ...context, chosen: event.value },
        }),
      },
    },
  },
});

export function filteredRegions(query: SearchQuery): readonly SelectOption[] {
  return PRESETS.full.filter((option) => option.label.toLowerCase().includes(query));
}

function filteredEnabled(query: SearchQuery): number[] {
  return filteredRegions(query).flatMap((option, index) => (option.disabled ? [] : [index]));
}

export interface SearchableSelectModelContext {
  readonly query: SearchQuery;
  readonly chosen: RegionValue;
  readonly active: number;
  readonly focus: "initial" | "search" | "trigger";
}

/**
 * Behavioral specification for a rendered searchable `<JokiSelect>`, exercising live typing filters
 * that fire `OPTIONS_CHANGED` while the listbox is open.
 */
export const searchableSelectModel = setup({
  schemas: {
    context: types<SearchableSelectModelContext>(),
    events: {
      OPEN: types<{}>(),
      FILTER: types<{ query: SearchQuery }>(),
      ARROW_DOWN: types<{}>(),
      COMMIT_ENTER: types<{}>(),
      ESCAPE: types<{}>(),
    },
  },
}).createMachine({
  id: "jokiSearchableSelectWidget" as const,
  initial: "closed",
  context: { query: "", chosen: "calpheon", active: -1, focus: "initial" },
  states: {
    closed: {
      on: {
        OPEN: ({ context }) => ({
          target: "open",
          context: {
            ...context,
            query: "",
            active: openActiveIndex("full", context.chosen),
            focus: "search",
          },
        }),
      },
    },
    open: {
      on: {
        FILTER: ({ context, event }) => ({
          context: {
            ...context,
            query: event.query,
            active: activeAfterOptionsChange(context.active, filteredEnabled(event.query)),
          },
        }),
        ARROW_DOWN: ({ context }) => {
          const enabled = filteredEnabled(context.query);
          const pos = enabled.indexOf(context.active);
          const next = enabled[moveIndex(pos, 1, enabled.length, false)];
          return { context: { ...context, active: next ?? context.active } };
        },
        COMMIT_ENTER: ({ context }) => {
          const picked = context.active >= 0 ? filteredRegions(context.query)[context.active] : undefined;
          const chosen = picked && !picked.disabled ? (picked.value as RegionValue) : context.chosen;
          return {
            target: "closed",
            context: { query: "", chosen, active: -1, focus: "trigger" },
          };
        },
        ESCAPE: ({ context }) => ({
          target: "closed",
          context: { ...context, query: "", active: -1, focus: "trigger" },
        }),
      },
    },
  },
});
