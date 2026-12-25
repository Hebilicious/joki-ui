<script setup lang="ts">
import { computed, mergeProps, onMounted, shallowRef, useAttrs, useId, useTemplateRef } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { TIMELINE, TIMELINE_ITEM, type TimelineStatus } from "./timeline-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly value?: string | undefined;
    readonly status?: TimelineStatus | undefined;
    readonly as?: string;
  }>(),
  {
    value: undefined,
    status: undefined,
    as: "div",
  },
);

const attrs = useAttrs();
const timeline = useFamily(TIMELINE, "JokiTimelineItem", "JokiTimeline");
const element = useTemplateRef<HTMLElement>("element");

const id = useId();
const key = `joki-timeline-item-${id}`;
const titleId = `${key}-title`;
const timeId = `${key}-time`;
const descriptionId = `${key}-description`;

const mounted = shallowRef(false);
const titleCount = shallowRef(0);
const timeCount = shallowRef(0);
const descriptionCount = shallowRef(0);

function registerCounter(counter: { value: number }): () => void {
  counter.value += 1;
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    counter.value -= 1;
  };
}

onMounted(() => {
  mounted.value = true;
});

timeline.register({
  key,
  value: () => props.value,
  status: () => props.status,
  element,
});

provideFamily(TIMELINE_ITEM, {
  titleId,
  timeId,
  descriptionId,
  status: () => props.status,
  orientation: () => timeline.orientation(),
  registerTitle: () => registerCounter(titleCount),
  registerTime: () => registerCounter(timeCount),
  registerDescription: () => registerCounter(descriptionCount),
});

const HANDLED_ATTRS = ["onKeydown"] as const;

const labelledBy = computed<string | undefined>(() => {
  const explicitLabelledBy = attrs["aria-labelledby"];
  if (typeof explicitLabelledBy === "string" && explicitLabelledBy.length > 0) {
    return explicitLabelledBy;
  }
  const explicitLabel = attrs["aria-label"];
  if (typeof explicitLabel === "string" && explicitLabel.length > 0) return undefined;
  if (!mounted.value) return titleId;
  return titleCount.value > 0 ? titleId : undefined;
});

const describedBy = computed<string | undefined>(() => {
  if (!mounted.value) return undefined;
  const ids: string[] = [];
  if (timeCount.value > 0) ids.push(timeId);
  if (descriptionCount.value > 0) ids.push(descriptionId);
  return ids.length > 0 ? ids.join(" ") : undefined;
});

const itemAttrs = computed<Record<string, unknown>>(() => {
  const position = timeline.positionOf(key);
  return {
    role: timeline.feed() ? "article" : "listitem",
    tabindex: timeline.isTabStop(key) ? 0 : -1,
    "aria-current": props.status === "current" ? "step" : undefined,
    "aria-labelledby": labelledBy.value,
    "aria-describedby": describedBy.value,
    "aria-posinset": position !== undefined ? String(position) : undefined,
    "aria-setsize": position !== undefined ? String(timeline.size()) : undefined,
    "data-state": props.status,
    "data-orientation": timeline.orientation(),
    "data-first": timeline.isFirst(key) ? "" : undefined,
    "data-last": timeline.isLast(key) ? "" : undefined,
    onFocus: () => {
      timeline.remember(key);
    },
    onKeydown: (event: KeyboardEvent) => {
      callEventHandler(attrs.onKeydown, event);
      timeline.keydown(event, element.value);
    },
  };
});

defineExpose({ focus: () => element.value?.focus() });
</script>

<template>
  <component :is="props.as" ref="element" v-bind="mergeProps(itemAttrs, omitAttrs(attrs, HANDLED_ATTRS))">
    <slot :status="props.status" :orientation="timeline.orientation()" />
  </component>
</template>
