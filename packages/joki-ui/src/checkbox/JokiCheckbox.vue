<script setup lang="ts">
// The checkbox and parent-checkbox toggle design follows ui-sdk (https://github.com/vercel-labs/ui,
// packages/core/src/components/checkbox/checkbox.ts and packages/vue/src/checkbox.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the Apache
// License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own.
import { computed, inject, mergeProps, onBeforeUnmount, onMounted, useAttrs, useId, useTemplateRef, watch } from "vue";
import { FIELD, useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import type { CancelableChangeDetails } from "../shared/controllable.js";
import { useToggleControl, type CheckedState } from "../shared/toggle-control.js";
import { CHECKBOX, CHECKBOX_GROUP, CHECKBOX_GROUP_FIELD } from "./checkbox-context.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      checked: CheckedState;
      indeterminate: boolean;
      disabled: boolean;
      readonly: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Whether the checkbox is checked: `true`, `false`, or `"indeterminate"`. Pass with `v-model` to control it. */
    readonly modelValue?: boolean | "indeterminate" | undefined;
    /** Initial checked state when uncontrolled. A form reset returns to it. */
    readonly defaultChecked?: boolean | "indeterminate" | undefined;
    /** Disables the checkbox like a native control: it cannot be focused or toggled, and is not submitted. */
    readonly disabled?: boolean | undefined;
    /** Keeps the checkbox focusable and submitted, while ignoring user toggles. */
    readonly readonly?: boolean | undefined;
    /** Blocks form submission until the checkbox is checked. */
    readonly required?: boolean | undefined;
    /** The form field name submitted when checked. Ignored on a `parent` checkbox. */
    readonly name?: string | undefined;
    /** The value submitted when checked, and the key tracked by an enclosing `JokiCheckboxGroup`. */
    readonly value?: string | undefined;
    /** The id of a form to associate with when rendered outside that form. Ignored inside `JokiCheckboxGroup`. */
    readonly form?: string | undefined;
    /** Makes this checkbox the parent of its enclosing `JokiCheckboxGroup`, reflecting and toggling its children. */
    readonly parent?: boolean | undefined;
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
    parent: false,
    as: "button",
  },
);
const emit = defineEmits<{
  "update:modelValue": [value: CheckedState];
  valueChange: [value: CheckedState, details: CancelableChangeDetails];
}>();
const attrs = useAttrs();

const [control, vEl] = usePolymorphicElement();
const input = useTemplateRef<HTMLInputElement>("input");
const group = inject(CHECKBOX_GROUP, null);
const nearestField = inject(FIELD, null);
const groupField = inject(CHECKBOX_GROUP_FIELD, null);
const field = nearestField !== null && !(group !== null && nearestField === groupField) ? useFieldControl() : null;
const generatedId = `joki-checkbox-${useId()}`;

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const checkbox = useToggleControl<CheckedState>({
  role: "checkbox",
  modelValue: () =>
    group !== null
      ? props.parent
        ? group.parentChecked.value
        : group.isChecked(props.value)
      : props.modelValue,
  defaultChecked: () =>
    group !== null
      ? props.parent
        ? group.initialParentChecked.value
        : group.initial.value.includes(props.value)
      : props.defaultChecked,
  onBeforeChange: (value, details) => emit("valueChange", value, details),
  onUpdate: (value) => emit("update:modelValue", value),
  onToggle:
    group !== null
      ? (proposed) => {
          const result = props.parent
            ? group.toggleAll()
            : group.setChild(props.value, proposed === true);
          if (result.accepted) emit("update:modelValue", result.next);
          return result;
        }
      : undefined,
  manageReset: group === null,
  disabled: () => props.disabled || (group?.disabled.value ?? false) || (field?.disabled() ?? false),
  readonly: () => props.readonly || (group?.readonly.value ?? false),
  required: () => props.required,
  name: () => (props.parent ? undefined : (props.name ?? group?.name.value ?? field?.name())),
  value: () => props.value,
  form: () => (group !== null ? group.form.value : props.form),
  as: () => props.as,
  control,
  input,
});

if (group !== null) {
  watch(
    group.resetCount,
    () => {
      checkbox.syncInput();
    },
    { flush: "sync" },
  );
  if (!props.parent) {
    const unregister = group.register({
      value: () => props.value,
      disabled: () => checkbox.disabled.value,
      control,
    });
    onBeforeUnmount(unregister);
  }
}

if (field !== null) {
  onMounted(() => {
    field.register(control.value);
  });
  onBeforeUnmount(() => {
    field.register(null);
  });
  watch(
    checkbox.checked,
    () => {
      field.checkValidity();
    },
    { flush: "post" },
  );
}

const indeterminate = computed(() => checkbox.checked.value === "indeterminate");

const rootProps = computed(() => {
  const ownId = asString(attrs.id);
  const base: Record<string, unknown> = {
    ...checkbox.root.value,
    ...(group !== null && props.parent ? { "aria-controls": group.childIds.value } : {}),
    ...(field === null && group !== null && !props.parent && ownId === undefined ? { id: generatedId } : {}),
  };
  if (field === null) return mergeProps(base, attrs);
  const {
    disabled: _disabled,
    name: _name,
    "data-disabled": _fieldDisabled,
    "data-required": _fieldRequired,
    ...restField
  } = field.attrs({
    id: ownId,
    ariaLabel: asString(attrs["aria-label"]),
    ariaLabelledBy: asString(attrs["aria-labelledby"]),
    ariaDescribedBy: asString(attrs["aria-describedby"]),
  });
  const merged = mergeProps(restField, base, attrs);
  if (restField["aria-describedby"] !== undefined) merged["aria-describedby"] = restField["aria-describedby"];
  return merged;
});

provideFamily(CHECKBOX, {
  checked: checkbox.checked,
  indeterminate,
  disabled: checkbox.disabled,
  readonly: checkbox.readonly,
  dataAttrs: checkbox.dataAttrs,
});

defineExpose({ focus: () => checkbox.focus() });
</script>

<template>
  <component :is="props.as" v-el v-bind="rootProps">
    <slot
      :checked="checkbox.checked.value"
      :indeterminate="indeterminate"
      :disabled="checkbox.disabled.value"
      :readonly="checkbox.readonly.value"
    />
  </component>
  <input ref="input" v-bind="checkbox.input.value" />
</template>
