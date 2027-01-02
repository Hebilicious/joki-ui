<script setup lang="ts" generic="Item extends SelectItemData">
import { computed, watch } from "vue";
import { useFieldControl } from "../field/field-context.js";
import type { PlacementOptions } from "../shared/placement.js";
import { useJokiListbox } from "./use-joki-listbox.js";
import { partElements, provideFamily } from "../shared/context.js";
import { useControllable } from "../shared/controllable.js";
import { SELECT, type SelectItemData } from "./select-context.js";

const props = withDefaults(
  defineProps<{
    /** The chosen value; every choice is reported through `update:modelValue`, even of the value already chosen. */
    readonly modelValue?: Item["value"] | null | undefined;
    /** Initial chosen value when uncontrolled. */
    readonly defaultValue?: Item["value"] | null | undefined;
    readonly items: readonly Item[];
    readonly searchable?: boolean;
    readonly disabled?: boolean;
    readonly placement?: PlacementOptions;
  }>(),
  { modelValue: undefined, defaultValue: undefined, searchable: false, disabled: false, placement: () => ({}) },
);
const emit = defineEmits<{ "update:modelValue": [value: Item["value"]]; openChange: [open: boolean] }>();

const selectedValue = useControllable<Item["value"] | null>({
  value: () => props.modelValue,
  defaultValue: () => props.defaultValue ?? null,
  onUpdate: (next) => {
    if (next !== null) emit("update:modelValue", next);
  },
  equals: () => false,
});

const field = useFieldControl();
const elements = partElements(field?.id);
const isDisabled = computed(() => props.disabled || (field?.disabled() ?? false));
const isChosen = (option: Item | undefined) =>
  option !== undefined && selectedValue.value.value !== null && option.value === selectedValue.value.value;
const listbox = useJokiListbox({
  trigger: elements.trigger,
  panel: elements.panel,
  present: elements.present,
  options: () => props.items,
  selected: () => props.items.findIndex(isChosen),
  onCommit: (index) => {
    if (isDisabled.value) return;
    const option = props.items[index];
    if (option !== undefined && !option.disabled) selectedValue.set(option.value);
  },
  searchable: () => props.searchable,
  disabled: () => isDisabled.value,
  placement: () => props.placement,
});
watch(
  () => listbox.isOpen,
  (open) => emit("openChange", open),
);
provideFamily(SELECT, {
  elements,
  isOpen: () => listbox.isOpen,
  close: () => listbox.close(),
  get trigger() {
    return { ...listbox.trigger, id: elements.triggerId };
  },
  get panel() {
    return { ...listbox.panel, id: elements.panelId };
  },
  get list() {
    return listbox.listbox;
  },
  get search() {
    return listbox.search;
  },
  option: (index) => listbox.option(index, isChosen(props.items[index])),
});
</script>

<template>
  <slot :open="listbox.isOpen" :value="selectedValue.value.value" />
</template>
