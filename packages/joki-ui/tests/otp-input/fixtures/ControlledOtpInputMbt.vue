<script setup lang="ts">
import {
  JokiOtpInput,
  JokiOtpInputGroup,
  JokiOtpInputSlot,
  type OtpInputCompleteDetails,
  type OtpInputController,
  type OtpInputValueChangeDetails,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly controlled?: boolean;
    readonly modelValue?: string;
    readonly defaultValue?: string;
    readonly length?: number;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly dir?: "ltr" | "rtl";
    readonly mask?: boolean | string;
    readonly cancelChar?: string | undefined;
    readonly controller?: OtpInputController | undefined;
  }>(),
  {
    controlled: true,
    modelValue: "",
    defaultValue: "12",
    length: 4,
    disabled: false,
    readonly: false,
    dir: "ltr",
    mask: false,
    cancelChar: undefined,
    controller: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
  complete: [value: string, details: OtpInputCompleteDetails];
}>();

function handleValueChange(value: string, details: OtpInputValueChangeDetails): void {
  if (props.cancelChar !== undefined && value.includes(props.cancelChar)) {
    details.cancel();
  }
}
</script>

<template>
  <div :dir="props.dir" style="padding: 16px">
    <button type="button" data-testid="mbt-outside">Outside</button>
    <form @submit.prevent>
      <JokiOtpInput
        data-testid="mbt-root"
        aria-label="Code"
        name="code"
        :model-value="props.controlled ? props.modelValue : undefined"
        :default-value="props.defaultValue"
        :length="props.length"
        :disabled="props.disabled"
        :readonly="props.readonly"
        :mask="props.mask"
        :controller="props.controller"
        style="display: inline-flex; gap: 4px"
        @update:model-value="(next) => emit('update:modelValue', next)"
        @value-change="handleValueChange"
        @complete="(value, details) => emit('complete', value, details)"
      >
        <JokiOtpInputGroup data-testid="mbt-group" style="display: inline-flex; gap: 4px">
          <JokiOtpInputSlot
            v-for="index in props.length"
            :key="index - 1"
            :index="index - 1"
            data-testid="mbt-slot"
            style="width: 40px; height: 40px; display: inline-flex; align-items: center; justify-content: center"
          />
        </JokiOtpInputGroup>
      </JokiOtpInput>
    </form>
  </div>
</template>
