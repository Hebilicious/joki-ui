<script setup lang="ts">
import { ref } from "vue";
import { JokiTree } from "../../../src/index.js";
const props = defineProps<{ multiple?: boolean; initial?: string[] }>();
const selection = ref<string | string[] | null>(props.multiple ? [] : null);
const expanded = ref(props.initial ?? []);
const items = [
  {
    value: "src",
    label: "Source",
    children: [
      { value: "lib", label: "Library", children: [{ value: "js", label: "Main" }] },
      { value: "test", label: "Tests" },
    ],
  },
  { value: "docs", label: "Docs", children: [{ value: "intro", label: "Intro" }] },
  { value: "lock", label: "Locked", disabled: true },
  { value: "readme", label: "Readme" },
];
</script>
<template>
  <JokiTree
    aria-label="Files"
    v-model="selection"
    v-model:expanded="expanded"
    :items="items"
    :multiple="props.multiple"
    current="readme"
  />
  <output>{{ JSON.stringify(selection) }}</output>
  <span data-testid="open">{{ expanded.join(",") }}</span>
  <button @click="expanded = []">Collapse</button>
</template>
