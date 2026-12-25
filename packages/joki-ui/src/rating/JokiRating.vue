<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef, watch } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import {
  RATING,
  attachRatingController,
  type RatingChangeOptions,
  type RatingController,
  type RatingValueChangeDetails,
} from "./rating-context.js";
import { useJokiRating } from "./use-joki-rating.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: {
    readonly value: number | null;
    readonly highlighted: number | null;
    readonly items: readonly number[];
    readonly disabled: boolean;
    readonly readonly: boolean;
    readonly required: boolean;
  }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    /** Controlled score bound through `v-model`, or `null` before a rating is picked. */
    readonly modelValue?: number | null | undefined;
    /** Initial score when uncontrolled, and the value restored on form reset. */
    readonly defaultValue?: number | null | undefined;
    /** Total number of stars. */
    readonly max?: number;
    /** Smallest score increment as a fraction of a star (e.g. `0.5` for half stars). */
    readonly step?: number;
    /** Whether clicking or pressing Space on the checked star clears the score to `null`. */
    readonly deselectable?: boolean;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    /** Whether arrow keys wrap from the last step to the first. */
    readonly loop?: boolean;
    /** Custom accessible name for each score and for read-only ratings. */
    readonly getValueLabel?: ((value: number, max: number) => string) | undefined;
    /** External controller created by `createRatingController()`. */
    readonly controller?: RatingController | undefined;
    readonly as?: string;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    max: 5,
    step: 1,
    deselectable: false,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    form: undefined,
    loop: false,
    getValueLabel: undefined,
    controller: undefined,
    as: "div",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: number | null];
  valueChange: [value: number | null, details: RatingValueChangeDetails];
}>();

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");
const field = useFieldControl();

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const rating = useJokiRating({
  root,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  onUpdate: (next) => emit("update:modelValue", next),
  onValueChange: (next, details) => emit("valueChange", next, details),
  onValidityChange: field !== null ? () => field.checkValidity() : undefined,
  max: () => props.max,
  step: () => props.step,
  deselectable: () => props.deselectable,
  disabled: () => props.disabled || (field?.disabled() ?? false),
  readonly: () => props.readonly,
  required: () => props.required || (field?.required() ?? false),
  name: () => props.name ?? field?.name(),
  form: () => props.form,
  loop: () => props.loop,
  getValueLabel: () => props.getValueLabel,
});

provideFamily(RATING, rating.family);

watch(
  () => props.controller,
  (controller, _prev, onCleanup) => {
    if (controller === undefined) return;
    onCleanup(attachRatingController(controller, rating.family));
  },
  { immediate: true },
);

if (field !== null) {
  onMounted(() => {
    field.register(root.value);
  });
  onBeforeUnmount(() => {
    field.register(null);
  });
}

const definedAttrs = computed(() => {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== undefined) result[key] = value;
  }
  return result;
});

const rootBindings = computed(() => {
  const base = rating.rootAttrs.value;
  const passthrough = definedAttrs.value;
  if (field === null) return mergeProps(base, passthrough);
  const {
    disabled: _disabled,
    name: _name,
    "data-disabled": _fieldDisabled,
    "data-required": _fieldRequired,
    ...restField
  } = field.attrs({
    id: asString(passthrough.id),
    ariaLabel: asString(passthrough["aria-label"]) ?? (props.readonly ? asString(base["aria-label"]) : undefined),
    ariaLabelledBy: asString(passthrough["aria-labelledby"]),
    ariaDescribedBy: asString(passthrough["aria-describedby"]),
  });
  const merged = mergeProps(restField, base, passthrough);
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

defineExpose({
  focus: () => rating.family.focus(),
  getValue: () => rating.family.getValue(),
  setValue: (value: number | null, options?: RatingChangeOptions) => rating.family.setValue(value, options),
});
</script>

<template>
  <component :is="props.as" ref="root" v-bind="rootBindings">
    <slot
      :value="rating.family.value()"
      :highlighted="rating.family.highlighted()"
      :items="rating.family.items()"
      :disabled="rating.family.disabled()"
      :readonly="rating.family.readonly()"
      :required="rating.family.required()"
    />
  </component>
</template>
