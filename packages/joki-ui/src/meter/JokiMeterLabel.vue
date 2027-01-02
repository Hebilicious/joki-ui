<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { METER } from "./meter-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: number;
      percent: number;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "span" });
const meter = useFamily(METER, "JokiMeterLabel", "JokiMeter");
onBeforeUnmount(meter.registerLabel());
</script>

<template>
  <component :is="props.as" :id="meter.labelId">
    <slot :value="meter.value" :percent="meter.percent" />
  </component>
</template>
