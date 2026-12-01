<script setup lang="ts">
import { shallowRef } from "vue";
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/vue/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ui-sdk/vue/select";

// The same docs page as ../joki-ui/DocsPage.vue, built with ui-sdk: a popover beside the title and a select that
// picks the version.
const version = shallowRef("0.1");
</script>

<template>
  <header>
    <h1>Getting started</h1>
    <Popover>
      <PopoverTrigger>On this page</PopoverTrigger>
      <PopoverContent aria-label="On this page">
        <a href="#install">Install</a>
      </PopoverContent>
    </Popover>
    <Select v-model="version" aria-label="Version">
      <SelectTrigger><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="0.2">0.2 (next)</SelectItem>
        <SelectItem value="0.1">0.1</SelectItem>
      </SelectContent>
    </Select>
  </header>
</template>
