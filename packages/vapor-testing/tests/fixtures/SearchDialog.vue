<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from "vue";

const props = defineProps<{ label: string }>();
const query = ref("");
const field = useTemplateRef<HTMLInputElement>("field");

// The page may fill the field before hydration; the component takes that text as its own.
onMounted(() => {
  query.value = field.value?.value ?? "";
});
</script>

<template>
  <dialog :aria-label="props.label">
    <input ref="field" v-model="query" aria-label="Search" />
    <output>{{ query }}</output>
  </dialog>
</template>
