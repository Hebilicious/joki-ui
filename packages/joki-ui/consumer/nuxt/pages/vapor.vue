<script setup lang="ts" vapor>
import { shallowRef } from "vue";

const open = shallowRef(false);
const checked = shallowRef(false);
</script>

<template>
  <main>
    <h1>Vapor Nuxt page</h1>
    <JokiPopover v-model:open="open">
      <JokiPopoverTrigger data-testid="vapor-popover-trigger">Vapor popover</JokiPopoverTrigger>
      <JokiPopoverContent data-testid="vapor-popover-content" aria-label="Vapor details">
        Vapor popover body
      </JokiPopoverContent>
    </JokiPopover>
    <JokiSwitch v-model="checked" data-testid="vapor-switch" aria-label="Vapor switch">
      <JokiSwitchThumb />
    </JokiSwitch>
  </main>
</template>
