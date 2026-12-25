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
import type {
  ComboboxAutoHighlight,
  ComboboxQueryChangeDetails,
  ComboboxStatus,
} from "../../../src/combobox/combobox-context.js";

export interface CountryOption {
  readonly value: string;
  readonly label: string;
  readonly region?: string;
  readonly disabled?: boolean;
}

const props = withDefaults(
  defineProps<{
    readonly options: readonly CountryOption[];
    readonly label?: string;
    readonly filterLocally?: boolean;
    readonly grouped?: boolean;
    readonly status?: ComboboxStatus;
    readonly selectedLabel?: string | undefined;
    readonly itemToLabel?: ((value: string) => string) | undefined;
    readonly autoHighlight?: ComboboxAutoHighlight;
    readonly loop?: boolean;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly name?: string | undefined;
  }>(),
  {
    label: "Country",
    filterLocally: false,
    grouped: false,
    status: "idle",
    selectedLabel: undefined,
    itemToLabel: undefined,
    autoHighlight: false,
    loop: true,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
  },
);

const model = defineModel<string | null>({ default: null });
const emit = defineEmits<{
  queryChange: [query: string, details: ComboboxQueryChangeDetails];
  openChange: [open: boolean];
  loadMore: [];
}>();

const filterText = shallowRef("");

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

const visible = computed(() => {
  if (!props.filterLocally) return props.options;
  const needle = normalize(filterText.value.trim());
  if (needle === "") return props.options;
  return props.options.filter((option) => normalize(option.label).includes(needle));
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
  if (details.reason === "input-change") {
    filterText.value = next;
  } else {
    filterText.value = "";
  }
  emit("queryChange", next, details);
}

function onOpenChange(open: boolean): void {
  if (!open) filterText.value = "";
  emit("openChange", open);
}
</script>

<template>
  <div class="combobox-wrap">
    <JokiCombobox
      v-model="model"
      :options="visible"
      :status="status"
      :selected-label="selectedLabel"
      :item-to-label="itemToLabel"
      :auto-highlight="autoHighlight"
      :loop="loop"
      :disabled="disabled"
      :readonly="readonly"
      :required="required"
      :name="name"
      :placement="{ align: 'start', offset: 6, padding: 8 }"
      @query-change="onQueryChange"
      @open-change="onOpenChange"
      @load-more="$emit('loadMore')"
    >
      <JokiComboboxInput class="combobox-input" :aria-label="label" />
      <JokiComboboxTrigger :aria-label="`Show ${label}`">▾</JokiComboboxTrigger>
      <JokiComboboxClear aria-label="Clear">×</JokiComboboxClear>
      <JokiComboboxContent class="combobox-panel">
        <JokiComboboxStatus v-slot="{ status: currentStatus, count }">
          <template v-if="currentStatus === 'loading'">Loading countries...</template>
          <template v-else-if="currentStatus === 'error'">Failed to load countries</template>
          <template v-else>{{ count === 1 ? "1 country" : `${count} countries` }}</template>
        </JokiComboboxStatus>
        <JokiComboboxList class="combobox-list" :aria-label="label">
          <template v-if="grouped">
            <JokiComboboxGroup v-for="group in groups" :key="group.name">
              <JokiComboboxGroupLabel>{{ group.name }}</JokiComboboxGroupLabel>
              <JokiComboboxOption
                v-for="entry in group.entries"
                :key="entry.option.value"
                :index="entry.index"
                class="combobox-option"
              >
                {{ entry.option.label }}
              </JokiComboboxOption>
            </JokiComboboxGroup>
          </template>
          <template v-else>
            <JokiComboboxOption
              v-for="(option, index) in visible"
              :key="option.value"
              :index="index"
              class="combobox-option"
            >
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

<style scoped>
.combobox-input {
  width: 240px;
  height: 36px;
}

.combobox-panel {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: var(--joki-anchor-width);
  max-height: min(200px, var(--joki-available-height));
  overflow: hidden;
  padding: 4px;
  border: 1px solid;
  background: white;
}

.combobox-list {
  display: grid;
  overflow-y: auto;
  max-height: 140px;
}

.combobox-option {
  height: 36px;
}
</style>
