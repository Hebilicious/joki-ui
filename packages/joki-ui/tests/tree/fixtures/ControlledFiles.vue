<script setup lang="ts">
import { JokiTree } from "../../../src/index.js";

const props = defineProps<{ readonly multiple?: boolean }>();
const selection = defineModel<string | string[] | null>({ default: null });
const expanded = defineModel<string[]>("expanded", { default: () => [] });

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
  <button type="button">Outside</button>
</template>
