<script setup lang="ts">
import { useAttrs, useId, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import type { GaugeFormat } from "../shared/gauge.js";
import { METER } from "./meter-context.js";
import { useJokiMeter, type MeterLabelDetails } from "./use-joki-meter.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: number;
      percent: number;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly value: number;
    readonly min?: number | undefined;
    readonly max?: number | undefined;
    readonly format?: GaugeFormat | undefined;
    readonly locale?: string | undefined;
    readonly getValueLabel?: ((value: number, details: MeterLabelDetails) => string) | undefined;
  }>(),
  {
    as: "div",
    min: 0,
    max: 100,
    format: undefined,
    locale: undefined,
    getValueLabel: undefined,
  },
);

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");
const meter = useJokiMeter({
  id: `joki-meter-${useId()}`,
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

provideFamily(METER, meter);
</script>

<template>
  <component :is="props.as" ref="root" v-bind="meter.root" :style="meter.rootStyle">
    <slot :value="meter.value" :percent="meter.percent" />
  </component>
</template>
