<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiTree, type JokiTreeItemData } from "joki-ui";

const items: readonly JokiTreeItemData[] = [
  {
    value: "src",
    label: "src",
    children: [
      { value: "dialog", label: "dialog/JokiDialog.vue" },
      { value: "popover", label: "popover/JokiPopover.vue" },
    ],
  },
  {
    value: "tests",
    label: "tests",
    children: [{ value: "mbt", label: "dialog.mbt.test.ts" }],
  },
];

const selected = ref<string | null>("dialog");
const expanded = ref<string[]>(["src"]);
</script>

<template>
  <div class="jk-card" style="max-width: 340px">
    <JokiTree v-model="selected" v-model:expanded="expanded" :items="items" aria-label="Project tree">
      <template #default="{ item, level }">
        <div class="jk-item" :style="{ paddingInlineStart: `${(level - 1) * 16 + 8}px` }">
          <span>{{ item.children ? (expanded.includes(item.value) ? "▾ " : "▸ ") : "• " }}{{ item.label }}</span>
        </div>
      </template>
    </JokiTree>
    <div style="margin-top: 10px"><span class="jk-code-pill">selected: {{ selected }}</span></div>
  </div>
</template>
