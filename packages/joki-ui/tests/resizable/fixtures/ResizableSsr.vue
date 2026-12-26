<script setup lang="ts">
import { JokiResizable, JokiResizableHandle, JokiResizablePanel } from "../../../src/index.js";
</script>

<template>
  <JokiResizable class="ssr-group" style="width: 800px; height: 300px">
    <JokiResizablePanel id="ssr-sidebar" aria-label="Sidebar" :default-size="25" :min-size="15" :max-size="40" collapsible>
      Sidebar
    </JokiResizablePanel>
    <JokiResizableHandle aria-label="Resize sidebar" style="width: 3px; height: 100%" />
    <JokiResizablePanel id="ssr-main" aria-label="Main" :min-size="30">
      <JokiResizable orientation="vertical" style="width: 100%; height: 100%">
        <JokiResizablePanel id="ssr-code" aria-label="Code" :default-size="70" :min-size="20">
          Code
        </JokiResizablePanel>
        <JokiResizableHandle aria-label="Resize terminal" style="height: 3px; width: 100%" />
        <JokiResizablePanel id="ssr-terminal" aria-label="Terminal" :min-size="15" collapsible>
          Terminal
        </JokiResizablePanel>
      </JokiResizable>
    </JokiResizablePanel>
    <JokiResizableHandle aria-label="Resize preview" style="width: 3px; height: 100%" />
    <JokiResizablePanel id="ssr-preview" aria-label="Preview" :default-size="25" :min-size="15">
      Preview
    </JokiResizablePanel>
  </JokiResizable>
</template>
