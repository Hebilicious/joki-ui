<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { METER } from "./meter-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const meter = useFamily(METER, "JokiMeterIndicator", "JokiMeter");
</script>

<template>
  <component :is="props.as" :style="meter.indicatorStyle">
    <slot :value="meter.value" :percent="meter.percent" />
  </component>
</template>
