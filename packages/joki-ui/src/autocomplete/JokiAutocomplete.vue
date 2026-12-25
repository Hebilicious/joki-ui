<script setup lang="ts" generic="Item extends JokiAutocompleteItemData">
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import type { PlacementOptions } from "../shared/placement.js";
import {
  AUTOCOMPLETE,
  type AutocompleteFilter,
  type AutocompleteOpenChangeDetails,
  type AutocompleteQueryChangeDetails,
  type AutocompleteStatus,
  type AutocompleteSubmitDetails,
  type AutocompleteValueChangeDetails,
  type JokiAutocompleteItemData,
} from "./autocomplete-context.js";
import { useJokiAutocomplete } from "./use-joki-autocomplete.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly items: readonly Item[];
    readonly emptyItems?: readonly Item[] | undefined;
    readonly filter?: AutocompleteFilter<Item>;
    readonly inlineComplete?: boolean;
    readonly autoHighlight?: boolean;
    readonly openOnFocus?: boolean;
    readonly submitOnSelect?: boolean;
    readonly status?: AutocompleteStatus;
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
    defaultValue: undefined,
    emptyItems: undefined,
    filter: "contains",
    inlineComplete: false,
    autoHighlight: false,
    openOnFocus: false,
    submitOnSelect: false,
    status: "idle",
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
  "update:modelValue": [value: string];
  valueChange: [value: string, details: AutocompleteValueChangeDetails];
  queryChange: [query: string, details: AutocompleteQueryChangeDetails];
  openChange: [open: boolean, details: AutocompleteOpenChangeDetails];
  submit: [value: string, details: AutocompleteSubmitDetails];
  loadMore: [];
}>();

const field = useFieldControl();

const autocomplete = useJokiAutocomplete<Item>({
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  items: () => props.items,
  emptyItems: () => props.emptyItems,
  filter: () => props.filter,
  inlineComplete: () => props.inlineComplete,
  autoHighlight: () => props.autoHighlight,
  openOnFocus: () => props.openOnFocus,
  submitOnSelect: () => props.submitOnSelect,
  status: () => props.status,
  loop: () => props.loop,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name,
  form: () => props.form,
  placement: () => props.placement,
  field,
  onUpdateModelValue: (value) => emit("update:modelValue", value),
  onValueChange: (value, details) => emit("valueChange", value, details),
  onQueryChange: (query, details) => emit("queryChange", query, details),
  onOpenChange: (open, details) => emit("openChange", open, details),
  onSubmit: (value, details) => emit("submit", value, details),
  onLoadMore: () => emit("loadMore"),
});

provideFamily(AUTOCOMPLETE, {
  elements: autocomplete.elements,
  isOpen: autocomplete.isOpen,
  status: autocomplete.status,
  count: autocomplete.count,
  query: autocomplete.query,
  visibleItems: autocomplete.visibleItems,
  disabled: autocomplete.disabled,
  readonly: autocomplete.readonly,
  hasClearableContent: autocomplete.hasClearableContent,
  dismiss: autocomplete.dismiss,
  inputBindings: autocomplete.inputBindings,
  triggerBindings: autocomplete.triggerBindings,
  clearBindings: autocomplete.clearBindings,
  panelBindings: autocomplete.panelBindings,
  listBindings: autocomplete.listBindings,
  itemBindings: autocomplete.itemBindings,
});

defineExpose({
  focus: autocomplete.focus,
  getValue: autocomplete.getValue,
  setValue: autocomplete.setValue,
  clear: autocomplete.clear,
});
</script>

<template>
  <slot
    :open="autocomplete.isOpen()"
    :items="autocomplete.visibleItems()"
    :status="autocomplete.status()"
    :count="autocomplete.count()"
    :query="autocomplete.query()"
  />
</template>
