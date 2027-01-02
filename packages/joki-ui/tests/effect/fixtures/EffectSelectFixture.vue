<script setup lang="ts">
import type * as ManagedRuntime from "effect/ManagedRuntime";
import { shallowRef, watch } from "vue";
import {
  JokiSelect,
  JokiSelectContent,
  JokiSelectList,
  JokiSelectOption,
  JokiSelectSearch,
  JokiSelectTrigger,
  useAsyncOptions,
  type SelectItemData,
} from "../../../src/index.js";
import { effectLoader, type EffectOptionsLoader } from "../../../src/effect/index.js";

const props = defineProps<{
  readonly load: EffectOptionsLoader<SelectItemData<string>, unknown, never>;
  readonly runtime: ManagedRuntime.ManagedRuntime<never, never>;
}>();

const selected = shallowRef<string | null>(null);
const search = shallowRef("");

const asyncOptions = useAsyncOptions(effectLoader(props.load, { runtime: props.runtime }), {
  debounce: 0,
});

watch(search, (next) => {
  asyncOptions.setQuery(next);
});
</script>

<template>
  <JokiSelect v-model="selected" :items="asyncOptions.items" searchable>
    <JokiSelectTrigger aria-label="Framework">{{ selected ?? "Pick one" }}</JokiSelectTrigger>
    <JokiSelectContent>
      <JokiSelectSearch v-model="search" aria-label="Filter frameworks" />
      <JokiSelectList aria-label="Framework">
        <JokiSelectOption v-for="(item, index) in asyncOptions.items" :key="item.value" :index="index">
          {{ item.label }}
        </JokiSelectOption>
      </JokiSelectList>
    </JokiSelectContent>
  </JokiSelect>
</template>
