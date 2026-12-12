<script setup lang="ts">
import { useId } from "vue";
import { provideFamily } from "../shared/context.js";
import { ACCORDION } from "./accordion-context.js";

const values = defineModel<string[]>({ default: () => [] });
const props = withDefaults(
  defineProps<{
    readonly multiple?: boolean;
    readonly collapsible?: boolean;
    readonly disabled?: boolean;
  }>(),
  { multiple: false, collapsible: true, disabled: false },
);
const name = `joki-accordion-${useId()}`;
const isOpen = (value: string) =>
  props.multiple ? values.value.includes(value) : values.value[0] === value;

provideFamily(ACCORDION, {
  get name() {
    return props.multiple ? undefined : name;
  },
  get disabled() {
    return props.disabled;
  },
  get locked() {
    return !props.multiple && !props.collapsible;
  },
  isOpen,
  setOpen(value, open) {
    // Native grouping also sends a toggle for the previous item, possibly after its replacement opened.
    if (open === isOpen(value)) return;
    if (open) values.value = props.multiple ? [...values.value, value] : [value];
    else values.value = values.value.filter((item) => item !== value);
  },
});
</script>

<template>
  <div :data-disabled="props.disabled ? '' : undefined"><slot /></div>
</template>
