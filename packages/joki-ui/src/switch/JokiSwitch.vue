<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef, watch } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import { useToggleControl } from "../shared/toggle-control.js";
import { SWITCH } from "./switch-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Whether the switch is on. Pass with `v-model` to control it. */
    readonly modelValue?: boolean | undefined;
    /** Whether the switch starts on when uncontrolled. A form reset returns to it. */
    readonly defaultChecked?: boolean | undefined;
    /** Disables the switch like a native control: it cannot be focused or toggled, and is not submitted. */
    readonly disabled?: boolean;
    /** Keeps the switch focusable and submitted, while ignoring user toggles. */
    readonly readonly?: boolean;
    /** Blocks form submission until the switch is checked. */
    readonly required?: boolean;
    /** The form field name submitted when checked. */
    readonly name?: string | undefined;
    /** The value submitted when checked. */
    readonly value?: string;
    /** The id of a form to associate with when rendered outside that form. */
    readonly form?: string | undefined;
    readonly as?: string;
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
const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();
const attrs = useAttrs();

const control = useTemplateRef<HTMLElement>("control");
const input = useTemplateRef<HTMLInputElement>("input");
const field = useFieldControl();

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const sw = useToggleControl<boolean>({
  role: "switch",
  modelValue: () => props.modelValue,
  defaultChecked: () => props.defaultChecked,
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

if (field !== null) {
  onMounted(() => {
    field.register(control.value);
  });
  onBeforeUnmount(() => {
    field.register(null);
  });
  watch(
    [sw.checked, () => props.required],
    () => {
      field.checkValidity();
    },
    { flush: "post" },
  );
}

const rootProps = computed(() => {
  if (field === null) return mergeProps(sw.root.value, attrs);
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
  const merged = mergeProps(restField, sw.root.value, attrs);
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

provideFamily(SWITCH, {
  checked: sw.checked,
  disabled: sw.disabled,
  readonly: sw.readonly,
  thumb: sw.dataAttrs,
});

defineExpose({ focus: () => sw.focus() });
</script>

<template>
  <component :is="props.as" ref="control" v-bind="rootProps">
    <slot :checked="sw.checked.value" :disabled="sw.disabled.value" :readonly="sw.readonly.value" />
  </component>
  <input ref="input" v-bind="sw.input.value" />
</template>
