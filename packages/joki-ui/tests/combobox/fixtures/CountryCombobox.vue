<script setup lang="ts">
import { computed, shallowRef } from "vue";
import JokiCombobox from "../../../src/combobox/JokiCombobox.vue";
import JokiComboboxClear from "../../../src/combobox/JokiComboboxClear.vue";
import JokiComboboxContent from "../../../src/combobox/JokiComboboxContent.vue";
import JokiComboboxEmpty from "../../../src/combobox/JokiComboboxEmpty.vue";
import JokiComboboxGroup from "../../../src/combobox/JokiComboboxGroup.vue";
import JokiComboboxGroupLabel from "../../../src/combobox/JokiComboboxGroupLabel.vue";
import JokiComboboxInput from "../../../src/combobox/JokiComboboxInput.vue";
import JokiComboboxList from "../../../src/combobox/JokiComboboxList.vue";
import JokiComboboxOption from "../../../src/combobox/JokiComboboxOption.vue";
import JokiComboboxStatus from "../../../src/combobox/JokiComboboxStatus.vue";
import JokiComboboxTrigger from "../../../src/combobox/JokiComboboxTrigger.vue";
import type { ComboboxQueryChangeDetails, ComboboxStatus } from "../../../src/combobox/combobox-context.js";

export interface CountryOption {
  readonly value: string;
  readonly label: string;
  readonly region?: string;
  readonly disabled?: boolean;
}

const props = withDefaults(
  defineProps<{
    readonly options: readonly CountryOption[];
    readonly filterLocally?: boolean;
    readonly grouped?: boolean;
    readonly status?: ComboboxStatus;
    readonly itemToLabel?: ((value: string) => string) | undefined;
    readonly autoHighlight?: boolean;
    readonly name?: string | undefined;
  }>(),
  {
    filterLocally: false,
    grouped: false,
    status: "idle",
    itemToLabel: undefined,
    autoHighlight: false,
    name: undefined,
  },
);

const model = defineModel<string | null>({ default: null });
defineEmits<{ loadMore: [] }>();

const filterText = shallowRef("");

const visible = computed(() => {
  if (!props.filterLocally) return props.options;
  const needle = filterText.value.trim().toLowerCase();
  if (needle === "") return props.options;
  return props.options.filter((option) => option.label.toLowerCase().includes(needle));
});

const groups = computed(() => {
  const byRegion = new Map<string, { option: CountryOption; index: number }[]>();
  visible.value.forEach((option, index) => {
    const region = option.region ?? "Other";
    const bucket = byRegion.get(region) ?? [];
    bucket.push({ option, index });
    byRegion.set(region, bucket);
  });
  return [...byRegion].map(([name, entries]) => ({ name, entries }));
});

function onQueryChange(next: string, details: ComboboxQueryChangeDetails): void {
  filterText.value = details.reason === "input-change" ? next : "";
}
</script>

<template>
  <div>
    <JokiCombobox
      v-model="model"
      :options="visible"
      :status="status"
      :item-to-label="itemToLabel"
      :auto-highlight="autoHighlight"
      :name="name"
      :placement="{ align: 'start', offset: 6, padding: 8 }"
      @query-change="onQueryChange"
      @open-change="(open) => !open && (filterText = '')"
      @load-more="$emit('loadMore')"
    >
      <JokiComboboxInput aria-label="Country" />
      <JokiComboboxTrigger aria-label="Show Country">▾</JokiComboboxTrigger>
      <JokiComboboxClear aria-label="Clear">×</JokiComboboxClear>
      <JokiComboboxContent>
        <JokiComboboxStatus v-slot="{ status: currentStatus, count }">
          <template v-if="currentStatus === 'loading'">Loading countries...</template>
          <template v-else-if="currentStatus === 'error'">Failed to load countries</template>
          <template v-else>{{ count === 1 ? "1 country" : `${count} countries` }}</template>
        </JokiComboboxStatus>
        <JokiComboboxList aria-label="Country">
          <template v-if="grouped">
            <JokiComboboxGroup v-for="group in groups" :key="group.name">
              <JokiComboboxGroupLabel>{{ group.name }}</JokiComboboxGroupLabel>
              <JokiComboboxOption v-for="entry in group.entries" :key="entry.option.value" :index="entry.index">
                {{ entry.option.label }}
              </JokiComboboxOption>
            </JokiComboboxGroup>
          </template>
          <template v-else>
            <JokiComboboxOption v-for="(option, index) in visible" :key="option.value" :index="index">
              {{ option.label }}
            </JokiComboboxOption>
          </template>
        </JokiComboboxList>
        <JokiComboboxEmpty v-slot="{ status: currentStatus }">
          <template v-if="currentStatus === 'loading'">Searching...</template>
          <template v-else-if="currentStatus === 'error'">Could not load results</template>
          <template v-else>No countries found</template>
        </JokiComboboxEmpty>
      </JokiComboboxContent>
    </JokiCombobox>
    <button type="button">After</button>
  </div>
</template>
