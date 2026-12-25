<script setup lang="ts">
import { onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { TIMELINE_ITEM } from "./timeline-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const item = useFamily(TIMELINE_ITEM, "JokiTimelineDescription", "JokiTimelineItem");
onBeforeUnmount(item.registerDescription());
</script>

<template>
  <component :is="props.as" :id="item.descriptionId" :data-state="item.status()" :data-orientation="item.orientation()">
    <slot :status="item.status()" :orientation="item.orientation()" />
  </component>
</template>
