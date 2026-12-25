<script setup lang="ts">
import {
  computed,
  inject,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useAttrs,
  useTemplateRef,
  watch,
} from "vue";
import { useFamily } from "../shared/context.js";
import {
  SCROLL_AREA,
  SCROLL_AREA_SCROLLBAR,
  type ScrollAreaThumbState,
} from "./scroll-area-context.js";
import {
  axisOf,
  normalizeOrientation,
  type ScrollAreaOrientation,
} from "./scroll-area-geometry.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: ScrollAreaThumbState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly orientation?: ScrollAreaOrientation | undefined;
    readonly as?: string;
  }>(),
  {
    orientation: undefined,
    as: "div",
  },
);

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");
const scrollArea = useFamily(SCROLL_AREA, "JokiScrollAreaThumb", "JokiScrollArea");
const scrollbar = inject(SCROLL_AREA_SCROLLBAR, null);

const orientation = computed(() =>
  normalizeOrientation(props.orientation ?? scrollbar?.orientation()),
);
const axis = computed(() => axisOf(orientation.value));

const mounted = shallowRef(false);
let unbind: (() => void) | undefined;

function rebind(): void {
  unbind?.();
  unbind = undefined;
  if (mounted.value && root.value !== null) {
    unbind = scrollArea.bindThumb(root.value, axis.value);
  }
}

onMounted(() => {
  mounted.value = true;
  rebind();
});

watch(axis, () => {
  if (mounted.value) rebind();
});

onBeforeUnmount(() => {
  mounted.value = false;
  unbind?.();
  unbind = undefined;
});

const overflow = computed(() =>
  axis.value === "x" ? scrollArea.overflowX() : scrollArea.overflowY(),
);
const dragging = computed(() =>
  axis.value === "x" ? scrollArea.draggingX() : scrollArea.draggingY(),
);

const bindings = computed(() =>
  mergeProps(
    {
      "data-orientation": orientation.value,
      "data-dragging": dragging.value ? "" : undefined,
      style:
        axis.value === "y"
          ? {
              height: "var(--joki-scroll-area-thumb-height)",
              transform: "translate3d(0, var(--joki-scroll-area-thumb-offset, 0px), 0)",
              display: overflow.value ? undefined : "none",
            }
          : {
              width: "var(--joki-scroll-area-thumb-width)",
              transform: "translate3d(var(--joki-scroll-area-thumb-offset, 0px), 0, 0)",
              display: overflow.value ? undefined : "none",
            },
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" ref="root" v-bind="bindings">
    <slot :orientation="orientation" :dragging="dragging" />
  </component>
</template>
