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
      text: string;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "span" });
const progress = useFamily(PROGRESS, "JokiProgressValue", "JokiProgress");
</script>

<!-- The progressbar announces its value via `aria-valuetext`; hiding the visible value keeps it from being read twice. -->
<template>
  <component :is="props.as" aria-hidden="true" :data-state="progress.state">
    <slot :value="progress.value" :percent="progress.percent" :state="progress.state" :text="progress.formatted">{{ progress.formatted }}</slot>
  </component>
</template>
