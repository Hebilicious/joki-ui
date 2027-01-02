<script setup lang="ts">
import { computed, ref } from "vue";
import JokiCommand from "../../../src/command/JokiCommand.vue";
import JokiCommandInput from "../../../src/command/JokiCommandInput.vue";
import JokiCommandItem from "../../../src/command/JokiCommandItem.vue";
import JokiCommandList from "../../../src/command/JokiCommandList.vue";
import JokiCommandPage from "../../../src/command/JokiCommandPage.vue";
import type { CommandItemData } from "../../../src/command/command-context.js";

const pages = ref<string[]>([]);

const rootItems: readonly CommandItemData[] = [{ label: "Theme", page: "theme" }];
const themeItems: readonly CommandItemData[] = [{ label: "Dark" }];
const items = computed(() => (pages.value.at(-1) === "theme" ? themeItems : rootItems));
</script>

<template>
  <JokiCommand v-model:pages="pages" :items="items">
    <JokiCommandInput aria-label="Palette search" />
    <JokiCommandList aria-label="Palette commands">
      <JokiCommandPage>
        <JokiCommandItem v-for="(item, index) in items" :key="item.label" :index="index">
          {{ item.label }}
        </JokiCommandItem>
      </JokiCommandPage>
      <JokiCommandPage value="theme">
        <JokiCommandItem v-for="(item, index) in items" :key="item.label" :index="index">
          {{ item.label }}
        </JokiCommandItem>
      </JokiCommandPage>
    </JokiCommandList>
  </JokiCommand>
  <output data-testid="mutable-pages">{{ JSON.stringify(pages) }}</output>
</template>
