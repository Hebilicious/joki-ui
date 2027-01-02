<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { METER } from "./meter-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: number;
      percent: number;
      text: string;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "span" });
const meter = useFamily(METER, "JokiMeterValue", "JokiMeter");
</script>

<!-- Chromium still exposes a meter's text alongside `aria-valuetext`; hiding the visible value avoids double reading. -->
<template>
  <component :is="props.as" aria-hidden="true">
    <slot :value="meter.value" :percent="meter.percent" :text="meter.formatted">{{ meter.formatted }}</slot>
  </component>
</template>
