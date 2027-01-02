<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { COMBOBOX } from "./combobox-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const combobox = useFamily(COMBOBOX, "JokiComboboxList", "JokiCombobox");
</script>

<template>
  <component :is="props.as" v-bind="combobox.listBindings()">
    <slot />
  </component>
</template>
