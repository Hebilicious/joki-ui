<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiListbox,
  JokiListboxGroup,
  JokiListboxGroupLabel,
  JokiListboxOption,
  JokiListboxOptionIndicator,
} from "joki-ui";

const selected = ref<string[]>(["basil"]);
</script>

<template>
  <div class="jk-card" style="max-width: 300px">
    <JokiListbox v-model="selected" multiple aria-label="Toppings">
      <JokiListboxGroup>
        <JokiListboxGroupLabel class="jk-muted" style="margin-bottom: 6px">Herbs (multi-select)</JokiListboxGroupLabel>
        <JokiListboxOption value="basil" class="jk-item">
          <span>Basil</span>
          <JokiListboxOptionIndicator>✓</JokiListboxOptionIndicator>
        </JokiListboxOption>
        <JokiListboxOption value="thyme" class="jk-item">
          <span>Thyme</span>
          <JokiListboxOptionIndicator>✓</JokiListboxOptionIndicator>
        </JokiListboxOption>
        <JokiListboxOption value="rosemary" class="jk-item">
          <span>Rosemary</span>
          <JokiListboxOptionIndicator>✓</JokiListboxOptionIndicator>
        </JokiListboxOption>
      </JokiListboxGroup>
    </JokiListbox>
    <div style="margin-top: 10px"><span class="jk-code-pill">{{ selected.join(", ") || "none" }}</span></div>
  </div>
</template>
