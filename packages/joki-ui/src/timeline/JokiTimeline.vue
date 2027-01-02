<script setup lang="ts">
import { mergeProps, useAttrs } from "vue";
import { provideFamily } from "../shared/context.js";
import { TIMELINE, type TimelineOrientation } from "./timeline-context.js";
import { useJokiTimeline } from "./use-joki-timeline.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      orientation: TimelineOrientation;
      feed: boolean;
      busy: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly orientation?: TimelineOrientation | undefined;
    readonly loop?: boolean | undefined;
    readonly feed?: boolean | undefined;
    readonly busy?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    orientation: "vertical",
    loop: true,
    feed: false,
    busy: false,
    as: "div",
  },
);

const attrs = useAttrs();
const [root, vEl] = usePolymorphicElement();

const timeline = useJokiTimeline({
  root,
  orientation: () => props.orientation,
  loop: () => props.loop,
  feed: () => props.feed,
  busy: () => props.busy,
});

provideFamily(TIMELINE, timeline.family);

defineExpose({ focus: (value?: string) => timeline.focus(value) });
</script>

<template>
  <component :is="props.as" v-el v-bind="mergeProps(timeline.root, attrs)">
    <slot :orientation="timeline.orientation()" :feed="props.feed" :busy="props.busy" />
  </component>
</template>
