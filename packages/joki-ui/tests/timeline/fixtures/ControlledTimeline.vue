<script setup lang="ts">
import { useTemplateRef } from "vue";
import {
  JokiTimeline,
  JokiTimelineItem,
  JokiTimelineTitle,
  type TimelineStatus,
} from "../../../src/index.js";

export interface ControlledEvent {
  readonly value: string;
  readonly status: TimelineStatus;
}

const props = defineProps<{
  readonly events: readonly ControlledEvent[];
  readonly feed: boolean;
  readonly onReady?: (api: { readonly focus: (value?: string) => void }) => void;
}>();

const timelineRef = useTemplateRef<InstanceType<typeof JokiTimeline>>("timeline");
props.onReady?.({ focus: (value?: string) => timelineRef.value?.focus(value) });
</script>

<template>
  <div>
    <button type="button">Outside</button>
    <JokiTimeline ref="timeline" aria-label="Order history" :feed="props.feed">
      <JokiTimelineItem
        v-for="event in props.events"
        :key="event.value"
        :value="event.value"
        :status="event.status"
        :data-value="event.value"
      >
        <JokiTimelineTitle>{{ event.value }}</JokiTimelineTitle>
      </JokiTimelineItem>
    </JokiTimeline>
  </div>
</template>
