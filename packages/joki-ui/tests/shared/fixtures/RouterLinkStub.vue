<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    readonly to?: string | undefined;
  }>(),
  { to: "/demo" },
);
</script>

<template>
  <a :href="props.to" :data-router-link="props.to">
    <slot />
  </a>
</template>
