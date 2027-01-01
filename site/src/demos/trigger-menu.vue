<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiTriggerMenu,
  JokiTriggerMenuContent,
  JokiTriggerMenuEmpty,
  JokiTriggerMenuInput,
  JokiTriggerMenuItem,
} from "joki-ui";

const note = ref("Type @ to mention someone: ");
const people = [
  { value: "ada", label: "Ada Lovelace" },
  { value: "grace", label: "Grace Hopper" },
  { value: "linus", label: "Linus Torvalds" },
] as const;
</script>

<template>
  <div class="jk-stack">
    <JokiTriggerMenu :triggers="[{ char: '@', items: people }]">
      <template #default="{ items }">
        <JokiTriggerMenuInput v-model="note" class="jk-input" rows="3" aria-label="Note with mentions" />
        <JokiTriggerMenuContent class="jk-panel">
          <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index" class="jk-item">
            @{{ item.label }}
          </JokiTriggerMenuItem>
          <JokiTriggerMenuEmpty class="jk-muted">No matching person</JokiTriggerMenuEmpty>
        </JokiTriggerMenuContent>
      </template>
    </JokiTriggerMenu>
  </div>
</template>
