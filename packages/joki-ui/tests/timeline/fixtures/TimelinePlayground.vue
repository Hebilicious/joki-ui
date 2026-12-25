<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import {
  JokiTimeline,
  JokiTimelineConnector,
  JokiTimelineDescription,
  JokiTimelineItem,
  JokiTimelineMarker,
  JokiTimelineTime,
  JokiTimelineTitle,
  type TimelineOrientation,
  type TimelineStatus,
} from "../../../src/index.js";

export interface TimelineEventData {
  readonly value: string;
  readonly title: string;
  readonly dateTime: string;
  readonly time: string;
  readonly description?: string;
  readonly status?: TimelineStatus;
  readonly link?: { readonly label: string; readonly href: string };
}

const INITIAL_EVENTS: readonly TimelineEventData[] = [
  {
    value: "placed",
    title: "Order placed",
    dateTime: "2026-11-01",
    time: "Nov 1",
    description: "We received your order.",
    status: "complete",
  },
  {
    value: "packed",
    title: "Packed",
    dateTime: "2026-11-02",
    time: "Nov 2",
    description: "Your items left the shelf.",
    status: "complete",
  },
  {
    value: "shipped",
    title: "Shipped",
    dateTime: "2026-11-03",
    time: "Nov 3",
    description: "On its way with the carrier.",
    status: "current",
    link: { label: "Track package", href: "#track" },
  },
  {
    value: "delivered",
    title: "Delivered",
    dateTime: "2026-11-05",
    time: "Nov 5",
    description: "Expected by Thursday.",
    status: "upcoming",
  },
];

const ADDED_EVENT: TimelineEventData = {
  value: "confirmed",
  title: "Payment confirmed",
  dateTime: "2026-10-31",
  time: "Oct 31",
  description: "Your card was charged.",
  status: "complete",
};

const props = withDefaults(
  defineProps<{
    readonly orientation?: TimelineOrientation;
    readonly loop?: boolean;
    readonly feed?: boolean;
    readonly busy?: boolean;
    readonly initialEvents?: readonly TimelineEventData[] | undefined;
    readonly omitTitles?: boolean;
  }>(),
  {
    orientation: "vertical",
    loop: true,
    feed: false,
    busy: false,
    initialEvents: undefined,
    omitTitles: false,
  },
);

const events = ref<readonly TimelineEventData[]>([...(props.initialEvents ?? INITIAL_EVENTS)]);
const timelineRef = useTemplateRef<InstanceType<typeof JokiTimeline>>("timeline");

function addEvent(): void {
  events.value = [ADDED_EVENT, ...events.value];
}

function reverseEvents(): void {
  events.value = [...events.value].reverse();
}

function advanceStatus(): void {
  const next = events.value.findIndex((event) => event.status === "current") + 1;
  events.value = events.value.map((event, index) => ({
    ...event,
    status: index < next ? "complete" : index === next ? "current" : "upcoming",
  }));
}

function removeShipped(): void {
  events.value = events.value.filter((event) => event.value !== "shipped");
}

function focusShipped(): void {
  timelineRef.value?.focus("shipped");
}

function focusTabStop(): void {
  timelineRef.value?.focus();
}
</script>

<template>
  <div>
    <button type="button">Before</button>
    <JokiTimeline
      ref="timeline"
      aria-label="Order history"
      :orientation="props.orientation"
      :loop="props.loop"
      :feed="props.feed"
      :busy="props.busy"
    >
      <JokiTimelineItem
        v-for="event in events"
        :key="event.value"
        :value="event.value"
        :status="event.status"
      >
        <JokiTimelineMarker data-part="marker" />
        <JokiTimelineConnector data-part="connector" />
        <JokiTimelineTitle v-if="!props.omitTitles" data-part="title">{{ event.title }}</JokiTimelineTitle>
        <JokiTimelineTime data-part="time" :datetime="event.dateTime">{{ event.time }}</JokiTimelineTime>
        <JokiTimelineDescription v-if="event.description !== undefined" data-part="description">
          {{ event.description }}
        </JokiTimelineDescription>
        <a v-if="event.link" :href="event.link.href">{{ event.link.label }}</a>
      </JokiTimelineItem>
    </JokiTimeline>
    <button type="button">After</button>
    <button type="button" @click="addEvent">Add Event</button>
    <button type="button" @click="reverseEvents">Reverse</button>
    <button type="button" @click="focusShipped">Focus Current</button>
    <button type="button" @click="focusTabStop">Focus Tab Stop</button>
    <button type="button" @click="advanceStatus">Advance</button>
    <button type="button" @click="removeShipped">Remove Shipped</button>
  </div>
</template>
