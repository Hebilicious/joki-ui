<script setup lang="ts" generic="Item extends JokiComboboxItem">
import { useTemplateRef } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import type { PlacementOptions } from "../shared/placement.js";
import {
  COMBOBOX,
  type ComboboxAutoHighlight,
  type ComboboxQueryChangeDetails,
  type ComboboxStatus,
  type JokiComboboxItem,
} from "./combobox-context.js";
import { useJokiCombobox } from "./use-joki-combobox.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: Item["value"] | null | undefined;
    readonly query?: string | undefined;
    readonly options: readonly Item[];
    readonly status?: ComboboxStatus;
    readonly selectedLabel?: string | undefined;
    readonly itemToValue?: ((value: Item["value"]) => string) | undefined;
    readonly itemToLabel?: ((value: Item["value"]) => string) | undefined;
    readonly autoHighlight?: ComboboxAutoHighlight;
    readonly loop?: boolean;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly placement?: PlacementOptions;
  }>(),
  {
    modelValue: undefined,
    query: undefined,
    status: "idle",
    selectedLabel: undefined,
    itemToValue: undefined,
    itemToLabel: undefined,
    autoHighlight: false,
    loop: true,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    form: undefined,
    placement: () => ({}),
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: Item["value"] | null];
  "update:query": [query: string];
  queryChange: [query: string, details: ComboboxQueryChangeDetails];
  openChange: [open: boolean];
  loadMore: [];
}>();

const field = useFieldControl();
const hiddenInput = useTemplateRef<HTMLInputElement>("hiddenInput");

const combobox = useJokiCombobox<Item>({
  modelValue: () => props.modelValue,
  query: () => props.query,
  options: () => props.options,
  status: () => props.status,
  selectedLabel: () => props.selectedLabel,
  itemToValue: () => props.itemToValue,
  itemToLabel: () => props.itemToLabel,
  autoHighlight: () => props.autoHighlight,
  loop: () => props.loop,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name,
  form: () => props.form,
  placement: () => props.placement,
  field,
  hiddenInput,
  onUpdateModelValue: (value) => emit("update:modelValue", value),
  onUpdateQuery: (query) => emit("update:query", query),
  onQueryChange: (query, details) => emit("queryChange", query, details),
  onOpenChange: (open) => emit("openChange", open),
  onLoadMore: () => emit("loadMore"),
});

provideFamily(COMBOBOX, {
  elements: combobox.elements,
  isOpen: combobox.isOpen,
  status: combobox.status,
  count: combobox.count,
  query: combobox.query,
  disabled: combobox.disabled,
  readonly: combobox.readonly,
  hasClearableContent: combobox.hasClearableContent,
  dismiss: combobox.dismiss,
  bindScrollLoadMore: combobox.bindScrollLoadMore,
  inputBindings: combobox.inputBindings,
  triggerBindings: combobox.triggerBindings,
  clearBindings: combobox.clearBindings,
  panelBindings: combobox.panelBindings,
  listBindings: combobox.listBindings,
  optionBindings: combobox.optionBindings,
});

defineExpose({
  focus: combobox.focus,
});
</script>

<template>
  <slot
    :open="combobox.isOpen()"
    :status="combobox.status()"
    :count="combobox.count()"
    :query="combobox.query()"
    :selected-label="combobox.selectedLabel()"
    :disabled="combobox.disabled()"
    :readonly="combobox.readonly()"
  />
  <input v-if="combobox.hasFormInput()" ref="hiddenInput" v-bind="combobox.hiddenInputAttrs()" />
</template>
