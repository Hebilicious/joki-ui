<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiTokenInput,
  JokiTokenInputEditor,
  JokiTokenInputToken,
  JokiTokenInputTokenRemove,
  type TokenDeletion,
  type TokenInputController,
  type TokenInputValue,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly controlled?: boolean;
    readonly tokenDeletion?: TokenDeletion;
    readonly readonly?: boolean;
    readonly controller?: TokenInputController | undefined;
  }>(),
  {
    controlled: false,
    tokenDeletion: "whole",
    readonly: false,
    controller: undefined,
  },
);

const model = shallowRef<TokenInputValue>([]);

function onUpdate(next: TokenInputValue): void {
  if (props.controlled) model.value = next;
}
</script>

<template>
  <form id="mbt-form">
    <JokiTokenInput
      :model-value="props.controlled ? model : undefined"
      :default-value="[]"
      :token-deletion="props.tokenDeletion"
      :history="{ groupDelay: 0 }"
      :readonly="props.readonly"
      :controller="props.controller"
      name="prompt"
      @update:model-value="onUpdate"
    >
      <JokiTokenInputEditor aria-label="Prompt" placeholder="Type here" />
      <template #token="{ token }">
        <JokiTokenInputToken>
          {{ token.label }}
          <JokiTokenInputTokenRemove>×</JokiTokenInputTokenRemove>
        </JokiTokenInputToken>
      </template>
    </JokiTokenInput>
  </form>
</template>
