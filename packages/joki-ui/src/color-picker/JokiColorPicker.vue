<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import type { ColorFormat } from "./color-format.js";
import type { ColorGamut } from "./color-gamut.js";
import type { ColorPickerSpace } from "./color-picker-channels.js";
import {
  COLOR_PICKER,
  definedAttrs,
  type ColorPickerChangeOptions,
  type ColorPickerController,
  type ColorPickerState,
  type ColorPickerValueChangeDetails,
  type ColorPickerValueCommitDetails,
} from "./color-picker-context.js";
import { useJokiColorPicker } from "./use-joki-color-picker.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{ default?(props: ColorPickerState): unknown }>();

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly space?: ColorPickerSpace | undefined;
    readonly format?: ColorFormat | undefined;
    readonly gamut?: ColorGamut | false | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
    readonly required?: boolean | undefined;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly controller?: ColorPickerController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    space: undefined,
    format: undefined,
    gamut: undefined,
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
  "update:modelValue": [value: string];
  valueChange: [value: string, details: ColorPickerValueChangeDetails];
  valueCommit: [value: string, details: ColorPickerValueCommitDetails];
}>();

const attrs = useAttrs();
const [root, vEl] = usePolymorphicElement();
const hiddenInput = useTemplateRef<HTMLInputElement>("hiddenInput");
const field = useFieldControl();

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const picker = useJokiColorPicker({
  root,
  hiddenInput,
  field,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  onUpdate: (next) => emit("update:modelValue", next),
  onValueChange: (next, details) => emit("valueChange", next, details),
  onValueCommit: (next, details) => emit("valueCommit", next, details),
  space: () => props.space,
  format: () => props.format,
  gamut: () => props.gamut,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name,
  form: () => props.form,
  controller: () => props.controller,
});

provideFamily(COLOR_PICKER, picker.context);

if (field !== null) {
  onMounted(() => {
    field.register(root.value);
  });
  onBeforeUnmount(() => {
    field.register(null);
  });
}

const rootBindings = computed(() => {
  const base = picker.rootAttrs.value;
  const passthrough = definedAttrs(attrs);
  if (field === null) return mergeProps(base, passthrough);
  const {
    disabled: _disabled,
    name: _name,
    "data-disabled": _fieldDisabled,
    "data-required": _fieldRequired,
    ...restField
  } = field.attrs({
    id: asString(passthrough.id),
    ariaLabel: asString(passthrough["aria-label"]),
    ariaLabelledBy: asString(passthrough["aria-labelledby"]),
    ariaDescribedBy: asString(passthrough["aria-describedby"]),
  });
  const merged = mergeProps(restField, base, passthrough);
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

defineExpose({
  focus: () => picker.focus(),
  getValue: () => picker.getValue(),
  setValue: (value: string, options?: ColorPickerChangeOptions) => picker.setValue(value, options),
});
</script>

<template>
  <component :is="props.as" v-el v-bind="rootBindings">
    <slot
      :value="picker.context.state().value"
      :color="picker.context.state().color"
      :space="picker.context.state().space"
      :disabled="picker.context.state().disabled"
      :readonly="picker.context.state().readonly"
      :required="picker.context.state().required"
      :out-of-gamut="picker.context.state().outOfGamut"
    />
    <input ref="hiddenInput" v-bind="picker.hiddenInputAttrs.value" />
  </component>
</template>
