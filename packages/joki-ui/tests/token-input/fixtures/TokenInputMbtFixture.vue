<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiTokenInput,
  JokiTokenInputEditor,
  JokiTokenInputToken,
  JokiTokenInputTokenRemove,
  JokiTriggerMenu,
  JokiTriggerMenuContent,
  JokiTriggerMenuItem,
  JokiTriggerMenuList,
  type JokiTriggerMenuItemData,
  type TokenDeletion,
  type TokenInputController,
  type TokenInputSubmitShortcut,
  type TokenInputValue,
  type TriggerDefinition,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly controlled?: boolean;
    readonly defaultValue?: TokenInputValue;
    readonly tokenDeletion?: TokenDeletion;
    readonly submitShortcut?: TokenInputSubmitShortcut;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly controller?: TokenInputController | undefined;
  }>(),
  {
    controlled: false,
    defaultValue: () => [],
    tokenDeletion: "whole",
    submitShortcut: "enter",
    disabled: false,
    readonly: false,
    controller: undefined,
  },
);

const ITEMS: readonly JokiTriggerMenuItemData[] = [
  { value: "src/a.ts", label: "a.ts" },
  { value: "src/b.ts", label: "b.ts" },
];

const triggers: readonly TriggerDefinition[] = [{ char: "@", type: "file", items: ITEMS }];
const model = shallowRef<TokenInputValue>(props.defaultValue);
const submittedCount = shallowRef(0);

function onUpdate(next: TokenInputValue): void {
  if (props.controlled) model.value = next;
}

function onSubmit(): void {
  submittedCount.value += 1;
}
</script>

<template>
  <form id="mbt-form">
    <JokiTokenInput
      :model-value="props.controlled ? model : undefined"
      :default-value="props.defaultValue"
      :token-deletion="props.tokenDeletion"
      :submit-shortcut="props.submitShortcut"
      :history="{ groupDelay: 0 }"
      :disabled="props.disabled"
      :readonly="props.readonly"
      :controller="props.controller"
      name="prompt"
      :on-submit="onSubmit"
      @update:model-value="onUpdate"
    >
      <JokiTriggerMenu :triggers="triggers">
        <template #default="{ items }">
          <JokiTokenInputEditor aria-label="Prompt" placeholder="Type here" />
          <JokiTriggerMenuContent>
            <JokiTriggerMenuList aria-label="Prompt">
              <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
                {{ item.label }}
              </JokiTriggerMenuItem>
            </JokiTriggerMenuList>
          </JokiTriggerMenuContent>
        </template>
      </JokiTriggerMenu>
      <template #token="{ token }">
        <JokiTokenInputToken>
          {{ token.label }}
          <JokiTokenInputTokenRemove>×</JokiTokenInputTokenRemove>
        </JokiTokenInputToken>
      </template>
    </JokiTokenInput>
    <button type="reset">Reset</button>
    <output aria-label="SubmittedCount">{{ submittedCount }}</output>
  </form>
</template>
