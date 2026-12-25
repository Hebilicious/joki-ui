<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { COMBOBOX_GROUP } from "./combobox-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const group = useFamily(COMBOBOX_GROUP, "JokiComboboxGroupLabel", "JokiComboboxGroup");
</script>

<template>
  <component :is="props.as" :id="group.labelId">
    <slot />
  </component>
</template>
