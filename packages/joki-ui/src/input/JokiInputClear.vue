<script setup lang="ts">
import { computed, onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { INPUT_GROUP } from "./input-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const group = useFamily(INPUT_GROUP, "JokiInputClear", "JokiInputGroup");

const unregister = group.registerClear();
onBeforeUnmount(unregister);

function onClick(event: MouseEvent): void {
  if (event.defaultPrevented) return;
  group.clear(event);
}

const bindings = computed(() => ({
  ...group.dataAttrs(),
  onClick,
}));
</script>

<template>
  <component
    :is="props.as"
    v-if="group.canClear()"
    :type="props.as === 'button' ? 'button' : undefined"
    v-bind="bindings"
  >
    <slot />
  </component>
</template>
