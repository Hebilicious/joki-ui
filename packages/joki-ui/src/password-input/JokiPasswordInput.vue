<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef } from "vue";
import type { InputModelModifiers, InputValueChangeDetails } from "../input/input-context.js";
import { provideFamily } from "../shared/context.js";
import {
  PASSWORD_INPUT,
  type PasswordInputAutoComplete,
  type PasswordInputController,
  type PasswordInputState,
} from "./password-input-context.js";
import type { PasswordInputVisibleChangeDetails } from "./password-input-machine.js";
import { useJokiPasswordInput } from "./use-joki-password-input.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: PasswordInputState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | undefined;
    readonly modelModifiers?: InputModelModifiers | undefined;
    /** Initial value when uncontrolled, and the value restored on form reset. */
    readonly defaultValue?: string | undefined;
    readonly visible?: boolean | undefined;
    readonly defaultVisible?: boolean | undefined;
    readonly autoComplete?: PasswordInputAutoComplete | undefined;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly required?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly readonly?: boolean | undefined;
    readonly controller?: PasswordInputController | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    modelModifiers: undefined,
    defaultValue: undefined,
    visible: undefined,
    defaultVisible: false,
    autoComplete: "current-password",
    name: undefined,
    form: undefined,
    required: false,
    disabled: false,
    readonly: false,
    controller: undefined,
    as: "div",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
  valueChange: [value: string, details: InputValueChangeDetails];
  "update:visible": [visible: boolean];
  visibleChange: [visible: boolean, details: PasswordInputVisibleChangeDetails];
}>();

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");

const passwordInput = useJokiPasswordInput({
  root,
  modelValue: () => props.modelValue,
  modelModifiers: () => props.modelModifiers,
  defaultValue: () => props.defaultValue,
  visible: () => props.visible,
  defaultVisible: () => props.defaultVisible,
  autoComplete: () => props.autoComplete,
  name: () => props.name,
  form: () => props.form,
  required: () => props.required,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  controller: () => props.controller,
  onUpdateModelValue: (value) => emit("update:modelValue", value),
  onValueChange: (value, details) => emit("valueChange", value, details),
  onUpdateVisible: (visible) => emit("update:visible", visible),
  onVisibleChange: (visible, details) => emit("visibleChange", visible, details),
});

const rootProps = computed(() => mergeProps(passwordInput.rootBindings.value, attrs));

provideFamily(PASSWORD_INPUT, passwordInput.context);

defineExpose({
  getValue: passwordInput.getValue,
  setValue: passwordInput.setValue,
  clear: passwordInput.clear,
  isVisible: passwordInput.isVisible,
  setVisible: passwordInput.setVisible,
  toggleVisible: passwordInput.toggleVisible,
  focus: passwordInput.focus,
});
</script>

<template>
  <component :is="props.as" ref="root" v-bind="rootProps">
    <slot
      :visible="passwordInput.state.value.visible"
      :capsLock="passwordInput.state.value.capsLock"
      :filled="passwordInput.state.value.filled"
      :disabled="passwordInput.state.value.disabled"
      :readonly="passwordInput.state.value.readonly"
      :required="passwordInput.state.value.required"
    />
  </component>
</template>
