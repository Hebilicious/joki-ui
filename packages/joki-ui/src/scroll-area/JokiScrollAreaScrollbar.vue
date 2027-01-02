<script setup lang="ts">
import {
  computed,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  provide,
  useAttrs,
  useTemplateRef,
  watch,
} from "vue";
import { useFamily } from "../shared/context.js";
import {
  SCROLL_AREA,
  SCROLL_AREA_SCROLLBAR,
  type ScrollAreaScrollbarState,
} from "./scroll-area-context.js";
import {
  axisOf,
  normalizeOrientation,
  type ScrollAreaOrientation,
} from "./scroll-area-geometry.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: ScrollAreaScrollbarState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly orientation?: ScrollAreaOrientation | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    orientation: "vertical",
    as: "div",
  },
);

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");
const scrollArea = useFamily(SCROLL_AREA, "JokiScrollAreaScrollbar", "JokiScrollArea");

const orientation = computed(() => normalizeOrientation(props.orientation));
const axis = computed(() => axisOf(orientation.value));

provide(SCROLL_AREA_SCROLLBAR, {
  orientation: () => orientation.value,
});

let unbind: (() => void) | undefined;

function rebind(): void {
  unbind?.();
  unbind = undefined;
  if (root.value !== null) {
    unbind = scrollArea.bindScrollbar(root.value, axis.value);
  }
}

onMounted(rebind);

watch(axis, () => {
  if (root.value !== null) rebind();
});

onBeforeUnmount(() => {
  unbind?.();
  unbind = undefined;
});

const overflow = computed(() =>
  axis.value === "x" ? scrollArea.overflowX() : scrollArea.overflowY(),
);
const visible = computed(() =>
  axis.value === "x" ? scrollArea.visibleX() : scrollArea.visibleY(),
);
const scrolling = computed(() =>
  axis.value === "x" ? scrollArea.scrollingX() : scrollArea.scrollingY(),
);
const dragging = computed(() =>
  axis.value === "x" ? scrollArea.draggingX() : scrollArea.draggingY(),
);

const bindings = computed(() => {
  const isVertical = axis.value === "y";
  return mergeProps(
    {
      "aria-hidden": "true",
      "data-orientation": orientation.value,
      "data-state": visible.value ? "visible" : "hidden",
      "data-overflow-x": scrollArea.overflowX() ? "" : undefined,
      "data-overflow-y": scrollArea.overflowY() ? "" : undefined,
      "data-scrolling": scrolling.value ? "" : undefined,
      "data-hovering": scrollArea.hovering() ? "" : undefined,
      "data-dragging": dragging.value ? "" : undefined,
      style: {
        position: "absolute",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
        ...(isVertical
          ? {
              top: "0",
              bottom: "var(--joki-scroll-area-corner-height, 0px)",
              insetInlineEnd: "0",
            }
          : {
              bottom: "0",
              insetInlineStart: "0",
              insetInlineEnd: "var(--joki-scroll-area-corner-width, 0px)",
            }),
        display: overflow.value || scrollArea.type() === "always" ? undefined : "none",
        pointerEvents: visible.value ? undefined : "none",
      },
    },
    attrs,
  );
});
</script>

<template>
  <component :is="props.as" ref="root" v-bind="bindings">
    <slot
      :orientation="orientation"
      :visible="visible"
      :scrolling="scrolling"
      :hovering="scrollArea.hovering()"
      :dragging="dragging"
    />
  </component>
</template>
