<script setup lang="ts">
import JokiPopover from "../../../src/popover/JokiPopover.vue";
import JokiPopoverContent from "../../../src/popover/JokiPopoverContent.vue";
import JokiPopoverTrigger from "../../../src/popover/JokiPopoverTrigger.vue";

const props = withDefaults(defineProps<{ readonly focusOnOpen?: boolean | undefined }>(), {
  focusOnOpen: undefined,
});
</script>

<template>
  <JokiPopover :placement="{ offset: 6, padding: 8 }" :focus-on-open="props.focusOnOpen">
    <JokiPopoverTrigger>Details </JokiPopoverTrigger>
    <button type="button">Elsewhere</button>
    <JokiPopoverContent aria-label="Details">
      <button type="button">Copy link</button>
    </JokiPopoverContent>
  </JokiPopover>
</template>
