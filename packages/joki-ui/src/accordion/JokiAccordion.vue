<script setup lang="ts">
import { useId } from "vue";
import { provideFamily } from "../shared/context.js";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import { ACCORDION } from "./accordion-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

const props = withDefaults(
  defineProps<{
    /** Controlled set of open item values (`string[]` in both single and multiple modes). */
    readonly modelValue?: readonly string[] | undefined;
    /** Initial set of open item values when uncontrolled. */
    readonly defaultValue?: readonly string[] | undefined;
    readonly multiple?: boolean | undefined;
    readonly collapsible?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { modelValue: undefined, defaultValue: undefined, multiple: false, collapsible: true, disabled: false, as: "div" },
);
const emit = defineEmits<{
  "update:modelValue": [value: string[]];
  valueChange: [value: string[], details: CancelableChangeDetails];
}>();

const values = useControllable<readonly string[]>({
  value: () => props.modelValue,
  defaultValue: () => (props.defaultValue !== undefined ? [...props.defaultValue] : []),
  onBeforeChange: (next, details) => emit("valueChange", [...next], details),
  onUpdate: (next) => emit("update:modelValue", [...next]),
});
const name = `joki-accordion-${useId()}`;
const isOpen = (value: string) =>
  props.multiple ? values.value.value.includes(value) : values.value.value[0] === value;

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
    if (open) values.set(props.multiple ? [...values.value.value, value] : [value]);
    else values.set(values.value.value.filter((item) => item !== value));
  },
});
</script>

<template>
  <component :is="props.as" :data-disabled="props.disabled ? '' : undefined"><slot /></component>
</template>
