<script setup lang="ts">
import {
  computed,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  onScopeDispose,
  useAttrs,
  useId,
  useTemplateRef,
} from "vue";
import { useFamily } from "../shared/context.js";
import { CAROUSEL } from "./carousel-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: {
    readonly index: number;
    readonly active: boolean;
    readonly inView: boolean;
  }): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const attrs = useAttrs();
const carousel = useFamily(CAROUSEL, "JokiCarouselItem", "JokiCarousel");
const item = useTemplateRef<HTMLElement>("item");
const key = useId();

const unregister = carousel.registerItem(key);
onScopeDispose(unregister);

let unbind: (() => void) | undefined;

onMounted(() => {
  if (item.value !== null) {
    unbind = carousel.bindItem(item.value, key);
  }
});

onBeforeUnmount(() => {
  unbind?.();
  unbind = undefined;
});

const index = computed(() => carousel.itemIndex(key));
const active = computed(() => carousel.itemActive(key));
const inView = computed(() => carousel.itemInView(key));
const hidden = computed(() => carousel.itemHidden(key));

const itemStyle = computed(() => {
  if (carousel.disabled()) return undefined;
  return {
    flexShrink: "0",
    ...(carousel.slidesPerPage() === 1 ? { scrollSnapAlign: carousel.align() } : {}),
    ...(carousel.skipSnaps() ? {} : { scrollSnapStop: "always" }),
  };
});

const defaultAriaLabel = computed(() => {
  if (carousel.disabled()) return undefined;
  if (attrs["aria-label"] !== undefined || attrs["aria-labelledby"] !== undefined) return undefined;
  const currentIndex = index.value;
  const total = carousel.itemCount();
  return currentIndex >= 0 && total > 0 ? `${currentIndex + 1} of ${total}` : undefined;
});

const bindings = computed(() =>
  mergeProps(
    {
      id: carousel.itemId(key),
      role: carousel.disabled() ? undefined : "group",
      "aria-roledescription": carousel.disabled() ? undefined : "slide",
      "aria-label": defaultAriaLabel.value,
      "aria-hidden": hidden.value ? "true" : undefined,
      inert: hidden.value || undefined,
      "data-orientation": carousel.orientation(),
      "data-state": active.value ? "active" : "inactive",
      "data-in-view": inView.value ? "" : undefined,
      style: itemStyle.value,
    },
    attrs,
  ),
);
</script>

<template>
  <component :is="props.as" ref="item" v-bind="bindings">
    <slot :index="index" :active="active" :in-view="inView" />
  </component>
</template>
