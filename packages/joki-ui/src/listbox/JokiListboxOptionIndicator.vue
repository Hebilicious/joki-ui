<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { LISTBOX_OPTION } from "./listbox-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      selected: boolean;
      disabled: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    /** Keep the indicator mounted while its option is unselected, e.g. for CSS transitions. */
    readonly keepMounted?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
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
