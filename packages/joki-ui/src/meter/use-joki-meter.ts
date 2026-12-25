// The design follows ui-sdk's meter primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/meter/meter.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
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

export const METER_PERCENT = "--joki-meter-percent";

export type MeterLabelDetails = GaugeLabelDetails<number>;

export interface JokiMeterOptions {
  readonly id: string;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly value: () => number;
  readonly min: () => number | undefined;
  readonly max: () => number | undefined;
  readonly format: () => GaugeFormat | undefined;
  readonly locale: () => string | undefined;
  readonly getValueLabel: () => ((value: number, details: MeterLabelDetails) => string) | undefined;
  readonly explicitLabel: () => string | undefined;
  readonly explicitLabelledBy: () => string | undefined;
}

export interface JokiMeterContext {
  readonly labelId: string;
  readonly value: number;
  readonly percent: number;
  readonly formatted: string;
  readonly indicatorStyle: Record<string, string> | undefined;
  registerLabel(): () => void;
}

export function useJokiMeter(options: JokiMeterOptions) {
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

  const settings = computed(() =>
    gaugeSettings<number>({
      min: options.min(),
      max: options.max(),
      format: options.format(),
      locale: options.locale(),
      pageLocale: pageLocale.value,
      getValueLabel: options.getValueLabel(),
    }),
  );

  const normalizedValue = computed<number>(() => finite(options.value(), settings.value.min));

  const percent = computed<number>(() => percentBetween(normalizedValue.value, settings.value.min, settings.value.max));

  const formatted = computed(() => formatGaugeValue(normalizedValue.value, settings.value));

  const labelledBy = computed<string | undefined>(() => {
    const explicit = options.explicitLabelledBy();
    if (explicit !== undefined) return explicit;
    // Vue SSR and initial hydration evaluate parent attributes before child `JokiMeterLabel` registers.
    if (!mounted.value) return options.explicitLabel() !== undefined ? undefined : labelId;
    return labels.value > 0 ? labelId : undefined;
  });

  const root = computed(() => ({
    role: "meter" as const,
    ...gaugeAria(normalizedValue.value, settings.value),
    "aria-labelledby": labelledBy.value,
  }));

  const rootStyle = computed<Record<string, string>>(() => ({
    [METER_PERCENT]: `${roundPercent(percent.value)}%`,
  }));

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
