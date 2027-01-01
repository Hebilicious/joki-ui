<script setup lang="ts" vapor>
import { computed, ref } from "vue";
import {
  JokiCommand,
  JokiCommandEmpty,
  JokiCommandInput,
  JokiCommandItem,
  JokiCommandList,
} from "joki-ui";

const commands = [
  { id: "new", label: "Create component" },
  { id: "theme", label: "Switch color theme" },
  { id: "docs", label: "Open /llms.txt" },
  { id: "deploy", label: "Deploy preview" },
] as const;

const query = ref("");
const last = ref("None");
const filtered = computed(() =>
  commands.filter((c) => c.label.toLowerCase().includes(query.value.trim().toLowerCase())),
);
</script>

<template>
  <div class="jk-card">
    <JokiCommand :items="filtered" @select="(item) => (last = item.label)">
      <JokiCommandInput v-model="query" class="jk-input" style="margin-bottom: 8px" placeholder="Filter commands…" aria-label="Commands" />
      <JokiCommandList aria-label="Available commands">
        <JokiCommandItem v-for="(item, index) in filtered" :key="item.id" :index="index" class="jk-item">
          {{ item.label }}
        </JokiCommandItem>
      </JokiCommandList>
      <JokiCommandEmpty class="jk-muted">No matching commands</JokiCommandEmpty>
    </JokiCommand>
    <div style="margin-top: 10px"><span class="jk-code-pill">selected: {{ last }}</span></div>
  </div>
</template>
