<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { COMBOBOX_GROUP } from "./combobox-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const group = useFamily(COMBOBOX_GROUP, "JokiComboboxGroupLabel", "JokiComboboxGroup");
</script>

<template>
  <component :is="props.as" :id="group.labelId">
    <slot />
  </component>
</template>
