<script setup lang="ts">
import { mergeProps, onMounted, useAttrs, useId, useTemplateRef, watch } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { isLabelable } from "../shared/form.js";
import { RADIO_GROUP, RADIO_ITEM } from "./radio-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    readonly value: string;
    readonly disabled?: boolean;
    readonly as?: string;
  }>(),
  { disabled: false, as: "button" },
);

const attrs = useAttrs();
const labelFallbackId = `joki-radio-label-${useId()}`;
const group = useFamily(RADIO_GROUP, "JokiRadio", "JokiRadioGroup");
const control = useTemplateRef<HTMLElement>("control");
const input = useTemplateRef<HTMLInputElement>("input");

onMounted(() => {
  const controlEl = control.value;
  const inputEl = input.value;
  if (controlEl === null || inputEl === null || isLabelable(controlEl)) return;
  if (controlEl.hasAttribute("aria-label") || controlEl.hasAttribute("aria-labelledby")) return;
  const labels = [...(inputEl.labels ?? [])];
  if (labels.length === 0) return;
  const ids = labels.map((label, index) => {
    if (!label.id) label.id = index === 0 ? labelFallbackId : `${labelFallbackId}-${index}`;
    return label.id;
  });
  controlEl.setAttribute("aria-labelledby", ids.join(" "));
});

const item = {
  value: () => props.value,
  disabled: () => props.disabled,
  as: () => props.as,
  control,
  input,
};
group.registerRadio(item);

const isChecked = () => group.value() === props.value;
const isDisabled = () => group.disabled() || props.disabled;

watch(
  [input, () => group.initial() === props.value],
  ([el, isInitial]) => {
    if (el !== null) el.defaultChecked = isInitial;
  },
  { immediate: true, flush: "sync" },
);

watch(
  [input, isChecked],
  ([el, checked]) => {
    if (el !== null && el.checked !== checked) el.checked = checked;
  },
  { immediate: true, flush: "sync" },
);

provideFamily(RADIO_ITEM, {
  get value() {
    return props.value;
  },
  checked: isChecked,
  disabled: isDisabled,
  indicator: () => group.indicator(() => props.value, () => props.disabled),
});

defineExpose({ focus: () => control.value?.focus() });
</script>

<template>
  <component :is="props.as" ref="control" v-bind="mergeProps(group.radio(item), attrs)">
    <slot :checked="isChecked()" :disabled="isDisabled()" />
  </component>
  <input ref="input" v-bind="group.input(item)" />
</template>
