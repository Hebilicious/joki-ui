<script setup lang="ts">
import { ref } from "vue";
import JokiTree from "../../../src/tree/JokiTree.vue";
import type { TreeItemData } from "../../../src/tree/tree-context.js";

const items: readonly TreeItemData[] = [
  { value: "src", label: "Source" },
  { value: "docs", label: "Docs" },
  { value: "readme", label: "Readme" },
];

const selected = ref<string[]>([]);
</script>

<template>
  <JokiTree multiple :items="items" v-model="selected" aria-label="Bare multiple tree" />
  <output data-testid="bare-tree-value">{{ JSON.stringify(selected) }}</output>
</template>
