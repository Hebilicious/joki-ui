<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { PROGRESS } from "./progress-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "span" });
const progress = useFamily(PROGRESS, "JokiProgressLabel", "JokiProgress");
onBeforeUnmount(progress.registerLabel());
</script>

<template>
  <component :is="props.as" :id="progress.labelId" :data-state="progress.state">
    <slot :value="progress.value" :percent="progress.percent" :state="progress.state" />
  </component>
</template>
