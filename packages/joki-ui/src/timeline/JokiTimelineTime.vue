<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { TIMELINE_ITEM } from "./timeline-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { TimelineOrientation, TimelineStatus } from "./timeline-context.js";

defineSlots<{
  default?: (props: {
      status: TimelineStatus | undefined;
      orientation: TimelineOrientation;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "time" });
const item = useFamily(TIMELINE_ITEM, "JokiTimelineTime", "JokiTimelineItem");
item.registerTime();
</script>

<template>
  <component :is="props.as" :id="item.timeId" :data-state="item.status()" :data-orientation="item.orientation()">
    <slot :status="item.status()" :orientation="item.orientation()" />
  </component>
</template>
