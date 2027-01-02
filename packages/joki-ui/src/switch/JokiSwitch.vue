<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import { bindFieldControl, useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import type { CancelableChangeDetails } from "../shared/controllable.js";
import { useToggleControl } from "../shared/toggle-control.js";
import { SWITCH } from "./switch-context.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      checked: boolean;
      disabled: boolean;
      readonly: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Whether the switch is on. Pass with `v-model` to control it. */
    readonly modelValue?: boolean | undefined;
    /** Whether the switch starts on when uncontrolled. A form reset returns to it. */
    readonly defaultChecked?: boolean | undefined;
    /** Disables the switch like a native control: it cannot be focused or toggled, and is not submitted. */
    readonly disabled?: boolean | undefined;
    /** Keeps the switch focusable and submitted, while ignoring user toggles. */
    readonly readonly?: boolean | undefined;
    /** Blocks form submission until the switch is checked. */
    readonly required?: boolean | undefined;
    /** The form field name submitted when checked. */
    readonly name?: string | undefined;
    /** The value submitted when checked. */
    readonly value?: string | undefined;
    /** The id of a form to associate with when rendered outside that form. */
    readonly form?: string | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultChecked: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    value: "on",
    form: undefined,
    as: "button",
  },
);
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  valueChange: [value: boolean, details: CancelableChangeDetails];
}>();
const attrs = useAttrs();

const [control, vEl] = usePolymorphicElement();
const input = useTemplateRef<HTMLInputElement>("input");
const field = useFieldControl();

const sw = useToggleControl<boolean>({
  role: "switch",
  modelValue: () => props.modelValue,
  defaultChecked: () => props.defaultChecked,
  onBeforeChange: (value, details) => emit("valueChange", value, details),
  onUpdate: (value) => emit("update:modelValue", value),
  disabled: () => props.disabled || (field?.disabled() ?? false),
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name ?? field?.name(),
  value: () => props.value,
  form: () => props.form,
  as: () => props.as,
  control,
  input,
});

const rootProps = bindFieldControl(field, control, () => sw.root.value, attrs, [sw.checked, () => props.required]);

provideFamily(SWITCH, {
  checked: sw.checked,
  disabled: sw.disabled,
  readonly: sw.readonly,
  thumb: sw.dataAttrs,
});

defineExpose({ focus: () => sw.focus() });
</script>

<template>
  <component :is="props.as" v-el v-bind="rootProps">
    <slot :checked="sw.checked.value" :disabled="sw.disabled.value" :readonly="sw.readonly.value" />
  </component>
  <input ref="input" v-bind="sw.input.value" />
</template>
