<script setup lang="ts">
import { computed, onBeforeUpdate, useId, useSlots, useTemplateRef, watch } from "vue";
import { useFieldControl } from "../field/field-context.js";
import { provideFamily } from "../shared/context.js";
import { HIDDEN_INPUT_STYLE } from "../shared/form.js";
import { TEXT_EDITOR, type Token } from "../shared/text-editor.js";
import type { UndoStackOptions } from "../shared/undo-stack.js";
import {
  TOKEN_INPUT,
  type TokenDeletion,
  type TokenInputController,
  type TokenInputCopyMode,
  type TokenInputSubmitDetails,
  type TokenInputSubmitShortcut,
  type TokenInputTokenState,
  type TokenInputValueChangeDetails,
} from "./token-input-context.js";
import type { TokenCodec, TokenInputValue } from "./token-input-model.js";
import TokenScope from "./TokenScope.vue";
import { useJokiTokenInput } from "./use-joki-token-input.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: TokenInputValue | undefined;
    /** Initial value when uncontrolled, and the value restored on form reset. */
    readonly defaultValue?: TokenInputValue | undefined;
    /** Keyboard shortcut that submits: `"enter"` (Shift+Enter inserts a newline) or `"mod+enter"`. */
    readonly submitShortcut?: TokenInputSubmitShortcut;
    readonly tokenDeletion?: TokenDeletion;
    readonly copy?: TokenInputCopyMode;
    readonly codec?: TokenCodec | undefined;
    /** Screen-reader description appended to each token's label. */
    readonly getTokenDescription?: ((token: Token) => string) | undefined;
    readonly history?: UndoStackOptions | undefined;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    /** Form field name. Falls back to an enclosing `JokiField`'s `name`. */
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly controller?: TokenInputController | undefined;
    /** Runs on the submit shortcut instead of calling `form.requestSubmit()`. Binds to `@submit`. */
    readonly onSubmit?: ((value: TokenInputValue, details: TokenInputSubmitDetails) => void) | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    submitShortcut: "enter",
    tokenDeletion: "whole",
    copy: "codec",
    codec: undefined,
    getTokenDescription: undefined,
    history: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    form: undefined,
    controller: undefined,
    onSubmit: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: TokenInputValue];
  valueChange: [value: TokenInputValue, details: TokenInputValueChangeDetails];
}>();

defineSlots<{
  default?(scope: {
    readonly value: TokenInputValue;
    readonly empty: boolean;
    readonly disabled: boolean;
    readonly readonly: boolean;
    readonly canUndo: boolean;
    readonly canRedo: boolean;
  }): unknown;
  token?(scope: TokenInputTokenState): unknown;
}>();

const slots = useSlots();
const field = useFieldControl();
const formInput = useTemplateRef<HTMLTextAreaElement>("formInput");
const uid = useId();

const effectiveName = computed(() => props.name ?? field?.name());
const effectiveRequired = computed(() => props.required || Boolean(field?.required()));
const hasFormInput = computed(() => Boolean(effectiveName.value || effectiveRequired.value || props.form));

const tokenInput = useJokiTokenInput({
  id: `joki-token-input-${uid}`,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  submitShortcut: () => props.submitShortcut,
  tokenDeletion: () => props.tokenDeletion,
  copy: () => props.copy,
  codec: () => props.codec,
  getTokenDescription: () => props.getTokenDescription,
  history: () => props.history,
  disabled: () => props.disabled || Boolean(field?.disabled()),
  readonly: () => props.readonly,
  required: () => effectiveRequired.value,
  name: () => effectiveName.value,
  form: () => props.form,
  controller: () => props.controller,
  onSubmit: () => props.onSubmit,
  onUpdateModelValue: (value) => emit("update:modelValue", value),
  onValueChange: (value, details) => emit("valueChange", value, details),
  onValidityChange: field !== null ? () => field.checkValidity() : undefined,
});

tokenInput.setCustomTokens(Boolean(slots.token));
onBeforeUpdate(() => {
  tokenInput.setCustomTokens(Boolean(slots.token));
});

watch(
  formInput,
  (el) => {
    tokenInput.bindFormInput(el);
  },
  { flush: "post" },
);

provideFamily(TOKEN_INPUT, tokenInput.family);
provideFamily(TEXT_EDITOR, () => tokenInput.family.editor);

function onFormInputInvalid(): void {
  tokenInput.family.focus();
}

function onFormInputFocus(): void {
  tokenInput.family.focus();
}

defineExpose({
  getValue: tokenInput.family.getValue,
  setValue: tokenInput.family.setValue,
  getText: tokenInput.family.getText,
  getLabel: tokenInput.family.getLabel,
  insert: tokenInput.family.insert,
  updateToken: tokenInput.family.updateToken,
  removeToken: tokenInput.family.removeToken,
  undo: tokenInput.family.undo,
  redo: tokenInput.family.redo,
  canUndo: tokenInput.family.canUndo,
  canRedo: tokenInput.family.canRedo,
  clear: tokenInput.family.clear,
  focus: tokenInput.family.focus,
  editor: tokenInput.family.editor,
});
</script>

<template>
  <slot
    :value="tokenInput.family.value.value"
    :empty="tokenInput.family.empty()"
    :disabled="tokenInput.family.disabled()"
    :readonly="tokenInput.family.readonly()"
    :can-undo="tokenInput.canUndoState.value"
    :can-redo="tokenInput.canRedoState.value"
  />
  <template v-if="slots.token">
    <template v-for="entry in tokenInput.hosts.value" :key="entry.id">
      <Teleport :to="entry.host">
        <TokenScope :root-id="tokenInput.family.id" :token-id="entry.id">
          <slot name="token" v-bind="tokenInput.family.tokenState(entry.id)" />
        </TokenScope>
      </Teleport>
    </template>
  </template>
  <textarea
    v-if="hasFormInput"
    ref="formInput"
    :name="effectiveName"
    :form="props.form"
    :required="effectiveRequired || undefined"
    :disabled="tokenInput.family.disabled() || undefined"
    :value="tokenInput.codecText.value"
    aria-hidden="true"
    tabindex="-1"
    :style="HIDDEN_INPUT_STYLE"
    @invalid="onFormInputInvalid"
    @focus="onFormInputFocus"
  />
</template>
