<script setup lang="ts">
import { useId } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { COMBOBOX, COMBOBOX_GROUP } from "./combobox-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "div" });
useFamily(COMBOBOX, "JokiComboboxGroup", "JokiCombobox");
const group = provideFamily(COMBOBOX_GROUP, { labelId: `joki-combobox-group-${useId()}` });
</script>

<template>
  <component :is="props.as" role="group" :aria-labelledby="group.labelId">
    <slot />
  </component>
</template>
