// Composable for JokiProgress: determinate and indeterminate progressbar state, formatting, ARIA, and label wiring.
//
// The design follows ui-sdk's progress primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/progress/progress.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.
import { computed, onMounted, shallowRef, type ShallowRef } from "vue";
import {
  finite,
  formatGaugeValue,
  gaugeAria,
  gaugeIndicatorStyle,
  gaugeSettings,
  percentBetween,
  resolvePageLocale,
  roundPercent,
  type GaugeFormat,
  type GaugeLabelDetails,
} from "../shared/gauge.js";

/** Whether a progress bar's task is indeterminate, in progress, or complete. */
export type ProgressState = "indeterminate" | "progressing" | "complete";

/** The CSS custom property on `JokiProgress` holding the clamped percentage, e.g. `"40%"`. */
export const PROGRESS_PERCENT = "--joki-progress-percent";

export interface JokiProgressOptions {
  readonly id: string;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly value: () => number | null | undefined;
  readonly min: () => number | undefined;
  readonly max: () => number | undefined;
  readonly format: () => GaugeFormat | undefined;
  readonly locale: () => string | undefined;
  readonly getValueLabel: () => ((value: number | null, details: GaugeLabelDetails<number | null>) => string) | undefined;
  readonly explicitLabel: () => string | undefined;
  readonly explicitLabelledBy: () => string | undefined;
}

export interface JokiProgressContext {
  readonly labelId: string;
  readonly value: number | null;
  readonly percent: number | null;
  readonly state: ProgressState;
  readonly formatted: string;
  readonly indicatorStyle: Record<string, string> | undefined;
  registerLabel(): () => void;
}

export function useJokiProgress(options: JokiProgressOptions) {
  const labelId = `${options.id}-label`;
  const labels = shallowRef(0);
  const mounted = shallowRef(false);
  const pageLocale = shallowRef<string | null>(null);

  onMounted(() => {
    mounted.value = true;
    pageLocale.value = resolvePageLocale(options.root.value) ?? null;
  });

  function registerLabel(): () => void {
    labels.value += 1;
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      labels.value -= 1;
    };
  }

  const normalizedValue = computed<number | null>(() => {
    const raw = options.value();
    return raw === null || raw === undefined ? null : finite(raw, 0);
  });

  const settings = computed(() =>
    gaugeSettings<number | null>({
      min: options.min(),
      max: options.max(),
      format: options.format(),
      locale: options.locale(),
      pageLocale: pageLocale.value,
      getValueLabel: options.getValueLabel(),
    }),
  );

  const percent = computed<number | null>(() => {
    const value = normalizedValue.value;
    if (value === null) return null;
    const { min, max } = settings.value;
    return percentBetween(value, min, max);
  });

  const state = computed<ProgressState>(() => {
    const value = normalizedValue.value;
    if (value === null) return "indeterminate";
    return value >= settings.value.max ? "complete" : "progressing";
  });

  const formatted = computed(() => formatGaugeValue(normalizedValue.value, settings.value));

  const labelledBy = computed<string | undefined>(() => {
    const explicit = options.explicitLabelledBy();
    if (explicit !== undefined) return explicit;
    // Before mount (SSR and initial hydration), child `JokiProgressLabel` has not registered yet. Assume a label part
    // is present unless the root already has an explicit `aria-label`, then reconcile to actual registered labels once
    // mounted so there are neither hydration mismatches nor dangling references.
    if (!mounted.value) return options.explicitLabel() !== undefined ? undefined : labelId;
    return labels.value > 0 ? labelId : undefined;
  });

  const root = computed(() => ({
    role: "progressbar" as const,
    ...gaugeAria(normalizedValue.value, settings.value),
    "aria-labelledby": labelledBy.value,
    "data-state": state.value,
  }));

  const rootStyle = computed<Record<string, string> | undefined>(() => {
    const current = percent.value;
    if (current === null) return undefined;
    return { [PROGRESS_PERCENT]: `${roundPercent(current)}%` };
  });

  const indicatorStyle = computed(() => gaugeIndicatorStyle(percent.value));

  return {
    labelId,
    registerLabel,
    get value() {
      return normalizedValue.value;
    },
    get percent() {
      return percent.value;
    },
    get state() {
      return state.value;
    },
    get formatted() {
      return formatted.value;
    },
    get root() {
      return root.value;
    },
    get rootStyle() {
      return rootStyle.value;
    },
    get indicatorStyle() {
      return indicatorStyle.value;
    },
  };
}
