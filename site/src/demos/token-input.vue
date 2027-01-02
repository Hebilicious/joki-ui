<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiTokenInput,
  JokiTokenInputEditor,
  JokiTokenInputToken,
  JokiTokenInputTokenRemove,
  JokiTriggerMenu,
  JokiTriggerMenuContent,
  JokiTriggerMenuItem,
  type TokenInputValue,
} from "joki-ui";
import { toText } from "joki-ui/token";

const value = ref<TokenInputValue>([
  "Review ",
  { type: "file", value: "dialog.vue", label: "dialog.vue" },
  " with @",
]);

const files = [
  { value: "popover.vue", label: "popover.vue" },
  { value: "tabs.vue", label: "tabs.vue" },
  { value: "menu.vue", label: "menu.vue" },
] as const;
</script>

<template>
  <div class="jk-stack">
    <JokiTokenInput v-model="value">
      <JokiTriggerMenu :triggers="[{ char: '@', type: 'file', items: files }]">
        <template #default="{ items }">
          <JokiTokenInputEditor class="jk-input" style="min-height: 76px; line-height: 1.7" aria-label="Prompt editor" placeholder="Type @ to insert a token…" />
          <JokiTriggerMenuContent class="jk-panel">
            <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index" class="jk-item">
              @{{ item.label }}
            </JokiTriggerMenuItem>
          </JokiTriggerMenuContent>
        </template>
      </JokiTriggerMenu>
      <template #token="{ token }">
        <JokiTokenInputToken class="jk-code-pill" style="display: inline-flex; align-items: center; gap: 4px; margin: 0 2px">
          <span>@{{ token.label }}</span>
          <JokiTokenInputTokenRemove style="cursor: pointer">×</JokiTokenInputTokenRemove>
        </JokiTokenInputToken>
      </template>
    </JokiTokenInput>
    <span class="jk-muted">Codec: <code>{{ toText(value) }}</code></span>
  </div>
</template>
