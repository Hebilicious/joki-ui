<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { LISTBOX_OPTION } from "./listbox-context.js";

const props = withDefaults(
  defineProps<{
    /** Keep the indicator mounted while its option is unselected, e.g. for CSS transitions. */
    readonly keepMounted?: boolean;
    readonly as?: string;
  }>(),
  {
    keepMounted: false,
    as: "span",
  },
);

const option = useFamily(LISTBOX_OPTION, "JokiListboxOptionIndicator", "JokiListboxOption");
</script>

<template>
  <component
    :is="props.as"
    v-if="props.keepMounted || option.selected()"
    aria-hidden="true"
    :data-state="option.selected() ? 'checked' : 'unchecked'"
    :data-disabled="option.disabled() ? '' : undefined"
  >
    <slot :selected="option.selected()" :disabled="option.disabled()" />
  </component>
</template>
