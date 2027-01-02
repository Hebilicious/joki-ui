<script setup lang="ts">
import { computed, onBeforeUnmount, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";
import { INPUT_GROUP } from "./input-context.js";

defineSlots<{
  default?(): unknown;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const [element, vEl] = usePolymorphicElement();
const group = useFamily(INPUT_GROUP, "JokiInputClear", "JokiInputGroup");

const unregister = group.registerClear();
onBeforeUnmount(unregister);

const bindings = computed(() =>
  buildActionBindings({
    as: props.as,
    element: element.value,
    attrs,
    extra: { ...group.dataAttrs() },
    onPress: (event) => {
      group.clear(event);
    },
  }),
);
</script>

<template>
  <component :is="props.as" v-el v-if="group.canClear()" v-bind="bindings">
    <slot />
  </component>
</template>
