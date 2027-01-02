<script setup lang="ts">
import { shallowRef } from "vue";
import { JokiPopover, JokiPopoverContent, JokiPopoverTrigger, JokiSelect, JokiSelectContent, JokiSelectList, JokiSelectOption, JokiSelectTrigger } from "../../src/index.ts";

// A docs page as a site would build it: a popover beside the title and a select that picks the version.
const versions = [
  { value: "0.2", label: "0.2 (next)" },
  { value: "0.1", label: "0.1" },
];
const version = shallowRef<string | null>("0.1");
</script>

<template>
  <header>
    <h1>Getting started</h1>
    <JokiPopover :placement="{ offset: 6, padding: 8 }">
      <JokiPopoverTrigger>On this page</JokiPopoverTrigger>
      <JokiPopoverContent aria-label="On this page">
        <a href="#install">Install</a>
      </JokiPopoverContent>
    </JokiPopover>
    <JokiSelect v-model="version" :items="versions" :placement="{ align: 'start', offset: 6, padding: 8 }">
      <JokiSelectTrigger aria-label="Version">{{ version }}</JokiSelectTrigger>
      <JokiSelectContent>
        <JokiSelectList aria-label="Version">
          <JokiSelectOption v-for="(option, index) in versions" :key="option.value" :index="index">
            {{ option.label }}
          </JokiSelectOption>
        </JokiSelectList>
      </JokiSelectContent>
    </JokiSelect>
  </header>
</template>
