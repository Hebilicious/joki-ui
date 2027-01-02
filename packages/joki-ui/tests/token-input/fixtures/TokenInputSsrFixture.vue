<script setup lang="ts">
import {
  JokiTokenInput,
  JokiTokenInputEditor,
  JokiTokenInputToken,
  JokiTokenInputTokenRemove,
  JokiTriggerMenu,
  JokiTriggerMenuContent,
  JokiTriggerMenuItem,
  JokiTriggerMenuList,
  type TriggerDefinition,
} from "../../../src/index.js";
import { fromText } from "../../../src/token/index.js";

const props = withDefaults(
  defineProps<{
    readonly initialText?: string;
  }>(),
  {
    initialText: "Summarize [@a.ts](file:src/a.ts) please",
  },
);

const triggers: readonly TriggerDefinition[] = [
  {
    char: "@",
    type: "file",
    items: [
      { value: "src/a.ts", label: "a.ts" },
      { value: "src/b.ts", label: "b.ts" },
    ],
  },
];

const defaultValue = fromText(props.initialText);
</script>

<template>
  <form>
    <JokiTokenInput :default-value="defaultValue" name="prompt">
      <JokiTriggerMenu :triggers="triggers">
        <template #default="{ items }">
          <JokiTokenInputEditor aria-label="Prompt" placeholder="Ask anything" />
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
  </form>
</template>
