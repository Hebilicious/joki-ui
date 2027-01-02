<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import {
  bindIndicator,
  directionBetween,
  type BoundIndicator,
  type IndicatorBox,
  type SegmentedControlDirection,
} from "./indicator-layout.js";
import { SEGMENTED_CONTROL } from "./segmented-control-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { SegmentedControlOrientation } from "./indicator-layout.js";

defineSlots<{
  default?: (props: {
      value: string | null;
      orientation: SegmentedControlOrientation;
      direction: SegmentedControlDirection;
      visible: boolean;
  }) => any;
}>();

const INDICATOR_PROPS = ["left", "right", "top", "bottom", "width", "height"] as const;

const props = withDefaults(
  defineProps<{
    /** Whether the indicator follows the hovered item and returns to the checked item on pointer leave. */
    readonly followHover?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { followHover: false, as: "span" },
);

const segmented = useFamily(SEGMENTED_CONTROL, "JokiSegmentedControlIndicator", "JokiSegmentedControl");
const indicator = useTemplateRef<HTMLElement>("indicator");
const visible = shallowRef(false);
const direction = shallowRef<SegmentedControlDirection>("none");

let bound: BoundIndicator | undefined;

function writeBox(el: HTMLElement, box: IndicatorBox | undefined): void {
  for (const name of INDICATOR_PROPS) {
    if (box !== undefined) {
      el.style.setProperty(`--joki-segmented-control-indicator-${name}`, `${box[name]}px`);
    } else {
      el.style.removeProperty(`--joki-segmented-control-indicator-${name}`);
    }
  }
  visible.value = box !== undefined;
}

onMounted(() => {
  const el = indicator.value;
  if (el === null) return;

  bound = bindIndicator({
    list: () => segmented.rootEl.value ?? el.parentElement,
    active: () => {
      const current = segmented.value();
      return current === null ? undefined : (segmented.controlOf(current) ?? undefined);
    },
    followHover: () => props.followHover,
    write: (box) => writeBox(el, box),
  });
});

watch(
  segmented.value,
  (next, prev) => {
    const el = indicator.value;
    if (el === null || bound === undefined) return;
    const prevRect = prev === null || prev === undefined ? undefined : segmented.controlOf(prev)?.getBoundingClientRect();
    const nextRect = next === null ? undefined : segmented.controlOf(next)?.getBoundingClientRect();
    const nextDirection = directionBetween(prevRect, nextRect, segmented.orientation());
    el.setAttribute("data-activation-direction", nextDirection);
    direction.value = nextDirection;
    bound.remeasure();
  },
  { flush: "sync" },
);

watch([() => props.followHover, segmented.orientation], () => {
  bound?.remeasure();
});

onBeforeUnmount(() => {
  bound?.dispose();
  bound = undefined;
});
</script>

<template>
  <component
    :is="props.as"
    ref="indicator"
    role="presentation"
    aria-hidden="true"
    :data-state="visible ? 'visible' : 'hidden'"
    :data-orientation="segmented.orientation()"
    :data-activation-direction="direction"
  >
    <slot
      :value="segmented.value()"
      :orientation="segmented.orientation()"
      :direction="direction"
      :visible="visible"
    />
  </component>
</template>
