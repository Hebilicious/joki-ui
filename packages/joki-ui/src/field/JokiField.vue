<script setup lang="ts">
import { computed, inject, useId, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import { FIELD, FIELD_DESCRIBED, FIELD_SET, IN_FIELD_LEGEND } from "./field-context.js";
import { useJokiField } from "./use-joki-field.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      disabled: boolean;
      invalid: boolean;
      valid: boolean;
      required: boolean;
      focused: boolean;
      controlId: string;
      describedBy: string | undefined;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly name?: string | undefined;
    readonly disabled?: boolean | undefined;
    /** Explicit validity override. When omitted, native browser Constraint Validation drives validity. */
    readonly invalid?: boolean | undefined;
  }>(),
  { as: "div", name: undefined, disabled: false, invalid: undefined },
);

const root = useTemplateRef<HTMLElement>("root");
const parentSet = inject(FIELD_SET, null);
const inLegend = inject(IN_FIELD_LEGEND, false);

const field = useJokiField({
  id: useId(),
  root,
  name: () => props.name,
  disabled: () => props.disabled,
  invalid: () => props.invalid,
  parentSetDisabled: () => !inLegend && (parentSet?.disabled() ?? false),
});

provideFamily(FIELD, field);
provideFamily(FIELD_DESCRIBED, {
  dataAttrs: field.dataAttrs,
  registerDescription: (id) => field.registerId("descriptions", id),
});

const dataAttrs = computed(() => field.dataAttrs());
</script>

<template>
  <component :is="props.as" ref="root" v-bind="dataAttrs">
    <slot
      :disabled="field.disabled()"
      :invalid="field.invalid()"
      :valid="field.valid()"
      :required="field.required()"
      :focused="field.focused()"
      :control-id="field.controlId"
      :described-by="field.describedBy()"
    />
  </component>
</template>
