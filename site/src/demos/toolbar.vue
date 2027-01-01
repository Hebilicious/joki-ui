<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiToggle,
  JokiToggleGroup,
  JokiToolbar,
  JokiToolbarButton,
  JokiToolbarSeparator,
} from "joki-ui";

const styles = ref<string[]>(["bold"]);
const last = ref("Arrow keys move across all controls with one tab stop");
</script>

<template>
  <div class="jk-stack" style="align-items: center">
    <JokiToolbar class="jk-row jk-card" style="width: auto; padding: 8px" aria-label="Formatting">
      <JokiToggleGroup v-model="styles" multiple class="jk-row" style="gap: 4px" aria-label="Text style">
        <JokiToggle value="bold" class="jk-btn">B</JokiToggle>
        <JokiToggle value="italic" class="jk-btn">I</JokiToggle>
        <JokiToggle value="code" class="jk-btn">&lt;/&gt;</JokiToggle>
      </JokiToggleGroup>
      <JokiToolbarSeparator style="width: 1px; height: 22px; background: var(--line-strong)" />
      <JokiToolbarButton class="jk-btn" @click="last = 'Undo clicked'">Undo</JokiToolbarButton>
      <JokiToolbarButton class="jk-btn" @click="last = 'Redo clicked'">Redo</JokiToolbarButton>
    </JokiToolbar>
    <span class="jk-code-pill">{{ styles.join(", ") || "plain" }} · {{ last }}</span>
  </div>
</template>
