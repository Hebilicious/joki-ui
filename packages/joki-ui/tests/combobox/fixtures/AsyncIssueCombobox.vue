<script setup lang="ts">
import JokiCombobox from "../../../src/combobox/JokiCombobox.vue";
import JokiComboboxClear from "../../../src/combobox/JokiComboboxClear.vue";
import JokiComboboxContent from "../../../src/combobox/JokiComboboxContent.vue";
import JokiComboboxEmpty from "../../../src/combobox/JokiComboboxEmpty.vue";
import JokiComboboxInput from "../../../src/combobox/JokiComboboxInput.vue";
import JokiComboboxList from "../../../src/combobox/JokiComboboxList.vue";
import JokiComboboxOption from "../../../src/combobox/JokiComboboxOption.vue";
import JokiComboboxStatus from "../../../src/combobox/JokiComboboxStatus.vue";
import type { ComboboxQueryChangeDetails, JokiComboboxItem } from "../../../src/combobox/combobox-context.js";
import { useAsyncOptions, type AsyncOptionsLoader } from "../../../src/combobox/use-async-options.js";

export interface IssueItem extends JokiComboboxItem<string> {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

const props = withDefaults(
  defineProps<{
    readonly load: AsyncOptionsLoader<IssueItem>;
    readonly debounce?: number;
    readonly minLength?: number;
    readonly immediate?: boolean;
    readonly selectedLabel?: string | undefined;
    readonly itemToLabel?: ((value: string) => string) | undefined;
  }>(),
  {
    debounce: 0,
    minLength: 0,
    immediate: false,
    selectedLabel: undefined,
    itemToLabel: undefined,
  },
);

const model = defineModel<string | null>({ default: null });

const asyncOptions = useAsyncOptions<IssueItem>(props.load, {
  debounce: props.debounce,
  minLength: props.minLength,
  immediate: props.immediate,
});

function handleQueryChange(next: string, details: ComboboxQueryChangeDetails): void {
  if (details.reason === "input-change") {
    asyncOptions.setQuery(next);
  }
}
</script>

<template>
  <JokiCombobox
    v-model="model"
    :options="asyncOptions.items"
    :status="asyncOptions.status"
    :selected-label="selectedLabel"
    :item-to-label="itemToLabel"
    @query-change="handleQueryChange"
    @load-more="asyncOptions.loadMore()"
  >
    <JokiComboboxInput aria-label="Parent issue" />
    <JokiComboboxClear aria-label="Clear">×</JokiComboboxClear>
    <button type="button" @click="asyncOptions.reload()">Reload</button>
    <button type="button" @click="asyncOptions.cancel()">Cancel</button>
    <button type="button" @click="asyncOptions.loadMore()">Load more</button>
    <JokiComboboxContent class="async-panel">
      <JokiComboboxStatus />
      <JokiComboboxList class="async-list" aria-label="Parent issue">
        <JokiComboboxOption
          v-for="(item, index) in asyncOptions.items"
          :key="item.value"
          :index="index"
          class="async-option"
        >
          {{ item.label }}
        </JokiComboboxOption>
      </JokiComboboxList>
      <JokiComboboxEmpty />
    </JokiComboboxContent>
  </JokiCombobox>
</template>

<style scoped>
.async-panel {
  max-height: 160px;
  overflow: hidden;
  border: 1px solid;
  background: white;
}

.async-list {
  display: grid;
  max-height: 100px;
  overflow-y: auto;
}

.async-option {
  height: 36px;
}
</style>
