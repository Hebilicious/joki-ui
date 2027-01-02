<script setup lang="ts">
import { shallowRef } from "vue";
import { JokiTree, type TreeItemData } from "../../../src/index.js";

const items: readonly TreeItemData[] = [
  {
    value: "src",
    label: "Source",
    children: [{ value: "main", label: "Main" }],
  },
  { value: "lock", label: "Locked", disabled: true },
  { value: "readme", label: "Readme" },
];

const selected = shallowRef<string | null>("readme");
const expanded = shallowRef<string[]>(["src"]);
</script>

<template>
  <JokiTree
    as="section"
    aria-label="Files"
    v-model="selected"
    v-model:expanded="expanded"
    :items="items"
    current="readme"
  >
    <template #default="{ item, selected: isSelected, expanded: isExpanded }">
      <span :data-slot-state="`${item.value}:${isSelected}:${isExpanded}`">{{ item.label }}</span>
    </template>
  </JokiTree>
</template>
