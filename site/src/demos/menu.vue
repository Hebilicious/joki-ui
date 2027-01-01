<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiMenu,
  JokiMenuCheckboxItem,
  JokiMenuContent,
  JokiMenuItem,
  JokiMenuRadioGroup,
  JokiMenuRadioItem,
  JokiMenuTrigger,
} from "joki-ui";

const pinned = ref(true);
const sort = ref<string | null>("name");
const last = ref("None");
</script>

<template>
  <div class="jk-row">
    <JokiMenu :placement="{ side: 'bottom', align: 'start', offset: 6 }">
      <JokiMenuTrigger class="jk-btn jk-btn-primary">Actions ▾</JokiMenuTrigger>
      <JokiMenuContent class="jk-panel" aria-label="Actions">
        <JokiMenuItem class="jk-item" @select="last = 'Rename'">Rename</JokiMenuItem>
        <JokiMenuItem class="jk-item" @select="last = 'Duplicate'">Duplicate</JokiMenuItem>
        <JokiMenuCheckboxItem v-model="pinned" class="jk-item">
          <span>Pinned</span>
          <span>{{ pinned ? "✓" : "" }}</span>
        </JokiMenuCheckboxItem>
        <JokiMenuRadioGroup v-model="sort">
          <JokiMenuRadioItem value="name" class="jk-item">
            <span>Sort by name</span>
            <span>{{ sort === "name" ? "●" : "" }}</span>
          </JokiMenuRadioItem>
          <JokiMenuRadioItem value="date" class="jk-item">
            <span>Sort by date</span>
            <span>{{ sort === "date" ? "●" : "" }}</span>
          </JokiMenuRadioItem>
        </JokiMenuRadioGroup>
      </JokiMenuContent>
    </JokiMenu>
    <span class="jk-code-pill">last: {{ last }} · sort: {{ sort }}</span>
  </div>
</template>
