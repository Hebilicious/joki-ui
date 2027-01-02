<script setup lang="ts" generic="Item extends ComboboxItemData">
import { useTemplateRef } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import type { CancelableChangeDetails } from "../shared/controllable.js";
import type { PlacementOptions } from "../shared/placement.js";
import {
  COMBOBOX,
  type ComboboxQueryChangeDetails,
  type ComboboxStatus,
  type ComboboxItemData,
} from "./combobox-context.js";
import { useJokiCombobox } from "./use-joki-combobox.js";

defineSlots<{
  default?: (props: {
      open: boolean;
      status: ComboboxStatus;
      count: number;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly modelValue?: Item["value"] | null | undefined;
    readonly defaultValue?: Item["value"] | null | undefined;
    readonly items: readonly Item[];
    readonly status?: ComboboxStatus | undefined;
    readonly itemToLabel?: ((value: Item["value"]) => string) | undefined;
    readonly autoHighlight?: boolean | undefined;
    readonly loop?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly required?: boolean | undefined;
    readonly name?: string | undefined;
    readonly placement?: PlacementOptions | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    status: "idle",
    itemToLabel: undefined,
    autoHighlight: false,
    loop: true,
    disabled: false,
    required: false,
    name: undefined,
    placement: () => ({}),
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: Item["value"] | null];
  valueChange: [value: Item["value"] | null, details: CancelableChangeDetails];
  queryChange: [query: string, details: ComboboxQueryChangeDetails];
  openChange: [open: boolean, details: CancelableChangeDetails];
  loadMore: [];
}>();

const field = useFieldControl();
const hiddenInput = useTemplateRef<HTMLInputElement>("hiddenInput");
const validationInput = useTemplateRef<HTMLInputElement>("validationInput");

const combobox = useJokiCombobox<Item>({
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  options: () => props.items,
  status: () => props.status,
  itemToLabel: () => props.itemToLabel,
  autoHighlight: () => props.autoHighlight,
  loop: () => props.loop,
  disabled: () => props.disabled,
  required: () => props.required,
  name: () => props.name,
  placement: () => props.placement,
  field,
  hiddenInput,
  validationInput,
  onValueChange: (value, details) => emit("valueChange", value, details),
  onUpdateModelValue: (value) => emit("update:modelValue", value),
  onQueryChange: (query, details) => emit("queryChange", query, details),
  onOpenChange: (open, details) => emit("openChange", open, details),
  onLoadMore: () => emit("loadMore"),
});

provideFamily(COMBOBOX, {
  elements: combobox.elements,
  isOpen: combobox.isOpen,
  status: combobox.status,
  count: combobox.count,
  query: combobox.query,
  disabled: combobox.disabled,
  hasClearableContent: combobox.hasClearableContent,
  dismiss: combobox.dismiss,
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
  <slot :open="combobox.isOpen()" :status="combobox.status()" :count="combobox.count()" />
  <input v-if="combobox.hasSubmissionInput()" ref="hiddenInput" v-bind="combobox.hiddenInputAttrs()" />
  <input v-if="combobox.hasValidationInput()" ref="validationInput" v-bind="combobox.validationInputAttrs()" />
</template>
