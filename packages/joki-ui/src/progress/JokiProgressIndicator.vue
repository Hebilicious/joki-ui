<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { PROGRESS } from "./progress-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { ProgressState } from "./use-joki-progress.js";

defineSlots<{
  default?: (props: {
      value: number | null;
      percent: number | null;
      state: ProgressState;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const progress = useFamily(PROGRESS, "JokiProgressIndicator", "JokiProgress");
</script>

<template>
  <component :is="props.as" :data-state="progress.state" :style="progress.indicatorStyle">
    <slot :value="progress.value" :percent="progress.percent" :state="progress.state" />
  </component>
</template>
