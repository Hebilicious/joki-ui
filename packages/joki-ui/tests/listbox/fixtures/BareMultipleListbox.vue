<script setup lang="ts">
import { ref } from "vue";
import JokiListbox from "../../../src/listbox/JokiListbox.vue";
import JokiListboxOption from "../../../src/listbox/JokiListboxOption.vue";

const selected = ref<string[]>([]);
</script>

<template>
  <JokiListbox multiple v-model="selected" aria-label="Bare multiple">
    <JokiListboxOption value="alpha">Alpha</JokiListboxOption>
    <JokiListboxOption value="beta">Beta</JokiListboxOption>
    <JokiListboxOption value="gamma">Gamma</JokiListboxOption>
  </JokiListbox>
  <output data-testid="bare-value">{{ JSON.stringify(selected) }}</output>
</template>
