<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import { COMBOBOX } from "./combobox-context.js";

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
const combobox = useFamily(COMBOBOX, "JokiComboboxOption", "JokiCombobox");
</script>

<template>
  <component
    :is="props.as"
    :type="isTag(props.as, 'button') ? 'button' : undefined"
    v-bind="combobox.optionBindings(props.index)"
  >
    <slot />
  </component>
</template>
