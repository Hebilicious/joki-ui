<script setup lang="ts">
import { computed, shallowRef } from "vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
import JokiFieldLegend from "../../../src/field/JokiFieldLegend.vue";
import JokiFieldSet from "../../../src/field/JokiFieldSet.vue";
import JokiSelect from "../../../src/select/JokiSelect.vue";
import JokiSelectContent from "../../../src/select/JokiSelectContent.vue";
import JokiSelectList from "../../../src/select/JokiSelectList.vue";
import JokiSelectOption from "../../../src/select/JokiSelectOption.vue";
import JokiSelectSearch from "../../../src/select/JokiSelectSearch.vue";
import JokiSelectTrigger from "../../../src/select/JokiSelectTrigger.vue";

const REGIONS = [
  { value: "balenos", label: "Balenos" },
  { value: "calpheon", label: "Calpheon" },
  { value: "mediah", label: "Mediah" },
];

const props = withDefaults(
  defineProps<{
    readonly searchable?: boolean;
    readonly invalid?: boolean | undefined;
    readonly disabled?: boolean;
    readonly setDisabled?: boolean;
  }>(),
  { searchable: false, invalid: undefined, disabled: false, setDisabled: false },
);

const model = shallowRef<string | null>("calpheon");
const query = shallowRef("");
const visible = computed(() =>
  REGIONS.filter((option) => option.label.toLowerCase().includes(query.value.trim().toLowerCase())),
);
const chosen = computed(() => REGIONS.find((option) => option.value === model.value));
</script>

<template>
  <JokiFieldSet :disabled="props.setDisabled">
    <JokiFieldLegend>Location</JokiFieldLegend>
    <JokiField :invalid="props.invalid" :disabled="props.disabled">
      <JokiFieldLabel>Region</JokiFieldLabel>
      <JokiSelect v-model="model" :items="visible" :searchable="props.searchable" @open-change="query = ''">
        <JokiSelectTrigger aria-describedby="select-extra">{{ chosen?.label }}</JokiSelectTrigger>
        <JokiSelectContent>
          <JokiSelectSearch v-if="props.searchable" v-model="query" aria-label="Search region" />
          <JokiSelectList aria-label="Region">
            <JokiSelectOption v-for="(option, index) in visible" :key="option.value" :index="index">
              {{ option.label }}
            </JokiSelectOption>
          </JokiSelectList>
        </JokiSelectContent>
      </JokiSelect>
      <span id="select-extra">Extra select note.</span>
      <JokiFieldDescription>Choose your home server region.</JokiFieldDescription>
      <JokiFieldError>Please select a region.</JokiFieldError>
    </JokiField>
  </JokiFieldSet>
</template>
