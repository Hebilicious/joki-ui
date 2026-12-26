<script setup lang="ts">
import { computed, shallowRef } from "vue";
import {
  JokiTokenInput,
  JokiTokenInputEditor,
  JokiTokenInputToken,
  JokiTokenInputTokenRemove,
  JokiTriggerMenu,
  JokiTriggerMenuContent,
  JokiTriggerMenuItem,
  JokiTriggerMenuList,
  fromText,
  toText,
  type JokiTriggerMenuItemData,
  type TokenCodec,
  type TokenDeletion,
  type TokenInputController,
  type TokenInputCopyMode,
  type TokenInputSubmitShortcut,
  type TokenInputValue,
  type TokenInputValueChangeDetails,
  type TokenInsert,
  type TriggerDefinition,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly initialText?: string | undefined;
    readonly defaultValue?: TokenInputValue | undefined;
    readonly controlled?: boolean;
    readonly cloneControlledUpdates?: boolean;
    readonly rejectControlledUpdates?: boolean;
    readonly submitShortcut?: TokenInputSubmitShortcut;
    readonly tokenDeletion?: TokenDeletion;
    readonly copy?: TokenInputCopyMode;
    readonly codec?: TokenCodec | undefined;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly otherForm?: boolean;
    readonly useFormSubmit?: boolean;
    readonly useTokenSlot?: boolean;
    readonly pending?: boolean;
    readonly failPending?: boolean;
    readonly pendingDeferred?: PromiseLike<void | Partial<TokenInsert>> | undefined;
    readonly controller?: TokenInputController | undefined;
    readonly dir?: "ltr" | "rtl";
    readonly placeholder?: string;
    readonly onValueChangeSpy?: ((value: TokenInputValue, details: TokenInputValueChangeDetails) => void) | undefined;
  }>(),
  {
    initialText: undefined,
    defaultValue: undefined,
    controlled: false,
    cloneControlledUpdates: false,
    rejectControlledUpdates: false,
    submitShortcut: "enter",
    tokenDeletion: "whole",
    copy: "codec",
    codec: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: "prompt",
    form: undefined,
    otherForm: false,
    useFormSubmit: false,
    useTokenSlot: true,
    pending: false,
    failPending: false,
    pendingDeferred: undefined,
    controller: undefined,
    dir: "ltr",
    placeholder: "Ask anything",
    onValueChangeSpy: undefined,
  },
);

const FILES: readonly JokiTriggerMenuItemData[] = [
  { value: "src/a.ts", label: "a.ts" },
  { value: "src/b.ts", label: "b.ts" },
  { value: "src/c.ts", label: "c.ts" },
];

const triggers: readonly TriggerDefinition[] = [{ char: "@", type: "file", items: FILES }];

const initial = props.defaultValue ?? (props.initialText !== undefined ? fromText(props.initialText, props.codec) : []);
const controlledValue = shallowRef<TokenInputValue>(initial);
const submittedText = shallowRef("");
const lastActionText = shallowRef("");

const effectiveFormAttr = computed(() => (props.otherForm ? "other-form" : props.form));

function handleValueChange(value: TokenInputValue, details: TokenInputValueChangeDetails): void {
  props.onValueChangeSpy?.(value, details);
  if (!details.canceled) {
    lastActionText.value = `${details.reason}:${toText(value, props.codec)}`;
  }
}

function handleUpdateModelValue(value: TokenInputValue): void {
  if (props.controlled && !props.rejectControlledUpdates) {
    controlledValue.value = props.cloneControlledUpdates ? [...value] : value;
  }
}

const submitHandler = computed(() =>
  props.useFormSubmit || props.otherForm
    ? undefined
    : (value: TokenInputValue) => {
        submittedText.value = toText(value, props.codec);
      },
);

function handleMainFormSubmit(event: Event): void {
  event.preventDefault();
  const data = new FormData(event.currentTarget as HTMLFormElement);
  submittedText.value = String(data.get(props.name ?? "prompt") ?? "");
}

function handleOtherFormSubmit(event: Event): void {
  event.preventDefault();
  const data = new FormData(event.currentTarget as HTMLFormElement);
  submittedText.value = `other:${String(data.get(props.name ?? "prompt") ?? "")}`;
}

function handleSelect(): void | PromiseLike<void | Partial<TokenInsert>> {
  if (props.pendingDeferred !== undefined) return props.pendingDeferred;
  if (!props.pending) return undefined;
  return new Promise<Partial<TokenInsert>>((resolve, reject) => {
    setTimeout(() => {
      if (props.failPending) reject(new Error("failed"));
      else resolve({ label: "Loaded" });
    }, 30);
  });
}
</script>

<template>
  <div :dir="props.dir">
    <form id="main-form" @submit="handleMainFormSubmit">
      <JokiTokenInput
        :model-value="props.controlled ? controlledValue : undefined"
        :default-value="props.controlled ? undefined : initial"
        :submit-shortcut="props.submitShortcut"
        :token-deletion="props.tokenDeletion"
        :copy="props.copy"
        :codec="props.codec"
        :disabled="props.disabled"
        :readonly="props.readonly"
        :required="props.required"
        :name="props.name"
        :form="effectiveFormAttr"
        :controller="props.controller"
        :on-submit="submitHandler"
        @update:model-value="handleUpdateModelValue"
        @value-change="handleValueChange"
      >
        <JokiTriggerMenu :triggers="triggers" :on-select="handleSelect">
          <template #default="{ items }">
            <JokiTokenInputEditor
              aria-label="Prompt"
              :placeholder="props.placeholder"
              style="min-width: 240px; min-height: 28px; padding: 4px"
            />
            <JokiTriggerMenuContent>
              <JokiTriggerMenuList aria-label="Prompt">
                <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
                  {{ item.label }}
                </JokiTriggerMenuItem>
              </JokiTriggerMenuList>
            </JokiTriggerMenuContent>
          </template>
        </JokiTriggerMenu>

        <template v-if="props.useTokenSlot" #token="{ token }">
          <JokiTokenInputToken>
            {{ token.label }}
            <JokiTokenInputTokenRemove>×</JokiTokenInputTokenRemove>
          </JokiTokenInputToken>
        </template>
      </JokiTokenInput>
      <button type="submit">Send</button>
    </form>

    <form v-if="props.otherForm" id="other-form" @submit="handleOtherFormSubmit">
      <button type="submit">Other send</button>
    </form>

    <textarea aria-label="Scratch" />
    <output role="status" aria-label="Submitted">{{ submittedText }}</output>
    <output role="status" aria-label="LastAction">{{ lastActionText }}</output>
  </div>
</template>
