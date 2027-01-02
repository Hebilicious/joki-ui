<script setup lang="ts">
import { useId } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { LISTBOX, LISTBOX_GROUP } from "./listbox-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
useFamily(LISTBOX, "JokiListboxGroup", "JokiListbox");
const group = provideFamily(LISTBOX_GROUP, { labelId: `joki-listbox-group-${useId()}` });
</script>

<template>
  <component :is="props.as" role="group" :aria-labelledby="group.labelId">
    <slot />
  </component>
</template>
