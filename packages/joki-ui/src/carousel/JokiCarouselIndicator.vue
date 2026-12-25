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
  watch,
} from "vue";
import { useFamily } from "../shared/context.js";
import { CAROUSEL, readControllerFamily, type CarouselController } from "./carousel-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: { readonly page: number; readonly selected: boolean }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly page?: number | undefined;
    readonly controller?: CarouselController | undefined;
    readonly as?: string;
  }>(),
  { page: undefined, controller: undefined, as: "button" },
);

const attrs = useAttrs();
const injected =
  props.controller === undefined
    ? useFamily(CAROUSEL, "JokiCarouselIndicator", "JokiCarousel")
    : null;
const carousel = computed(() => readControllerFamily(props.controller) ?? injected);
const indicator = useTemplateRef<HTMLElement>("indicator");
const key = useId();

let unregister: (() => void) | undefined;
let unbind: (() => void) | undefined;
let mounted = false;

watch(
  carousel,
  (current) => {
    unbind?.();
    unbind = undefined;
    unregister?.();
    unregister = undefined;
    if (current === null) return;
    unregister = current.registerIndicator(key, () => props.page);
    if (mounted && indicator.value !== null) {
      unbind = current.bindIndicator(indicator.value, key);
    }
  },
  { immediate: true },
);

onMounted(() => {
  mounted = true;
  const current = carousel.value;
  if (current !== null && indicator.value !== null) {
    unbind = current.bindIndicator(indicator.value, key);
  }
});

onBeforeUnmount(() => {
  unbind?.();
  unbind = undefined;
});

onScopeDispose(() => {
  unregister?.();
  unregister = undefined;
});

const resolvedPage = computed(() => carousel.value?.indicatorPage(key) ?? props.page ?? 0);
const selected = computed(() => {
  const current = carousel.value;
  return current !== null && resolvedPage.value > 0 && resolvedPage.value === current.page();
});

const bindings = computed(() => {
  const current = carousel.value;
  return mergeProps(
    {
      id: current?.indicatorId(key),
      role: "tab",
      type: props.as === "button" ? "button" : undefined,
      tabindex: current?.indicatorTabIndex(key) ?? -1,
      "aria-selected": String(selected.value),
      "aria-controls": current?.indicatorControls(key),
      "data-state": selected.value ? "active" : "inactive",
      hidden: current?.indicatorHidden(key) || undefined,
      onClick: (event: MouseEvent) => {
        if (event.defaultPrevented) return;
        carousel.value?.pressIndicator(indicator.value, key, event);
      },
    },
    attrs,
  );
});
</script>

<template>
  <component :is="props.as" ref="indicator" v-bind="bindings">
    <slot :page="resolvedPage" :selected="selected" />
  </component>
</template>
