<script setup lang="ts">
import { shallowRef, useTemplateRef } from "vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
import JokiTextarea from "../../../src/textarea/JokiTextarea.vue";
import type { TextareaSubmitDetails, TextareaSubmitOn } from "../../../src/textarea/use-joki-textarea.js";

const props = withDefaults(
  defineProps<{
    readonly initialText?: string;
    readonly defaultValue?: string | undefined;
    readonly controlled?: boolean;
    readonly autoResize?: boolean;
    readonly submitOn?: TextareaSubmitOn;
    readonly withSubmitHandler?: boolean;
    readonly withForm?: boolean;
    readonly maxHeight?: string | undefined;
    readonly required?: boolean;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly invalid?: boolean | undefined;
  }>(),
  {
    initialText: "",
    defaultValue: undefined,
    controlled: true,
    autoResize: true,
    submitOn: "none",
    withSubmitHandler: false,
    withForm: true,
    maxHeight: undefined,
    required: false,
    disabled: false,
    readonly: false,
    invalid: undefined,
  },
);

const text = shallowRef(props.initialText);
const formSubmits = shallowRef(0);
const lastFormData = shallowRef("");
const handlerSubmits = shallowRef<readonly string[]>([]);
const textareaRef = useTemplateRef<InstanceType<typeof JokiTextarea>>("textareaRef");

function onFormSubmit(event: Event): void {
  event.preventDefault();
  formSubmits.value += 1;
  const form = event.currentTarget as HTMLFormElement;
  lastFormData.value = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
}

function handleSubmit(value: string, _details: TextareaSubmitDetails): void {
  handlerSubmits.value = [...handlerSubmits.value, value];
}

function setFromCode(value: string): void {
  text.value = value;
}

function focusTextarea(): void {
  textareaRef.value?.focus();
}
</script>

<template>
  <form v-if="props.withForm" data-testid="textarea-form" @submit="onFormSubmit">
    <JokiField name="notes" :disabled="props.disabled" :invalid="props.invalid">
      <JokiFieldLabel>Notes</JokiFieldLabel>
      <JokiTextarea
        v-if="props.controlled && props.withSubmitHandler"
        ref="textareaRef"
        v-model="text"
        :default-value="props.defaultValue"
        :auto-resize="props.autoResize"
        :submit-on="props.submitOn"
        :required="props.required"
        :readonly="props.readonly"
        rows="1"
        :style="{ width: '240px', boxSizing: 'border-box', lineHeight: '20px', maxHeight: props.maxHeight }"
        @submit="handleSubmit"
      />
      <JokiTextarea
        v-else-if="props.controlled"
        ref="textareaRef"
        v-model="text"
        :default-value="props.defaultValue"
        :auto-resize="props.autoResize"
        :submit-on="props.submitOn"
        :required="props.required"
        :readonly="props.readonly"
        rows="1"
        :style="{ width: '240px', boxSizing: 'border-box', lineHeight: '20px', maxHeight: props.maxHeight }"
      />
      <JokiTextarea
        v-else
        ref="textareaRef"
        :default-value="props.defaultValue"
        :auto-resize="props.autoResize"
        :submit-on="props.submitOn"
        :required="props.required"
        :readonly="props.readonly"
        rows="1"
        :style="{ width: '240px', boxSizing: 'border-box', lineHeight: '20px', maxHeight: props.maxHeight }"
      />
      <JokiFieldDescription>Add any extra details.</JokiFieldDescription>
      <JokiFieldError>Notes are required.</JokiFieldError>
    </JokiField>
    <button type="submit">Submit</button>
    <button type="reset">Reset</button>
  </form>
  <div v-else>
    <JokiTextarea
      v-if="props.withSubmitHandler"
      v-model="text"
      aria-label="Standalone notes"
      :auto-resize="props.autoResize"
      :submit-on="props.submitOn"
      rows="1"
      :style="{ width: '240px', boxSizing: 'border-box', lineHeight: '20px', maxHeight: props.maxHeight }"
      @submit="handleSubmit"
    />
    <JokiTextarea
      v-else
      v-model="text"
      aria-label="Standalone notes"
      :auto-resize="props.autoResize"
      :submit-on="props.submitOn"
      rows="1"
      :style="{ width: '240px', boxSizing: 'border-box', lineHeight: '20px', maxHeight: props.maxHeight }"
    />
  </div>

  <button type="button" @click="setFromCode('Line 1\nLine 2\nLine 3\nLine 4\nLine 5')">Write multiline</button>
  <button type="button" @click="setFromCode('')">Clear from code</button>
  <button type="button" @click="focusTextarea">Focus textarea</button>

  <output data-testid="model-value">{{ text }}</output>
  <output data-testid="form-submits">{{ formSubmits }}</output>
  <output data-testid="form-data">{{ lastFormData }}</output>
  <output data-testid="handler-submits">{{ handlerSubmits.join("|") }}</output>
</template>
