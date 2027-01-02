<script setup lang="ts">
import { mergeProps, useAttrs, useId, useTemplateRef } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { LISTBOX, LISTBOX_OPTION, type RegisteredListboxOption } from "./listbox-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      selected: boolean;
      highlighted: boolean;
      disabled: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Value submitted and stored when this option is selected. */
    readonly value: string;
    /** Explicit typeahead text when the option's content is not plain text. */
    readonly label?: string | undefined;
    /** Prevents choosing this option; keyboard navigation and ranges skip it. */
    readonly disabled?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    label: undefined,
    disabled: false,
    as: "div",
  },
);

const attrs = useAttrs();
const optionEl = useTemplateRef<HTMLElement>("optionEl");
const listbox = useFamily(LISTBOX, "JokiListboxOption", "JokiListbox");

const entry: RegisteredListboxOption = {
  key: `joki-listbox-option-${useId()}`,
  value: () => props.value,
  label: () => props.label,
  disabled: () => props.disabled,
  el: optionEl,
};
listbox.registerOption(entry);

const selected = () => listbox.isSelected(props.value);
const highlighted = () => listbox.isHighlighted(props.value);
const disabled = () => listbox.disabled() || props.disabled;

provideFamily(LISTBOX_OPTION, { selected, disabled });
</script>

<template>
  <component :is="props.as" ref="optionEl" v-bind="mergeProps(listbox.optionAttrs(entry), attrs)">
    <slot :selected="selected()" :highlighted="highlighted()" :disabled="disabled()" />
  </component>
</template>
