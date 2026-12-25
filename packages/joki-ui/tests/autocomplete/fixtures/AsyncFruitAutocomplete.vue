<script setup lang="ts">
import { shallowRef } from "vue";
import JokiAutocomplete from "../../../src/autocomplete/JokiAutocomplete.vue";
import JokiAutocompleteContent from "../../../src/autocomplete/JokiAutocompleteContent.vue";
import JokiAutocompleteEmpty from "../../../src/autocomplete/JokiAutocompleteEmpty.vue";
import JokiAutocompleteInput from "../../../src/autocomplete/JokiAutocompleteInput.vue";
import JokiAutocompleteItem from "../../../src/autocomplete/JokiAutocompleteItem.vue";
import JokiAutocompleteList from "../../../src/autocomplete/JokiAutocompleteList.vue";
import JokiAutocompleteStatus from "../../../src/autocomplete/JokiAutocompleteStatus.vue";
import JokiAutocompleteTrigger from "../../../src/autocomplete/JokiAutocompleteTrigger.vue";
import type { AutocompleteQueryChangeDetails } from "../../../src/autocomplete/autocomplete-context.js";
import { useAsyncOptions, type AsyncOptionsLoader } from "../../../src/combobox/use-async-options.js";
import type { FruitOption } from "./FruitAutocomplete.vue";

const props = withDefaults(
  defineProps<{
    readonly load: AsyncOptionsLoader<FruitOption>;
    readonly debounce?: number;
  }>(),
  { debounce: 0 },
);

const value = shallowRef("");
const asyncFruits = useAsyncOptions(props.load, { debounce: props.debounce });

function handleQueryChange(query: string, details: AutocompleteQueryChangeDetails): void {
  if (details.reason === "input-change") {
    asyncFruits.setQuery(query);
  }
}

function handleOpenChange(open: boolean): void {
  if (open && asyncFruits.items.length === 0 && asyncFruits.status === "idle") {
    asyncFruits.setQuery(value.value);
  }
}
</script>

<template>
  <JokiAutocomplete
    v-model="value"
    :items="asyncFruits.items"
    :status="asyncFruits.status"
    :filter="false"
    @query-change="handleQueryChange"
    @open-change="handleOpenChange"
    @load-more="asyncFruits.loadMore()"
  >
    <JokiAutocompleteInput aria-label="Fruit" />
    <JokiAutocompleteTrigger aria-label="Show fruits">▾</JokiAutocompleteTrigger>
    <JokiAutocompleteContent>
      <JokiAutocompleteStatus />
      <JokiAutocompleteList aria-label="Fruit">
        <JokiAutocompleteItem v-for="(item, index) in asyncFruits.items" :key="item.value" :index="index">
          {{ item.label }}
        </JokiAutocompleteItem>
      </JokiAutocompleteList>
      <JokiAutocompleteEmpty />
    </JokiAutocompleteContent>
  </JokiAutocomplete>
</template>
