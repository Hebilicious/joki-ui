<script setup lang="ts" vapor>
import { onMounted, shallowRef } from "vue";

const hydrated = shallowRef(false);
const open = shallowRef(false);
const checked = shallowRef(false);

onMounted(() => {
  hydrated.value = true;
});
</script>

<template>
  <main :data-hydrated="hydrated ? 'true' : undefined">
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
