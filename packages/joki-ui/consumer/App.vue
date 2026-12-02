<script setup lang="ts" vapor>
import { shallowRef } from "vue";
import {
  JokiPopover,
  JokiPopoverContent,
  JokiPopoverTrigger,
  JokiSelect,
  JokiSelectContent,
  JokiSelectList,
  JokiSelectOption,
  JokiSelectTrigger,
  type JokiSelectItem,
} from "joki-ui";

// An app that installs the published package, not the workspace's source.
const versions: readonly JokiSelectItem<string>[] = [
  { value: "0.2", label: "0.2 (next)" },
  { value: "0.1", label: "0.1" },
];
const version = shallowRef("0.1");
</script>

<template>
  <header>
    <h1>Getting started</h1>
    <JokiPopover>
      <JokiPopoverTrigger>On this page</JokiPopoverTrigger>
      <JokiPopoverContent aria-label="On this page"><a href="#install">Install</a></JokiPopoverContent>
    </JokiPopover>
    <JokiSelect v-model="version" :options="versions">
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
