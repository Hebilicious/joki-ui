<script setup lang="ts">
import { computed, inject, mergeProps, onBeforeUnmount, onMounted, provide, useAttrs, useTemplateRef } from "vue";
import { FIELD, useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import type { CancelableChangeDetails } from "../shared/controllable.js";
import { CHECKBOX_GROUP, CHECKBOX_GROUP_FIELD } from "./checkbox-context.js";
import { useJokiCheckboxGroup } from "./use-joki-checkbox-group.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: readonly string[];
      disabled: boolean;
      readonly: boolean;
      required: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Controlled list of checked checkbox values bound through `v-model`. */
    readonly modelValue?: readonly string[] | undefined;
    /** Initial checked values when uncontrolled. A form reset returns to them. */
    readonly defaultValue?: readonly string[] | undefined;
    /** Every value a parent checkbox reflects and toggles, enabling accurate SSR before children mount. */
    readonly allValues?: readonly string[] | undefined;
    /** Disables every checkbox in the group and excludes them from form submission. */
    readonly disabled?: boolean | undefined;
    /** Keeps every checkbox focusable and submitted, while ignoring user toggles. */
    readonly readonly?: boolean | undefined;
    /** Blocks form submission until at least one enabled checkbox in the group is checked. */
    readonly required?: boolean | undefined;
    /** Shared form field name submitted by each checked non-parent checkbox. */
    readonly name?: string | undefined;
    /** The id of a form to associate the group and its checkboxes with when rendered outside that form. */
    readonly form?: string | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    allValues: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    form: undefined,
    as: "div",
  },
);
const emit = defineEmits<{
  "update:modelValue": [value: string[]];
  valueChange: [value: string[], details: CancelableChangeDetails];
}>();
const attrs = useAttrs();

const [root, vEl] = usePolymorphicElement();
const groupInput = useTemplateRef<HTMLInputElement>("groupInput");
const nearestField = inject(FIELD, null);
const field = useFieldControl();

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const group = useJokiCheckboxGroup({
  root,
  groupInput,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  allValues: () => props.allValues,
  onBeforeChange: (value, details) => emit("valueChange", value, details),
  onUpdate: (value) => emit("update:modelValue", value),
  onValidityChange: field !== null ? () => field.checkValidity() : undefined,
  disabled: () => props.disabled || (field?.disabled() ?? false),
  readonly: () => props.readonly,
  required: () => props.required,
  name: () => props.name ?? field?.name(),
  form: () => props.form,
});

provideFamily(CHECKBOX_GROUP, group.context);
provide(CHECKBOX_GROUP_FIELD, nearestField);

if (field !== null) {
  onMounted(() => {
    field.register(root.value);
  });
  onBeforeUnmount(() => {
    field.register(null);
  });
}

const rootProps = computed(() => {
  if (field === null) return mergeProps(group.root.value, attrs);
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
  const merged = mergeProps(restField, group.root.value, attrs);
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

defineExpose({ focus: () => group.focus() });
</script>

<template>
  <component :is="props.as" v-el v-bind="rootProps">
    <slot
      :value="group.context.value.value"
      :disabled="group.context.disabled.value"
      :readonly="group.context.readonly.value"
      :required="group.context.required.value"
    />
  </component>
  <input ref="groupInput" v-bind="group.input.value" />
</template>
