<script setup lang="ts">
import { computed, onBeforeUnmount, useSlots, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { TOAST_ITEM, TOAST_REGION } from "./toast-context.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });

const region = useFamily(TOAST_REGION, "JokiToastTitle", "JokiToastRegion");
const scope = useFamily(TOAST_ITEM, "JokiToastTitle", "JokiToastRegion");
const slots = useSlots();
const [element, vEl] = usePolymorphicElement();

const hasContent = computed(() => Boolean(slots.default) || scope.toast().title !== undefined);

watch(
  hasContent,
  (present) => {
    scope.hasTitle.value = present;
  },
  { immediate: true, flush: "sync" },
);

watch(
  element,
  (el) => {
    region.registerPartElement(scope.toast().id, "title", el);
  },
  { flush: "post" },
);

onBeforeUnmount(() => {
  scope.hasTitle.value = false;
  region.registerPartElement(scope.toast().id, "title", null);
});
</script>

<template>
  <component :is="props.as" v-if="hasContent" v-el :id="scope.titleId">
    <slot>{{ scope.toast().title }}</slot>
  </component>
</template>
