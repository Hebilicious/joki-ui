<script setup lang="ts">
import { useTemplateRef } from "vue";
import {
  JokiTimeline,
  JokiTimelineConnector,
  JokiTimelineDescription,
  JokiTimelineItem,
  JokiTimelineMarker,
  JokiTimelineTime,
  JokiTimelineTitle,
  type TimelineStatus,
} from "../../../src/index.js";

export interface ControlledEvent {
  readonly value: string;
  readonly title: string;
  readonly time: string;
  readonly status: TimelineStatus;
}

const props = defineProps<{
  readonly events: readonly ControlledEvent[];
  readonly feed: boolean;
  readonly loop: boolean;
  readonly onReady?: (api: { readonly focus: (value?: string) => void }) => void;
}>();

const timelineRef = useTemplateRef<InstanceType<typeof JokiTimeline>>("timeline");
props.onReady?.({ focus: (value?: string) => timelineRef.value?.focus(value) });
</script>

<template>
  <div>
    <button type="button">Outside</button>
    <JokiTimeline ref="timeline" aria-label="Order history" :feed="props.feed" :loop="props.loop">
      <JokiTimelineItem
        v-for="event in props.events"
        :key="event.value"
        :value="event.value"
        :status="event.status"
        :data-value="event.value"
      >
        <JokiTimelineMarker />
        <JokiTimelineConnector />
        <JokiTimelineTitle>{{ event.title }}</JokiTimelineTitle>
        <JokiTimelineTime>{{ event.time }}</JokiTimelineTime>
        <JokiTimelineDescription>Event {{ event.value }}</JokiTimelineDescription>
      </JokiTimelineItem>
    </JokiTimeline>
  </div>
</template>
