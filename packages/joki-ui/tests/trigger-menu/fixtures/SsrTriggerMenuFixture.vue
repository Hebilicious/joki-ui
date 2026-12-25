<script setup lang="ts">
import {
  JokiField,
  JokiFieldLabel,
  JokiTriggerMenu,
  JokiTriggerMenuContent,
  JokiTriggerMenuInput,
  JokiTriggerMenuItem,
  JokiTriggerMenuStatus,
  type TriggerDefinition,
} from "../../../src/index.js";

const triggers: readonly TriggerDefinition[] = [
  {
    char: "#",
    items: [
      { value: "DEM-12", label: "DEM-12" },
      { value: "DEM-14", label: "DEM-14" },
    ],
  },
];
</script>

<template>
  <JokiField name="description">
    <JokiFieldLabel>Description</JokiFieldLabel>
    <JokiTriggerMenu :triggers="triggers">
      <template #default="{ items }">
        <JokiTriggerMenuInput default-value="Draft" />
        <JokiTriggerMenuContent>
          <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
            {{ item.label }}
          </JokiTriggerMenuItem>
        </JokiTriggerMenuContent>
        <JokiTriggerMenuStatus />
      </template>
    </JokiTriggerMenu>
  </JokiField>
</template>
