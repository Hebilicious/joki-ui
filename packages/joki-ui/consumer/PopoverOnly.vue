<script setup lang="ts" vapor>
import { JokiPopover, JokiPopoverContent, JokiPopoverTrigger } from "joki-ui";

// An app that uses one component: its bundle must hold no code of the others.
</script>

<template>
  <JokiPopover>
    <JokiPopoverTrigger>On this page</JokiPopoverTrigger>
    <JokiPopoverContent aria-label="On this page"><a href="#install">Install</a></JokiPopoverContent>
  </JokiPopover>
</template>
