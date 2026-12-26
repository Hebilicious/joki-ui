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
  type OtpInputTextAlign,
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
    readonly inputMode?: OtpInputMode | undefined;
    readonly textAlign?: OtpInputTextAlign;
    readonly mask?: boolean | string;
    readonly autoComplete?: string;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly name?: string;
    readonly externalForm?: boolean;
    readonly withField?: boolean;
    readonly fieldInvalid?: boolean | undefined;
    readonly cancelChar?: string | undefined;
    readonly dir?: "ltr" | "rtl";
    readonly badgeSpace?: string | undefined;
    readonly customId?: string | undefined;
    readonly customAriaDescribedBy?: string | undefined;
  }>(),
  {
    controlled: false,
    initialModel: "",
    rejectControlled: false,
    defaultValue: undefined,
    length: 6,
    pattern: "digits",
    inputMode: undefined,
    textAlign: "start",
    mask: false,
    autoComplete: "one-time-code",
    disabled: false,
    readonly: false,
    required: false,
    name: "code",
    externalForm: false,
    withField: false,
    fieldInvalid: undefined,
    cancelChar: undefined,
    dir: "ltr",
    badgeSpace: undefined,
    customId: undefined,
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

const firstHalf = computed(() => {
  const split = Math.floor(props.length / 2);
  return Array.from({ length: split }, (_, index) => index);
});

const secondHalf = computed(() => {
  const split = Math.floor(props.length / 2);
  return Array.from({ length: props.length - split }, (_, index) => split + index);
});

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
  const form = event.currentTarget as HTMLFormElement;
  const data = new FormData(form);
  const entry = data.get(props.name);
  submitted.value = typeof entry === "string" ? entry : "";
}
</script>

<template>
  <div :dir="props.dir" style="padding: 16px">
    <button type="button">Before</button>

    <form
      id="otp-form"
      aria-label="Verify"
      @submit="handleSubmit"
    >
      <fieldset :disabled="fieldsetDisabled">
        <JokiField
          v-if="props.withField"
          :name="props.name"
          :disabled="fieldDisabled"
          :invalid="props.fieldInvalid"
        >
          <JokiFieldLabel data-testid="otp-label">Verification code</JokiFieldLabel>
          <JokiOtpInput
            ref="otp"
            data-testid="otp-root"
            :id="props.customId"
            :aria-describedby="props.customAriaDescribedBy"
            :model-value="props.controlled ? model : undefined"
            :default-value="props.defaultValue"
            :length="props.length"
            :pattern="props.pattern"
            :input-mode="props.inputMode"
            :text-align="props.textAlign"
            :mask="props.mask"
            :auto-complete="props.autoComplete"
            :disabled="props.disabled"
            :readonly="props.readonly"
            :required="props.required"
            :controller="controller"
            :style="
              props.badgeSpace !== undefined
                ? { display: 'inline-flex', gap: '8px', '--joki-otp-badge-space': props.badgeSpace }
                : { display: 'inline-flex', gap: '8px' }
            "
            @update:model-value="handleUpdateModel"
            @value-change="handleValueChange"
            @complete="handleComplete"
          >
            <JokiOtpInputGroup data-testid="otp-group" style="display: inline-flex; gap: 4px">
              <JokiOtpInputSlot
                v-for="index in firstHalf"
                :key="index"
                :index="index"
                data-testid="otp-slot"
                style="width: 40px; height: 40px; display: inline-flex; align-items: center; justify-content: center"
              />
            </JokiOtpInputGroup>
            <JokiOtpInputSeparator data-testid="otp-separator">-</JokiOtpInputSeparator>
            <JokiOtpInputGroup style="display: inline-flex; gap: 4px">
              <JokiOtpInputSlot
                v-for="index in secondHalf"
                :key="index"
                :index="index"
                data-testid="otp-slot"
                style="width: 40px; height: 40px; display: inline-flex; align-items: center; justify-content: center"
              />
            </JokiOtpInputGroup>
          </JokiOtpInput>
          <JokiFieldDescription>Enter the 6-digit code.</JokiFieldDescription>
          <JokiFieldError match="valueMissing">Code is required.</JokiFieldError>
          <JokiFieldError match="tooShort">Code is too short.</JokiFieldError>
          <JokiFieldError match="patternMismatch">Enter all 6 digits.</JokiFieldError>
          <JokiFieldError :match="props.fieldInvalid">Invalid code.</JokiFieldError>
        </JokiField>

        <JokiOtpInput
          v-else-if="!props.externalForm"
          ref="otp"
          data-testid="otp-root"
          aria-label="Verification code"
          :id="props.customId"
          :aria-describedby="props.customAriaDescribedBy"
          :model-value="props.controlled ? model : undefined"
          :default-value="props.defaultValue"
          :length="props.length"
          :pattern="props.pattern"
          :input-mode="props.inputMode"
          :text-align="props.textAlign"
          :mask="props.mask"
          :auto-complete="props.autoComplete"
          :disabled="props.disabled"
          :readonly="props.readonly"
          :required="props.required"
          :name="props.name"
          :controller="controller"
          :style="
            props.badgeSpace !== undefined
              ? { display: 'inline-flex', gap: '8px', '--joki-otp-badge-space': props.badgeSpace }
              : { display: 'inline-flex', gap: '8px' }
          "
          @update:model-value="handleUpdateModel"
          @value-change="handleValueChange"
          @complete="handleComplete"
        >
          <JokiOtpInputGroup data-testid="otp-group" style="display: inline-flex; gap: 4px">
            <JokiOtpInputSlot
              v-for="index in firstHalf"
              :key="index"
              :index="index"
              data-testid="otp-slot"
              style="width: 40px; height: 40px; display: inline-flex; align-items: center; justify-content: center"
            />
          </JokiOtpInputGroup>
          <JokiOtpInputSeparator data-testid="otp-separator">-</JokiOtpInputSeparator>
          <JokiOtpInputGroup style="display: inline-flex; gap: 4px">
            <JokiOtpInputSlot
              v-for="index in secondHalf"
              :key="index"
              :index="index"
              data-testid="otp-slot"
              style="width: 40px; height: 40px; display: inline-flex; align-items: center; justify-content: center"
            />
          </JokiOtpInputGroup>
        </JokiOtpInput>
      </fieldset>

      <button type="submit">Verify</button>
      <button type="reset">Reset</button>
    </form>

    <JokiOtpInput
      v-if="props.externalForm"
      ref="otp"
      data-testid="otp-root"
      aria-label="Verification code"
      form="otp-form"
      :name="props.name"
      :length="props.length"
      :default-value="props.defaultValue"
      :controller="controller"
      style="display: inline-flex; gap: 4px"
      @value-change="handleValueChange"
      @complete="handleComplete"
    >
      <JokiOtpInputGroup data-testid="otp-group" style="display: inline-flex; gap: 4px">
        <JokiOtpInputSlot
          v-for="index in props.length"
          :key="index - 1"
          :index="index - 1"
          data-testid="otp-slot"
          style="width: 40px; height: 40px; display: inline-flex; align-items: center; justify-content: center"
        />
      </JokiOtpInputGroup>
    </JokiOtpInput>

    <div v-if="props.customAriaDescribedBy" :id="props.customAriaDescribedBy">Extra hint.</div>

    <button type="button" @click="controller.setValue('654321')">Fill code</button>
    <button type="button" @click="controller.clear()">Clear code</button>
    <button type="button" @click="controller.focus()">Focus code</button>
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
