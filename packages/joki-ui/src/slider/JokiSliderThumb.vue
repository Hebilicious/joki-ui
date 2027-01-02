<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef, watch } from "vue";
import type { FieldControlBinding } from "../field/field-context.js";
import { useFamily } from "../shared/context.js";
import { SLIDER } from "./slider-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { SliderOrientation } from "./slider-values.js";

defineSlots<{
  default?: (props: {
      index: number;
      thumbValue: number;
      percent: number;
      disabled: boolean;
      readonly: boolean;
      required: boolean;
      dragging: boolean;
      orientation: SliderOrientation;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Which value in a multi-thumb slider this thumb controls, starting at `0`. */
    readonly index?: number | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { index: 0, as: "div" },
);

const attrs = useAttrs();
const input = useTemplateRef<HTMLInputElement>("input");
const slider = useFamily(SLIDER, "JokiSliderThumb", "JokiSlider");

const INPUT_ARIA_ATTRS = new Set(["aria-label", "aria-labelledby", "aria-describedby"]);

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const splitAttrs = computed(() => {
  const own: Record<string, unknown> = {};
  const inputAria: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (INPUT_ARIA_ATTRS.has(key)) inputAria[key] = value;
    else own[key] = value;
  }
  return { own, inputAria };
});

const thumbBindings = computed(() => mergeProps(slider.thumbAttrs(props.index), splitAttrs.value.own));

const inputBindings = computed(() => {
  const { inputAria } = splitAttrs.value;
  const field = props.index === 0 ? slider.thumbField() : null;
  let fieldAttrs: Record<string, unknown> | undefined;
  if (field !== null) {
    const {
      name: _name,
      disabled: _disabled,
      "data-disabled": _fieldDisabled,
      ...rest
    } = field.attrs({
      ariaLabel: asString(inputAria["aria-label"]),
      ariaLabelledBy: asString(inputAria["aria-labelledby"]),
      ariaDescribedBy: asString(inputAria["aria-describedby"]),
    });
    fieldAttrs = rest;
  }
  const base = slider.thumbInputAttrs(props.index, fieldAttrs);
  const merged = mergeProps(base, inputAria);
  if (fieldAttrs?.["aria-describedby"] !== undefined) {
    merged["aria-describedby"] = fieldAttrs["aria-describedby"];
  }
  return merged;
});

let registeredIndex: number | null = null;
let registeredField: FieldControlBinding | null = null;

function syncRegistration(): void {
  if (registeredIndex !== null && registeredIndex !== props.index) {
    slider.registerThumbInput(registeredIndex, null);
  }
  slider.registerThumbInput(props.index, input.value);
  registeredIndex = props.index;

  const field = props.index === 0 ? slider.thumbField() : null;
  if (registeredField !== null && registeredField !== field) {
    registeredField.register(null);
    registeredField = null;
  }
  if (field !== null) {
    field.register(input.value);
    registeredField = field;
  }
}

onMounted(syncRegistration);
watch([() => props.index, () => slider.thumbField()], syncRegistration);
onBeforeUnmount(() => {
  if (registeredIndex !== null) slider.registerThumbInput(registeredIndex, null);
  if (registeredField !== null) {
    registeredField.register(null);
    registeredField = null;
  }
});

defineExpose({ focus: () => input.value?.focus() });
</script>

<template>
  <component :is="props.as" v-bind="thumbBindings">
    <slot
      :index="props.index"
      :thumb-value="slider.thumbValue(props.index)"
      :percent="slider.thumbPercent(props.index)"
      :disabled="slider.disabled()"
      :readonly="slider.readonly()"
      :required="slider.required()"
      :dragging="slider.dragging()"
      :orientation="slider.orientation()"
    />
    <input ref="input" v-bind="inputBindings" />
  </component>
</template>
