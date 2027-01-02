<script setup lang="ts" generic="Multiple extends boolean = false">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useId, useTemplateRef } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import {
  LISTBOX,
  type ListboxActivation,
  type ListboxController,
  type ListboxModelInput,
  type ListboxOrientation,
  type ListboxValue,
  type ListboxValueChangeDetails,
} from "./listbox-context.js";
import { useJokiListbox } from "./use-joki-listbox.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: ListboxValue<Multiple>;
      multiple: boolean;
      orientation: ListboxOrientation;
      disabled: boolean;
      readonly: boolean;
      required: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Controlled selected value (`string | null` in single mode, `string[]` with `multiple`). */
    readonly modelValue?: ListboxModelInput<Multiple> | undefined;
    /** Initial value when uncontrolled, and the value restored on form reset. */
    readonly defaultValue?: ListboxModelInput<Multiple> | undefined;
    /** Whether several options can be selected at once, enabling Shift ranges and Ctrl/Cmd+A. */
    readonly multiple?: (Multiple & boolean) | undefined;
    /** Whether selection follows focus (`"automatic"`) or waits for Space/Enter (`"manual"`). Defaults to `"automatic"` in single mode and `"manual"` with `multiple`. */
    readonly activation?: ListboxActivation | undefined;
    /** Whether pressing the selected option in single mode clears the selection. */
    readonly deselectable?: boolean | undefined;
    /** Arrow-key axis; horizontal swaps ArrowLeft and ArrowRight in right-to-left text. */
    readonly orientation?: ListboxOrientation | undefined;
    /** Whether arrow keys wrap from the last option to the first. Shift ranges never wrap. */
    readonly loop?: boolean | undefined;
    /** Disables the listbox and excludes it from tab order and form submission. */
    readonly disabled?: boolean | undefined;
    /** Keeps the listbox browsable and submitted while ignoring selection changes. */
    readonly readonly?: boolean | undefined;
    /** Blocks form submission until at least one value is selected. */
    readonly required?: boolean | undefined;
    /** Form field name submitted under each selected value. */
    readonly name?: string | undefined;
    /** The id of a form to associate with when rendered outside that form. */
    readonly form?: string | undefined;
    readonly controller?: ListboxController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    activation: undefined,
    deselectable: false,
    orientation: "vertical",
    loop: true,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    form: undefined,
    controller: undefined,
    as: "div",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: ListboxValue<Multiple>];
  valueChange: [value: ListboxValue<Multiple>, details: ListboxValueChangeDetails];
}>();

const attrs = useAttrs();
const [root, vEl] = usePolymorphicElement();
const formProxy = useTemplateRef<HTMLInputElement>("formProxy");
const field = useFieldControl();
const isMultiple = () => props.multiple === true;

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const listbox = useJokiListbox({
  id: field?.id ?? `joki-listbox-${useId()}`,
  root,
  formProxy,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  multiple: isMultiple,
  activation: () => props.activation,
  deselectable: () => props.deselectable,
  orientation: () => props.orientation,
  loop: () => props.loop,
  disabled: () => props.disabled || (field?.disabled() ?? false),
  readonly: () => props.readonly,
  required: () => props.required || (field?.required() ?? false),
  name: () => props.name ?? field?.name(),
  form: () => props.form,
  controller: () => props.controller,
  onUpdate: (next) => emit("update:modelValue", next as ListboxValue<Multiple>),
  onValueChange: (next, details) => emit("valueChange", next as ListboxValue<Multiple>, details),
  onValidityChange: field !== null ? () => field.checkValidity() : undefined,
});

provideFamily(LISTBOX, listbox.context);

if (field !== null) {
  onMounted(() => {
    field.register(root.value);
  });
  onBeforeUnmount(() => {
    field.register(null);
  });
}

const rootProps = computed(() => {
  if (field === null) return mergeProps(listbox.rootAttrs.value, attrs);
  const {
    disabled: _disabled,
    name: _name,
    "data-disabled": _fieldDisabled,
    "data-required": _fieldRequired,
    ...restField
  } = field.attrs({
    id: asString(attrs.id),
    ariaLabel: asString(attrs["aria-label"]),
    ariaLabelledBy: asString(attrs["aria-labelledby"]),
    ariaDescribedBy: asString(attrs["aria-describedby"]),
  });
  const merged = mergeProps(restField, listbox.rootAttrs.value, attrs);
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

defineExpose({
  focus: () => listbox.focus(),
  clear: () => listbox.clear(),
  selectAll: () => listbox.selectAll(),
});
</script>

<template>
  <component :is="props.as" v-el v-bind="rootProps">
    <slot
      :value="(listbox.value() as ListboxValue<Multiple>)"
      :multiple="isMultiple()"
      :orientation="props.orientation"
      :disabled="listbox.disabled()"
      :readonly="props.readonly"
      :required="props.required || (field?.required() ?? false)"
    />
  </component>
  <input ref="formProxy" v-bind="listbox.formProxyAttrs.value" />
  <input
    v-for="submitted in listbox.submittedValues.value"
    :key="submitted"
    type="hidden"
    :name="listbox.submittedName()"
    :value="submitted"
    :form="props.form"
  />
</template>
