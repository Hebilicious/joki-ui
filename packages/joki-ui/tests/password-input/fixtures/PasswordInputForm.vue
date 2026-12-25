<script setup lang="ts">
import { ref, shallowRef, useTemplateRef } from "vue";
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  JokiFieldSet,
  JokiPasswordInput,
  JokiPasswordInputControl,
  JokiPasswordInputToggle,
  createPasswordInputController,
  type InputValueChangeDetails,
  type PasswordInputAutoComplete,
  type PasswordInputVisibleChangeDetails,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly controlled?: boolean;
    readonly controlledVisible?: boolean;
    readonly defaultVisible?: boolean;
    readonly defaultValue?: string | undefined;
    readonly initialValue?: string;
    readonly initialVisible?: boolean;
    readonly cancelVisible?: boolean;
    readonly cancelValue?: boolean;
    readonly cancelReset?: boolean;
    readonly rejectControlledVisible?: boolean;
    readonly rejectControlledValue?: boolean;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly autoComplete?: PasswordInputAutoComplete;
    readonly toggleAs?: string;
    readonly explicitControlId?: string | undefined;
  }>(),
  {
    controlled: false,
    controlledVisible: false,
    defaultVisible: false,
    defaultValue: undefined,
    initialValue: "",
    initialVisible: false,
    cancelVisible: false,
    cancelValue: false,
    cancelReset: false,
    rejectControlledVisible: false,
    rejectControlledValue: false,
    disabled: false,
    readonly: false,
    required: false,
    autoComplete: "current-password",
    toggleAs: "button",
    explicitControlId: undefined,
  },
);

const controller = createPasswordInputController();
const rootRef = useTemplateRef<InstanceType<typeof JokiPasswordInput>>("passwordRoot");

const passwordModel = shallowRef(props.initialValue);
const visibleModel = shallowRef(props.initialVisible);
const fieldDisabled = shallowRef(false);
const fieldsetDisabled = shallowRef(false);
const lastAction = shallowRef("");
const submitSummary = shallowRef("");
const submitTypeObserved = shallowRef("");
const helperClicks = ref(0);

function onValueChange(value: string, details: InputValueChangeDetails): void {
  if (props.cancelValue || (props.cancelReset && details.reason === "reset")) {
    details.cancel();
    return;
  }
  lastAction.value = `value:${value}:${details.reason}`;
}

function onVisibleChange(visible: boolean, details: PasswordInputVisibleChangeDetails): void {
  if (props.cancelVisible) {
    details.cancel();
    return;
  }
  lastAction.value = `visible:${visible}:${details.reason}`;
}

function onUpdateValue(next: string): void {
  if (!props.rejectControlledValue) {
    passwordModel.value = next;
  }
}

function onUpdateVisible(next: boolean): void {
  if (!props.rejectControlledVisible) {
    visibleModel.value = next;
  }
}

function onSubmit(event: SubmitEvent): void {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  const input = form.querySelector<HTMLInputElement>("input[name='password']");
  submitTypeObserved.value = input?.type ?? "";
  const data = new FormData(form);
  submitSummary.value = Array.from(data.entries())
    .map(([key, value]) => `${key}=${String(value)}`)
    .join("&");
}
</script>

<template>
  <form aria-label="Sign in" data-testid="password-form" @submit="onSubmit">
    <JokiFieldSet :disabled="fieldsetDisabled">
      <legend>Account</legend>

      <JokiField name="password" :disabled="fieldDisabled">
        <JokiFieldLabel data-testid="password-label">Password</JokiFieldLabel>
        <p id="extra-pw-hint">Use a passphrase.</p>

        <JokiPasswordInput
          ref="passwordRoot"
          v-slot="{ visible, capsLock }"
          data-testid="password-root"
          :model-value="props.controlled ? passwordModel : undefined"
          :default-value="props.defaultValue"
          :visible="props.controlledVisible ? visibleModel : undefined"
          :default-visible="props.defaultVisible"
          :auto-complete="props.autoComplete"
          :disabled="props.disabled"
          :readonly="props.readonly"
          :required="props.required"
          :controller="controller"
          @update:model-value="onUpdateValue"
          @value-change="onValueChange"
          @update:visible="onUpdateVisible"
          @visible-change="onVisibleChange"
        >
          <span data-testid="password-prefix" aria-hidden="true">Lock</span>
          <JokiPasswordInputControl
            :id="props.explicitControlId"
            data-testid="password-control"
            aria-describedby="extra-pw-hint"
            minlength="8"
          />
          <button type="button" data-testid="helper-btn" @click="helperClicks++">Help</button>
          <JokiPasswordInputToggle
            :as="props.toggleAs"
            data-testid="password-toggle"
            aria-label="Show password"
          >
            {{ visible ? "Hide" : "Show" }}
          </JokiPasswordInputToggle>
          <span v-if="capsLock" data-testid="capslock-hint">Caps Lock is on</span>
        </JokiPasswordInput>

        <JokiFieldDescription>At least 8 characters.</JokiFieldDescription>
        <JokiFieldError match="valueMissing">Password is required.</JokiFieldError>
        <JokiFieldError match="tooShort">Enter at least 8 characters.</JokiFieldError>
      </JokiField>
    </JokiFieldSet>

    <button type="submit">Sign in</button>
    <button type="reset">Reset</button>
  </form>

  <button type="button">After</button>
  <button type="button" @click="controller.toggleVisible()">Controller toggle</button>
  <button type="button" @click="controller.setValue('secret123')">Controller set</button>
  <button type="button" @click="controller.clear()">Controller clear</button>
  <button type="button" @click="controller.focus()">Controller focus</button>
  <button type="button" @click="rootRef?.setVisible(true)">Expose show</button>
  <button type="button" @click="fieldDisabled = !fieldDisabled">Toggle field disabled</button>
  <button type="button" @click="fieldsetDisabled = !fieldsetDisabled">Toggle fieldset disabled</button>
  <button type="button" @click="passwordModel = 'external1'">Set model value</button>
  <button type="button" @click="visibleModel = !visibleModel">Flip model visible</button>

  <output data-testid="last-action">{{ lastAction }}</output>
  <output data-testid="submit-summary">{{ submitSummary }}</output>
  <output data-testid="submit-type">{{ submitTypeObserved }}</output>
  <output data-testid="password-model">{{ passwordModel }}</output>
  <output data-testid="visible-model">{{ String(visibleModel) }}</output>
  <output data-testid="helper-clicks">{{ helperClicks }}</output>
</template>
