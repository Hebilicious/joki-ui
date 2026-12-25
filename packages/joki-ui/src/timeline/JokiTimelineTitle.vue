<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { TIMELINE_ITEM } from "./timeline-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const item = useFamily(TIMELINE_ITEM, "JokiTimelineTitle", "JokiTimelineItem");
onBeforeUnmount(item.registerTitle());
</script>

<template>
  <component :is="props.as" :id="item.titleId" :data-state="item.status()" :data-orientation="item.orientation()">
    <slot :status="item.status()" :orientation="item.orientation()" />
  </component>
</template>
