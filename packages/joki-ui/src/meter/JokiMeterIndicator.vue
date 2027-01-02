<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { METER } from "./meter-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: number;
      percent: number;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const meter = useFamily(METER, "JokiMeterIndicator", "JokiMeter");
</script>

<template>
  <component :is="props.as" :style="meter.indicatorStyle">
    <slot :value="meter.value" :percent="meter.percent" />
  </component>
</template>
