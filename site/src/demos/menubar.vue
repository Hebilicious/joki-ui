<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiMenu, JokiMenubar, JokiMenuContent, JokiMenuItem, JokiMenuTrigger } from "joki-ui";

const picked = ref("Ready");
</script>

<template>
  <div class="jk-stack" style="align-items: center">
    <JokiMenubar class="jk-row" aria-label="Application">
      <JokiMenu>
        <JokiMenuTrigger class="jk-btn">File</JokiMenuTrigger>
        <JokiMenuContent class="jk-panel">
          <JokiMenuItem class="jk-item" @select="picked = 'New file'">New file</JokiMenuItem>
          <JokiMenuItem class="jk-item" @select="picked = 'Save'">Save</JokiMenuItem>
        </JokiMenuContent>
      </JokiMenu>
      <JokiMenu>
        <JokiMenuTrigger class="jk-btn">Edit</JokiMenuTrigger>
        <JokiMenuContent class="jk-panel">
          <JokiMenuItem class="jk-item" @select="picked = 'Undo'">Undo</JokiMenuItem>
          <JokiMenuItem class="jk-item" @select="picked = 'Redo'">Redo</JokiMenuItem>
        </JokiMenuContent>
      </JokiMenu>
      <JokiMenu>
        <JokiMenuTrigger class="jk-btn">View</JokiMenuTrigger>
        <JokiMenuContent class="jk-panel">
          <JokiMenuItem class="jk-item" @select="picked = 'Zoom in'">Zoom in</JokiMenuItem>
          <JokiMenuItem class="jk-item" @select="picked = 'Reset zoom'">Reset zoom</JokiMenuItem>
        </JokiMenuContent>
      </JokiMenu>
    </JokiMenubar>
    <span class="jk-code-pill">{{ picked }}</span>
  </div>
</template>
