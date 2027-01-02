<script setup lang="ts">
import { useId } from "vue";
import { provideFamily } from "../shared/context.js";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import { ACCORDION, type AccordionItemEntry } from "./accordion-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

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
const items = new Set<AccordionItemEntry>();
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
  registerItem(entry) {
    items.add(entry);
    return () => {
      items.delete(entry);
    };
  },
});

defineExpose({
  focus: () => {
    if (props.disabled) return;
    const triggers: HTMLElement[] = [];
    for (const entry of items) {
      if (entry.disabled()) continue;
      const trigger = entry.trigger();
      if (trigger !== null && trigger.isConnected) triggers.push(trigger);
    }
    triggers.sort((a, b) => {
      if (a === b) return 0;
      const pos = a.compareDocumentPosition(b);
      if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
      if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
      return 0;
    });
    triggers[0]?.focus();
  },
});
</script>

<template>
  <component :is="props.as" :data-disabled="props.disabled ? '' : undefined"><slot /></component>
</template>
