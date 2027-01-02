<script setup lang="ts">
import { SELECT } from "./select-context.js";
import { useFamily } from "../shared/context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly index: number;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "div" },
);
const select = useFamily(SELECT, "JokiSelectOption", "JokiSelect");
</script>

<template>
  <component
    :is="props.as"
    :type="isTag(props.as, 'button') ? 'button' : undefined"
    v-bind="select.option(props.index)"
  >
    <slot />
  </component>
</template>
