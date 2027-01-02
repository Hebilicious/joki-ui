<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { usePresence } from "../shared/presence.js";
import { CHECKBOX } from "./checkbox-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { CheckedState } from "../shared/toggle-control.js";

defineSlots<{
  default?: (props: {
      checked: CheckedState;
      indeterminate: boolean;
      disabled: boolean;
      readonly: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    /** Keeps the indicator in the DOM while unchecked, with `data-state="unchecked"`. */
    readonly keepMounted?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { keepMounted: false, as: "span" },
);

const checkbox = useFamily(CHECKBOX, "JokiCheckboxIndicator", "JokiCheckbox");
const indicator = useTemplateRef<HTMLElement>("indicator");
const presence = usePresence({
  open: () => checkbox.checked.value !== false,
  element: indicator,
  closedDataState: "unchecked",
  openDataState: null,
});
</script>

<template>
  <component
    :is="props.as"
    v-if="props.keepMounted || presence.present.value"
    ref="indicator"
    aria-hidden="true"
    v-bind="checkbox.dataAttrs.value"
  >
    <slot
      :checked="checkbox.checked.value"
      :indeterminate="checkbox.indeterminate.value"
      :disabled="checkbox.disabled.value"
      :readonly="checkbox.readonly.value"
    />
  </component>
</template>
