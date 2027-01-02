<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from "vue";
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  JokiOtpInput,
  JokiOtpInputGroup,
  JokiOtpInputSeparator,
  JokiOtpInputSlot,
  createOtpInputController,
  type OtpInputCompleteDetails,
  type OtpInputMode,
  type OtpInputPattern,
  type OtpInputValueChangeDetails,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly controlled?: boolean;
    readonly initialModel?: string;
    readonly rejectControlled?: boolean;
    readonly defaultValue?: string | undefined;
    readonly length?: number;
    readonly pattern?: OtpInputPattern;
    readonly inputmode?: OtpInputMode | undefined;
    readonly autocomplete?: string | undefined;
    readonly mask?: boolean | string;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly externalForm?: boolean;
    readonly withField?: boolean;
    readonly cancelChar?: string | undefined;
    readonly dir?: "ltr" | "rtl";
    readonly customAriaDescribedBy?: string | undefined;
  }>(),
  {
    controlled: false,
    initialModel: "",
    rejectControlled: false,
    defaultValue: undefined,
    length: 6,
    pattern: "digits",
    inputmode: undefined,
    autocomplete: undefined,
    mask: false,
    disabled: false,
    readonly: false,
    required: false,
    externalForm: false,
    withField: false,
    cancelChar: undefined,
    dir: "ltr",
    customAriaDescribedBy: undefined,
  },
);

const model = shallowRef(props.initialModel);
const fieldsetDisabled = shallowRef(false);
const fieldDisabled = shallowRef(false);
const lastChange = shallowRef("");
const changeCount = shallowRef(0);
const lastComplete = shallowRef("");
const completeCount = shallowRef(0);
const submitted = shallowRef("");
const exposedRead = shallowRef("");
const controller = createOtpInputController();
const otpRef = useTemplateRef<InstanceType<typeof JokiOtpInput>>("otp");

const firstHalf = computed(() =>
  Array.from({ length: Math.floor(props.length / 2) }, (_, index) => index),
);
const secondHalf = computed(() => {
  const split = Math.floor(props.length / 2);
  return Array.from({ length: props.length - split }, (_, index) => split + index);
});

const otpProps = computed(() => ({
  "data-testid": "otp-root",
  "aria-label": props.withField ? undefined : "Verification code",
  "aria-describedby": props.customAriaDescribedBy,
  modelValue: props.controlled ? model.value : undefined,
  defaultValue: props.defaultValue,
  length: props.length,
  pattern: props.pattern,
  ...(props.inputmode !== undefined ? { inputmode: props.inputmode } : {}),
  ...(props.autocomplete !== undefined ? { autocomplete: props.autocomplete } : {}),
  mask: props.mask,
  disabled: props.disabled,
  readonly: props.readonly,
  required: props.required,
  name: props.withField ? undefined : "code",
  form: props.externalForm ? "otp-form" : undefined,
  controller,
  style: { display: "inline-flex", gap: "8px" },
  "onUpdate:modelValue": handleUpdateModel,
  onValueChange: handleValueChange,
  onComplete: handleComplete,
}));

const slotStyle =
  "width: 40px; height: 40px; display: inline-flex; align-items: center; justify-content: center";

function handleValueChange(value: string, details: OtpInputValueChangeDetails): void {
  changeCount.value += 1;
  if (props.cancelChar !== undefined && value.includes(props.cancelChar)) {
    details.cancel();
    return;
  }
  lastChange.value = `${value}:${details.reason}`;
}

function handleUpdateModel(value: string): void {
  if (props.rejectControlled) return;
  model.value = value;
}

function handleComplete(value: string, details: OtpInputCompleteDetails): void {
  completeCount.value += 1;
  lastComplete.value = `${value}:${details.reason}`;
}

function handleSubmit(event: Event): void {
  event.preventDefault();
  const data = new FormData(event.currentTarget as HTMLFormElement);
  const entry = data.get("code");
  submitted.value = typeof entry === "string" ? entry : "";
}
</script>

<template>
  <div :dir="props.dir" style="padding: 16px">
    <button type="button">Before</button>

    <form id="otp-form" aria-label="Verify" @submit="handleSubmit">
      <fieldset :disabled="fieldsetDisabled">
        <JokiField v-if="props.withField" name="code" :disabled="fieldDisabled">
          <JokiFieldLabel data-testid="otp-label">Verification code</JokiFieldLabel>
          <JokiOtpInput ref="otp" v-bind="otpProps">
            <JokiOtpInputGroup data-testid="otp-group" style="display: inline-flex; gap: 4px">
              <JokiOtpInputSlot
                v-for="index in firstHalf"
                :key="index"
                :index="index"
                data-testid="otp-slot"
                :style="slotStyle"
              />
            </JokiOtpInputGroup>
            <JokiOtpInputSeparator data-testid="otp-separator">-</JokiOtpInputSeparator>
            <JokiOtpInputGroup style="display: inline-flex; gap: 4px">
              <JokiOtpInputSlot
                v-for="index in secondHalf"
                :key="index"
                :index="index"
                data-testid="otp-slot"
                :style="slotStyle"
              />
            </JokiOtpInputGroup>
          </JokiOtpInput>
          <JokiFieldDescription>Enter the 6-digit code.</JokiFieldDescription>
          <JokiFieldError match="valueMissing">Code is required.</JokiFieldError>
          <JokiFieldError match="tooShort">Code is too short.</JokiFieldError>
          <JokiFieldError match="patternMismatch">Enter all 6 digits.</JokiFieldError>
        </JokiField>

        <JokiOtpInput v-else-if="!props.externalForm" ref="otp" v-bind="otpProps">
          <JokiOtpInputGroup data-testid="otp-group" style="display: inline-flex; gap: 4px">
            <JokiOtpInputSlot
              v-for="index in firstHalf"
              :key="index"
              :index="index"
              data-testid="otp-slot"
              :style="slotStyle"
            />
          </JokiOtpInputGroup>
          <JokiOtpInputSeparator data-testid="otp-separator">-</JokiOtpInputSeparator>
          <JokiOtpInputGroup style="display: inline-flex; gap: 4px">
            <JokiOtpInputSlot
              v-for="index in secondHalf"
              :key="index"
              :index="index"
              data-testid="otp-slot"
              :style="slotStyle"
            />
          </JokiOtpInputGroup>
        </JokiOtpInput>
      </fieldset>

      <button type="submit">Verify</button>
      <button type="reset">Reset</button>
    </form>

    <JokiOtpInput v-if="props.externalForm" ref="otp" v-bind="otpProps">
      <JokiOtpInputGroup data-testid="otp-group" style="display: inline-flex; gap: 4px">
        <JokiOtpInputSlot
          v-for="index in props.length"
          :key="index - 1"
          :index="index - 1"
          data-testid="otp-slot"
          :style="slotStyle"
        />
      </JokiOtpInputGroup>
    </JokiOtpInput>

    <div v-if="props.customAriaDescribedBy" :id="props.customAriaDescribedBy">Extra hint.</div>

    <button type="button" @click="controller.setValue('654321')">Fill code</button>
    <button type="button" @click="controller.clear()">Clear code</button>
    <button type="button" @click="exposedRead = otpRef?.getValue() ?? ''">Read expose</button>
    <button type="button" @click="otpRef?.setValue('112233')">Expose set</button>
    <button type="button" @click="otpRef?.clear()">Expose clear</button>
    <button type="button" @click="otpRef?.focus()">Expose focus</button>
    <button type="button" @click="model = '998877'">Set model</button>
    <button type="button" @click="fieldsetDisabled = !fieldsetDisabled">Toggle fieldset disabled</button>
    <button type="button" @click="fieldDisabled = !fieldDisabled">Toggle field disabled</button>

    <output data-testid="submitted">{{ submitted }}</output>
    <output data-testid="last-change">{{ lastChange }}</output>
    <output data-testid="change-count">{{ changeCount }}</output>
    <output data-testid="last-complete">{{ lastComplete }}</output>
    <output data-testid="complete-count">{{ completeCount }}</output>
    <output data-testid="model-value">{{ model }}</output>
    <output data-testid="exposed-read">{{ exposedRead }}</output>
  </div>
</template>
