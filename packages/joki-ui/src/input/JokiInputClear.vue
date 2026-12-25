<script setup lang="ts">
import { onBeforeUnmount } from "vue";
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
</script>

<template>
  <component
    :is="props.as"
    v-if="group.canClear()"
    :type="props.as === 'button' ? 'button' : undefined"
    v-bind="group.dataAttrs()"
    @click="onClick"
  >
    <slot />
  </component>
</template>
