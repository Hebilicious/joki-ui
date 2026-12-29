<script setup lang="ts">
const props = defineProps<{ readonly hidden: boolean }>();
</script>

<template>
  <td v-if="props.hidden" />
  <slot v-else />
</template>
