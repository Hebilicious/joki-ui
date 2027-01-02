<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { buildActionBindings, usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { useCarouselPart, type CarouselController } from "./carousel-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly disabled: boolean }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly controller?: CarouselController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { controller: undefined, as: "button" },
);

const attrs = useAttrs();
const [element, vEl] = usePolymorphicElement();
const carousel = useCarouselPart(() => props.controller, "JokiCarouselPrevious");

const stepDisabled = computed(() => {
  const current = carousel.value;
  return current === null ? true : !current.canPrevious();
});

const bindings = computed(() => {
  const current = carousel.value;
  return buildActionBindings({
    as: props.as,
    element: element.value,
    disabled: stepDisabled.value,
    focusableWhenDisabled: true,
    attrs,
    extra: {
      "aria-controls": current?.contentId,
      "data-disabled": stepDisabled.value ? "" : undefined,
      hidden: current?.disabled() || undefined,
    },
    onPress: (event) => {
      carousel.value?.previous({ reason: "previous-press", event });
    },
  });
});
</script>

<template>
  <component :is="props.as" v-el v-bind="bindings">
    <slot :disabled="stepDisabled" />
  </component>
</template>
