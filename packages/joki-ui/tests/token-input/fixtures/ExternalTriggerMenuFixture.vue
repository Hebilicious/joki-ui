<script setup lang="ts">
import {
  JokiTokenInput,
  JokiTokenInputEditor,
  JokiTriggerMenu,
  JokiTriggerMenuContent,
  JokiTriggerMenuItem,
  JokiTriggerMenuList,
  type TokenInputController,
  type TriggerDefinition,
} from "../../../src/index.js";

const props = defineProps<{
  readonly controller: TokenInputController;
}>();

const triggers: readonly TriggerDefinition[] = [
  { char: "@", type: "file", items: [{ value: "src/a.ts", label: "a.ts" }] },
];
</script>

<template>
  <div>
    <JokiTokenInput :controller="props.controller">
      <JokiTokenInputEditor aria-label="Prompt" />
    </JokiTokenInput>
    <JokiTriggerMenu :triggers="triggers" :editor="props.controller.editor">
      <template #default="{ items }">
        <JokiTriggerMenuContent>
          <JokiTriggerMenuList aria-label="Prompt">
            <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
              {{ item.label }}
            </JokiTriggerMenuItem>
          </JokiTriggerMenuList>
        </JokiTriggerMenuContent>
      </template>
    </JokiTriggerMenu>
  </div>
</template>
