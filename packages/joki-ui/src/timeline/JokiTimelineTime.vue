<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { TIMELINE_ITEM } from "./timeline-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "time" });
const item = useFamily(TIMELINE_ITEM, "JokiTimelineTime", "JokiTimelineItem");
onBeforeUnmount(item.registerTime());
</script>

<template>
  <component :is="props.as" :id="item.timeId" :data-state="item.status()" :data-orientation="item.orientation()">
    <slot :status="item.status()" :orientation="item.orientation()" />
  </component>
</template>
