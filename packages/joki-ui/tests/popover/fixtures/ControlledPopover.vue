<script setup lang="ts">
import JokiPopover from "../../../src/popover/JokiPopover.vue";
import JokiPopoverContent from "../../../src/popover/JokiPopoverContent.vue";
import JokiPopoverTrigger from "../../../src/popover/JokiPopoverTrigger.vue";

const open = defineModel<boolean>("open", { default: false });
</script>

<template>
  <JokiPopover v-model:open="open" :placement="{ offset: 6, padding: 8 }">
    <JokiPopoverTrigger>Details</JokiPopoverTrigger>
    <button type="button">Elsewhere</button>
    <JokiPopoverContent aria-label="Details">
      <button type="button">Copy link</button>
    </JokiPopoverContent>
  </JokiPopover>
</template>
