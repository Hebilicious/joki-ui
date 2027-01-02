<script setup lang="ts" generic="Item extends SelectItemData">
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { partElements, provideFamily } from "../shared/context.js";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import {
  HIDDEN_INPUT_STYLE,
  dispatchNativeChange,
  ownerForm,
  watchFieldsetDisabled,
  watchFormReset,
  type FormResetWatcher,
} from "../shared/form.js";
import type { PlacementOptions } from "../shared/placement.js";
import { SELECT, type SelectItemData } from "./select-context.js";
import { useJokiListbox } from "./use-joki-listbox.js";

defineSlots<{
  default?: (props: {
      open: boolean;
      value: Item["value"] | null;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    /** The chosen value; every choice is reported through `update:modelValue`, even of the value already chosen. */
    readonly modelValue?: Item["value"] | null | undefined;
    /** Initial chosen value when uncontrolled, and the reset target inside a form. */
    readonly defaultValue?: Item["value"] | null | undefined;
    readonly items: readonly Item[];
    readonly searchable?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
    readonly required?: boolean | undefined;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly itemToString?: ((value: Item["value"]) => string) | undefined;
    readonly placement?: PlacementOptions | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    searchable: false,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    form: undefined,
    itemToString: undefined,
    placement: () => ({}),
  },
);
const emit = defineEmits<{
  "update:modelValue": [value: Item["value"] | null];
  valueChange: [value: Item["value"] | null, details: CancelableChangeDetails];
  openChange: [open: boolean, details: CancelableChangeDetails];
}>();

function assertNonNullishItems(items: readonly Item[]): void {
  for (const item of items) {
    if (item.value === null || item.value === undefined) {
      throw new RangeError("<JokiSelect> item values must be non-nullish (null represents an empty selection).");
    }
  }
}

assertNonNullishItems(props.items);
watch(() => props.items, assertNonNullishItems, { flush: "sync" });

const selectedValue = useControllable<Item["value"] | null>({
  value: () => props.modelValue,
  defaultValue: () => props.defaultValue ?? null,
  onBeforeChange: (next, details) => emit("valueChange", next, details),
  onUpdate: (next) => {
    emit("update:modelValue", next);
  },
  equals: () => false,
});

const initialControlledValue = props.modelValue !== undefined ? selectedValue.value.value : null;

const field = useFieldControl();
const elements = partElements(field?.id);
const hiddenInput = useTemplateRef<HTMLInputElement>("hiddenInput");
const validationInput = useTemplateRef<HTMLInputElement>("validationInput");
const fieldsetDisabled = shallowRef(false);

const isDisabled = computed(() => props.disabled || (field?.disabled() ?? false) || fieldsetDisabled.value);
const isRequired = computed(() => props.required);
const fieldName = computed(() => props.name ?? field?.name());
const hasSelection = computed(
  () => selectedValue.value.value !== null && selectedValue.value.value !== undefined,
);
const serializedValue = computed(() => {
  const current = selectedValue.value.value;
  if (current === null || current === undefined) return "";
  return props.itemToString !== undefined ? props.itemToString(current) : String(current);
});

const hasSubmissionInput = computed(() => fieldName.value !== undefined);
const hiddenInputAttrs = computed(() => ({
  type: "hidden" as const,
  name: fieldName.value,
  value: serializedValue.value,
  form: props.form,
  disabled: isDisabled.value || !hasSelection.value ? true : undefined,
}));

const validationInputAttrs = computed(() => ({
  type: "checkbox" as const,
  checked: hasSelection.value,
  required: true,
  disabled: isDisabled.value ? true : undefined,
  form: props.form,
  tabindex: -1,
  "aria-hidden": "true" as const,
  style: HIDDEN_INPUT_STYLE,
  onFocus: () => {
    elements.trigger()?.focus();
  },
}));

function syncValidationInput(): void {
  const proxy = validationInput.value;
  if (proxy !== null) {
    proxy.checked = hasSelection.value;
  }
}

const isChosen = (option: Item | undefined) =>
  option !== undefined &&
  selectedValue.value.value !== null &&
  Object.is(option.value, selectedValue.value.value);

const listbox = useJokiListbox({
  trigger: elements.trigger,
  panel: elements.panel,
  present: elements.present,
  options: () => props.items,
  selected: () => props.items.findIndex(isChosen),
  onCommit: (index) => {
    if (isDisabled.value || props.readonly) return;
    const option = props.items[index];
    if (option === undefined || option.disabled) return;
    resetWatcher?.invalidate();
    if (!selectedValue.set(option.value)) return;
    syncValidationInput();
    dispatchNativeChange(
      () => hiddenInput.value ?? validationInput.value,
      () => Object.is(selectedValue.value.value, option.value),
    );
    field?.checkValidity();
  },
  onOpenChange: (open, details) => emit("openChange", open, details),
  searchable: () => props.searchable,
  disabled: () => isDisabled.value,
  readonly: () => props.readonly,
  required: () => isRequired.value,
  placement: () => props.placement,
});

watch([hasSelection, validationInput], syncValidationInput, { flush: "sync" });
watch(
  () => props.modelValue,
  () => {
    resetWatcher?.invalidate();
  },
  { flush: "sync" },
);
watch(
  () => props.required,
  () => {
    field?.checkValidity();
  },
  { flush: "post" },
);

let stopFieldset: (() => void) | undefined;
let resetWatcher: FormResetWatcher | undefined;

onMounted(() => {
  syncValidationInput();
  const anchor = elements.trigger() ?? hiddenInput.value ?? validationInput.value;
  if (anchor === null) return;
  stopFieldset = watchFieldsetDisabled(anchor, (next) => {
    fieldsetDisabled.value = next;
  });
  resetWatcher = watchFormReset(
    anchor,
    () => hiddenInput.value?.form ?? validationInput.value?.form ?? ownerForm(anchor, props.form),
    () => {
      if (listbox.isOpen) listbox.close();
      const target =
        props.defaultValue !== undefined
          ? props.defaultValue
          : props.modelValue === undefined
            ? null
            : initialControlledValue;
      if (!Object.is(selectedValue.value.value, target)) {
        selectedValue.set(target);
      }
      syncValidationInput();
      field?.checkValidity();
    },
  );
});

onBeforeUnmount(() => {
  stopFieldset?.();
  resetWatcher?.stop();
});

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

defineExpose({
  focus: () => elements.trigger()?.focus(),
});
</script>

<template>
  <slot :open="listbox.isOpen" :value="selectedValue.value.value" />
  <input v-if="hasSubmissionInput" ref="hiddenInput" v-bind="hiddenInputAttrs" />
  <input v-if="isRequired" ref="validationInput" v-bind="validationInputAttrs" />
</template>
