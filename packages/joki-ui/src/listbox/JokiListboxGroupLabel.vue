<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { LISTBOX_GROUP } from "./listbox-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const group = useFamily(LISTBOX_GROUP, "JokiListboxGroupLabel", "JokiListboxGroup");
</script>

<template>
  <component :is="props.as" :id="group.labelId">
    <slot />
  </component>
</template>
