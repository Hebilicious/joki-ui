<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import { bindFieldControl, useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import type { CancelableChangeDetails } from "../shared/controllable.js";
import { RADIO_GROUP } from "./radio-context.js";
import { useJokiRadioGroup } from "./use-joki-radio-group.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: string | null;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Controlled value bound through `v-model`, or `null` when nothing is checked. */
    readonly modelValue?: string | null | undefined;
    /** Initial value when uncontrolled, and the value restored on form reset. */
    readonly defaultValue?: string | null | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
    readonly required?: boolean | undefined;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    /** Whether arrow keys wrap from the last radio to the first. */
    readonly loop?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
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
const emit = defineEmits<{
  "update:modelValue": [value: string | null];
  valueChange: [value: string | null, details: CancelableChangeDetails];
}>();
const attrs = useAttrs();

const root = useTemplateRef<HTMLElement>("root");
const field = useFieldControl();

const group = useJokiRadioGroup({
  root,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  onBeforeChange: (next, details) => emit("valueChange", next, details),
  onChange: (next) => emit("update:modelValue", next),
  disabled: () => props.disabled || (field?.disabled() ?? false),
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name ?? field?.name(),
  form: () => props.form,
  loop: () => props.loop,
});

const rootProps = bindFieldControl(field, root, () => group.root, attrs, [() => group.value(), () => props.required]);

provideFamily(RADIO_GROUP, group);
defineExpose({ focus: () => group.focus() });
</script>

<template>
  <component :is="props.as" ref="root" v-bind="rootProps">
    <slot :value="group.value()" />
  </component>
</template>
