<script setup lang="ts">
import { computed, shallowRef } from "vue";
import JokiAutocomplete from "../../../src/autocomplete/JokiAutocomplete.vue";
import JokiAutocompleteClear from "../../../src/autocomplete/JokiAutocompleteClear.vue";
import JokiAutocompleteContent from "../../../src/autocomplete/JokiAutocompleteContent.vue";
import JokiAutocompleteEmpty from "../../../src/autocomplete/JokiAutocompleteEmpty.vue";
import JokiAutocompleteGroup from "../../../src/autocomplete/JokiAutocompleteGroup.vue";
import JokiAutocompleteGroupLabel from "../../../src/autocomplete/JokiAutocompleteGroupLabel.vue";
import JokiAutocompleteInput from "../../../src/autocomplete/JokiAutocompleteInput.vue";
import JokiAutocompleteItem from "../../../src/autocomplete/JokiAutocompleteItem.vue";
import JokiAutocompleteList from "../../../src/autocomplete/JokiAutocompleteList.vue";
import JokiAutocompleteStatus from "../../../src/autocomplete/JokiAutocompleteStatus.vue";
import JokiAutocompleteTrigger from "../../../src/autocomplete/JokiAutocompleteTrigger.vue";
import type {
  AutocompleteFilter,
  AutocompleteOpenChangeDetails,
  AutocompleteStatus,
  AutocompleteSubmitDetails,
  AutocompleteValueChangeDetails,
} from "../../../src/autocomplete/autocomplete-context.js";

export interface FruitOption {
  readonly value: string;
  readonly label: string;
  readonly group?: string;
  readonly keywords?: readonly string[];
  readonly disabled?: boolean;
}

const props = withDefaults(
  defineProps<{
    readonly items: readonly FruitOption[];
    readonly emptyItems?: readonly FruitOption[] | undefined;
    readonly modelValue?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly filter?: AutocompleteFilter<FruitOption>;
    readonly inlineComplete?: boolean;
    readonly autoHighlight?: boolean;
    readonly openOnFocus?: boolean;
    readonly submitOnSelect?: boolean;
    readonly grouped?: boolean;
    readonly status?: AutocompleteStatus;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly name?: string | undefined;
    readonly keepClearMounted?: boolean;
    readonly preventSubmit?: boolean;
    readonly cancelValueChange?: ((value: string, details: AutocompleteValueChangeDetails) => boolean) | undefined;
  }>(),
  {
    emptyItems: undefined,
    modelValue: undefined,
    defaultValue: undefined,
    filter: "contains",
    inlineComplete: false,
    autoHighlight: false,
    openOnFocus: false,
    submitOnSelect: false,
    grouped: false,
    status: "idle",
    disabled: false,
    readonly: false,
    required: false,
    name: "fruit",
    keepClearMounted: false,
    preventSubmit: false,
    cancelValueChange: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
  valueChange: [value: string, details: AutocompleteValueChangeDetails];
  openChange: [open: boolean, details: AutocompleteOpenChangeDetails];
  submit: [value: string, details: AutocompleteSubmitDetails];
  loadMore: [];
}>();

const submitted = shallowRef("");
const submitCalls = shallowRef<string[]>([]);

function onFormSubmit(event: SubmitEvent): void {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  submitted.value = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
}

function handleValueChange(value: string, details: AutocompleteValueChangeDetails): void {
  if (props.cancelValueChange?.(value, details)) details.cancel();
  emit("valueChange", value, details);
}

function handleSubmit(value: string, details: AutocompleteSubmitDetails): void {
  submitCalls.value = [...submitCalls.value, value];
  if (props.preventSubmit) details.event?.preventDefault();
  emit("submit", value, details);
}

function groupEntries(visible: readonly FruitOption[]) {
  const byGroup = new Map<string, { item: FruitOption; index: number }[]>();
  visible.forEach((item, index) => {
    const name = item.group ?? "Other";
    const bucket = byGroup.get(name) ?? [];
    bucket.push({ item, index });
    byGroup.set(name, bucket);
  });
  return [...byGroup].map(([name, entries]) => ({ name, entries }));
}

const formName = computed(() => props.name);
</script>

<template>
  <div style="display: flex; align-items: flex-start; gap: 24px">
    <form @submit="onFormSubmit">
      <JokiAutocomplete
        :model-value="modelValue"
        :default-value="defaultValue"
        :items="items"
        :empty-items="emptyItems"
        :filter="filter"
        :inline-complete="inlineComplete"
        :auto-highlight="autoHighlight"
        :open-on-focus="openOnFocus"
        :submit-on-select="submitOnSelect"
        :status="status"
        :disabled="disabled"
        :readonly="readonly"
        :required="required"
        :name="formName"
        :placement="{ align: 'start', offset: 6, padding: 8 }"
        @update:model-value="$emit('update:modelValue', $event)"
        @value-change="handleValueChange"
        @open-change="(open, details) => $emit('openChange', open, details)"
        @submit="handleSubmit"
        @load-more="$emit('loadMore')"
        v-slot="{ items: visible }"
      >
        <JokiAutocompleteInput aria-label="Fruit" />
        <JokiAutocompleteTrigger aria-label="Show fruits">▾</JokiAutocompleteTrigger>
        <JokiAutocompleteClear :keep-mounted="keepClearMounted" aria-label="Clear">×</JokiAutocompleteClear>
        <JokiAutocompleteContent>
          <JokiAutocompleteStatus v-slot="{ status: currentStatus, count }">
            <template v-if="currentStatus === 'loading'">Loading fruits...</template>
            <template v-else-if="currentStatus === 'error'">Failed to load fruits</template>
            <template v-else>{{ count === 1 ? "1 fruit" : `${count} fruits` }}</template>
          </JokiAutocompleteStatus>
          <JokiAutocompleteList aria-label="Fruit">
            <template v-if="grouped">
              <JokiAutocompleteGroup v-for="group in groupEntries(visible)" :key="group.name">
                <JokiAutocompleteGroupLabel>{{ group.name }}</JokiAutocompleteGroupLabel>
                <JokiAutocompleteItem v-for="entry in group.entries" :key="entry.item.value" :index="entry.index">
                  {{ entry.item.label }}
                </JokiAutocompleteItem>
              </JokiAutocompleteGroup>
            </template>
            <template v-else>
              <JokiAutocompleteItem v-for="(item, index) in visible" :key="item.value" :index="index">
                {{ item.label }}
              </JokiAutocompleteItem>
            </template>
          </JokiAutocompleteList>
          <JokiAutocompleteEmpty v-slot="{ status: currentStatus }">
            <template v-if="currentStatus === 'loading'">Searching...</template>
            <template v-else-if="currentStatus === 'error'">Could not load fruits</template>
            <template v-else>No fruits found</template>
          </JokiAutocompleteEmpty>
        </JokiAutocompleteContent>
      </JokiAutocomplete>
      <button type="submit">Submit</button>
      <button type="reset">Reset</button>
      <output aria-label="Submitted">{{ submitted }}</output>
      <output aria-label="SubmitCalls">{{ submitCalls.join(",") }}</output>
    </form>
    <button type="button">After</button>
  </div>
</template>
