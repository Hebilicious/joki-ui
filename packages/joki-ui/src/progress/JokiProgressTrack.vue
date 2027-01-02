<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { PROGRESS } from "./progress-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const progress = useFamily(PROGRESS, "JokiProgressTrack", "JokiProgress");
</script>

<template>
  <component :is="props.as" :data-state="progress.state">
    <slot :value="progress.value" :percent="progress.percent" :state="progress.state" />
  </component>
</template>
