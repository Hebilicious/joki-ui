<script setup lang="ts">
import { computed, onBeforeUnmount, useSlots, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { TOAST_ITEM, TOAST_REGION } from "./toast-context.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });

const region = useFamily(TOAST_REGION, "JokiToastDescription", "JokiToastRegion");
const scope = useFamily(TOAST_ITEM, "JokiToastDescription", "JokiToastRegion");
const slots = useSlots();
const [element, vEl] = usePolymorphicElement();

const hasContent = computed(() => Boolean(slots.default) || scope.toast().description !== undefined);

watch(
  hasContent,
  (present) => {
    scope.hasDescription.value = present;
  },
  { immediate: true, flush: "sync" },
);

watch(
  element,
  (el) => {
    region.registerPartElement(scope.toast().id, "description", el);
  },
  { flush: "post" },
);

onBeforeUnmount(() => {
  scope.hasDescription.value = false;
  region.registerPartElement(scope.toast().id, "description", null);
});
</script>

<template>
  <component :is="props.as" v-if="hasContent" v-el :id="scope.descriptionId">
    <slot>{{ scope.toast().description }}</slot>
  </component>
</template>
