<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { LISTBOX_GROUP } from "./listbox-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
const group = useFamily(LISTBOX_GROUP, "JokiListboxGroupLabel", "JokiListboxGroup");
</script>

<template>
  <component :is="props.as" :id="group.labelId">
    <slot />
  </component>
</template>
