<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { METER } from "./meter-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "span" });
const meter = useFamily(METER, "JokiMeterLabel", "JokiMeter");
onBeforeUnmount(meter.registerLabel());
</script>

<template>
  <component :is="props.as" :id="meter.labelId">
    <slot :value="meter.value" :percent="meter.percent" />
  </component>
</template>
