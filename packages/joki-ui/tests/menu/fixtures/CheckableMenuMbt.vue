<script setup lang="ts">
import JokiMenu from "../../../src/menu/JokiMenu.vue";
import JokiMenuCheckboxItem from "../../../src/menu/JokiMenuCheckboxItem.vue";
import JokiMenuContent from "../../../src/menu/JokiMenuContent.vue";
import JokiMenuRadioGroup from "../../../src/menu/JokiMenuRadioGroup.vue";
import JokiMenuRadioItem from "../../../src/menu/JokiMenuRadioItem.vue";
import JokiMenuTrigger from "../../../src/menu/JokiMenuTrigger.vue";

const open = defineModel<boolean>("open", { default: false });
const sidebar = defineModel<boolean>("sidebar", { default: true });
const sort = defineModel<string | null>("sort", { default: "name" });
</script>

<template>
  <button type="button">Elsewhere</button>
  <JokiMenu v-model:open="open" :placement="{ offset: 6, padding: 8 }">
    <JokiMenuTrigger>View</JokiMenuTrigger>
    <JokiMenuContent aria-label="View">
      <JokiMenuCheckboxItem v-model="sidebar">Sidebar</JokiMenuCheckboxItem>
      <JokiMenuCheckboxItem default-checked disabled>Locked</JokiMenuCheckboxItem>
      <JokiMenuCheckboxItem default-checked :close-on-select="true">Wrap</JokiMenuCheckboxItem>
      <JokiMenuRadioGroup v-model="sort" aria-label="Sort">
        <JokiMenuRadioItem value="name">Name</JokiMenuRadioItem>
        <JokiMenuRadioItem value="date" :close-on-select="true">Date</JokiMenuRadioItem>
      </JokiMenuRadioGroup>
    </JokiMenuContent>
  </JokiMenu>
</template>
