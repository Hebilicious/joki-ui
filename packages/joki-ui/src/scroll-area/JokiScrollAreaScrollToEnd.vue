<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { usePolymorphicElement, buildActionBindings, type PolymorphicAs } from "../shared/polymorphic.js";
import { SCROLL_AREA, type ScrollAreaScrollToEndState } from "./scroll-area-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: ScrollAreaScrollToEndState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly behavior?: "smooth" | "instant" | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    behavior: undefined,
    as: "button",
  },
);

const attrs = useAttrs();
const [root, vEl] = usePolymorphicElement();
const scrollArea = useFamily(SCROLL_AREA, "JokiScrollAreaScrollToEnd", "JokiScrollArea");

const visible = computed(() => scrollArea.endButtonShown());

function onPress(event: MouseEvent): void {
  if (root.value !== null && root.value.ownerDocument.activeElement === root.value) {
    scrollArea.focusViewport();
  }
  scrollArea.scrollToEnd({ behavior: props.behavior });
  event.preventDefault();
}

const bindings = computed(() =>
  buildActionBindings({
    as: props.as,
    element: root.value,
    attrs,
    extra: {
      "data-state": visible.value ? "visible" : "hidden",
      inert: visible.value ? undefined : "",
    },
    onPress,
  }),
);
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot :visible="visible" />
  </component>
</template>
