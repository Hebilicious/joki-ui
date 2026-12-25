<script setup lang="ts">
import { useAttrs, useId, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import type { GaugeFormat, GaugeLabelDetails } from "../shared/gauge.js";
import { PROGRESS } from "./progress-context.js";
import { useJokiProgress } from "./use-joki-progress.js";

const props = withDefaults(
  defineProps<{
    /** The element to render. */
    readonly as?: string;
    /** How far the task has come, between `min` and `max`. `null` or omitted means indeterminate. */
    readonly value?: number | null | undefined;
    /** The lowest value. */
    readonly min?: number | undefined;
    /** The highest value. */
    readonly max?: number | undefined;
    /** How the value formats for screen readers and `JokiProgressValue`. */
    readonly format?: GaugeFormat | undefined;
    /** Locale used to format the value. */
    readonly locale?: string | undefined;
    /** Custom accessible text (`aria-valuetext`) for the value. */
    readonly getValueLabel?: ((value: number | null, details: GaugeLabelDetails<number | null>) => string) | undefined;
  }>(),
  {
    as: "div",
    value: null,
    min: 0,
    max: 100,
    format: undefined,
    locale: undefined,
    getValueLabel: undefined,
  },
);

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");
const progress = useJokiProgress({
  id: `joki-progress-${useId()}`,
  root,
  value: () => props.value,
  min: () => props.min,
  max: () => props.max,
  format: () => props.format,
  locale: () => props.locale,
  getValueLabel: () => props.getValueLabel,
  explicitLabel: () => {
    const label = attrs["aria-label"];
    return typeof label === "string" && label.length > 0 ? label : undefined;
  },
  explicitLabelledBy: () => {
    const labelledBy = attrs["aria-labelledby"];
    return typeof labelledBy === "string" && labelledBy.length > 0 ? labelledBy : undefined;
  },
});

provideFamily(PROGRESS, progress);
</script>

<template>
  <component :is="props.as" ref="root" v-bind="progress.root" :style="progress.rootStyle">
    <slot :value="progress.value" :percent="progress.percent" :state="progress.state" />
  </component>
</template>
