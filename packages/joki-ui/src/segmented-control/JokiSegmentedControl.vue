<script setup lang="ts">
/* Segmented control: a radio group styled as buttons with a moving indicator that tracks the
   checked item via `--joki-segmented-control-indicator-*` CSS custom properties.

   Follows the design of ui-sdk's segmented control (https://github.com/vercel-labs/ui,
   packages/core/src/components/segmented-control/segmented-control.ts, commit c4d98a8). ui-sdk
   is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef, watch } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { useJokiRadioGroup } from "../radio/use-joki-radio-group.js";
import { provideFamily } from "../shared/context.js";
import type { SegmentedControlOrientation } from "./indicator-layout.js";
import { SEGMENTED_CONTROL } from "./segmented-control-context.js";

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
    /** Whether arrow keys wrap from the last item to the first. */
    readonly loop?: boolean;
    readonly orientation?: SegmentedControlOrientation;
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
    orientation: "horizontal",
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
  const orientationAttrs = { "aria-orientation": props.orientation, "data-orientation": props.orientation };
  if (field === null) return mergeProps(group.root, orientationAttrs, attrs);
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
  const merged = mergeProps(restField, group.root, orientationAttrs, attrs);
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

provideFamily(SEGMENTED_CONTROL, {
  rootEl: root,
  orientation: () => props.orientation,
  value: group.value,
  initial: group.initial,
  disabled: group.disabled,
  focus: group.focus,
  controlOf: group.controlOf,
  registerRadio: group.registerRadio,
  item: group.radio,
  input: group.input,
});
defineExpose({ focus: () => group.focus() });
</script>

<template>
  <component :is="props.as" ref="root" v-bind="rootProps">
    <slot :value="group.value()" :orientation="props.orientation" :disabled="group.disabled()" />
  </component>
</template>
