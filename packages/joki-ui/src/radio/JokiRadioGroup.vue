<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef, watch } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import { RADIO_GROUP } from "./radio-context.js";
import { useJokiRadioGroup } from "./use-joki-radio-group.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Controlled value bound through `v-model`, or `null` when nothing is checked. */
    readonly modelValue?: string | null | undefined;
    /** Initial value when uncontrolled, and the value restored on form reset. */
    readonly defaultValue?: string | null | undefined;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    /** Whether arrow keys wrap from the last radio to the first. */
    readonly loop?: boolean;
    readonly as?: string;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    form: undefined,
    loop: true,
    as: "div",
  },
);
const emit = defineEmits<{ "update:modelValue": [value: string | null] }>();
const attrs = useAttrs();

const root = useTemplateRef<HTMLElement>("root");
const field = useFieldControl();

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const group = useJokiRadioGroup({
  root,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  onChange: (next) => emit("update:modelValue", next),
  disabled: () => props.disabled || (field?.disabled() ?? false),
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name ?? field?.name(),
  form: () => props.form,
  loop: () => props.loop,
});

if (field !== null) {
  onMounted(() => {
    field.register(root.value);
  });
  onBeforeUnmount(() => {
    field.register(null);
  });
  watch(
    [() => group.value(), () => props.required],
    () => {
      field.checkValidity();
    },
    { flush: "post" },
  );
}

const rootProps = computed(() => {
  if (field === null) return mergeProps(group.root, attrs);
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
  const merged = mergeProps(restField, group.root, attrs);
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

provideFamily(RADIO_GROUP, group);
defineExpose({ focus: () => group.focus() });
</script>

<template>
  <component :is="props.as" ref="root" v-bind="rootProps">
    <slot :value="group.value()" />
  </component>
</template>
