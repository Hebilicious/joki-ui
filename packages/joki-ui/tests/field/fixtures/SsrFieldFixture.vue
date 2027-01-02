<script setup lang="ts">
import { shallowRef } from "vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldControl from "../../../src/field/JokiFieldControl.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
import JokiFieldLegend from "../../../src/field/JokiFieldLegend.vue";
import JokiFieldSet from "../../../src/field/JokiFieldSet.vue";
import JokiSelect from "../../../src/select/JokiSelect.vue";
import JokiSelectContent from "../../../src/select/JokiSelectContent.vue";
import JokiSelectList from "../../../src/select/JokiSelectList.vue";
import JokiSelectOption from "../../../src/select/JokiSelectOption.vue";
import JokiSelectTrigger from "../../../src/select/JokiSelectTrigger.vue";

const REGIONS = [
  { value: "balenos", label: "Balenos" },
  { value: "calpheon", label: "Calpheon" },
];

const props = withDefaults(defineProps<{ readonly invalid?: boolean | undefined }>(), { invalid: undefined });
const region = shallowRef<string | null>("balenos");
</script>

<template>
  <form @submit.prevent>
    <JokiFieldSet>
      <JokiFieldLegend>Profile</JokiFieldLegend>
      <JokiFieldDescription>Public profile fields.</JokiFieldDescription>

      <JokiField name="email" :invalid="props.invalid">
        <JokiFieldLabel>Email</JokiFieldLabel>
        <JokiFieldControl type="email" required />
        <JokiFieldDescription>Your work email.</JokiFieldDescription>
        <JokiFieldError>Invalid email.</JokiFieldError>
      </JokiField>

      <JokiField name="region">
        <JokiFieldLabel>Region</JokiFieldLabel>
        <JokiSelect v-model="region" :items="REGIONS">
          <JokiSelectTrigger>{{ REGIONS.find((r) => r.value === region)?.label }}</JokiSelectTrigger>
          <JokiSelectContent>
            <JokiSelectList aria-label="Region">
              <JokiSelectOption v-for="(opt, index) in REGIONS" :key="opt.value" :index="index">
                {{ opt.label }}
              </JokiSelectOption>
            </JokiSelectList>
          </JokiSelectContent>
        </JokiSelect>
        <JokiFieldDescription>Server region.</JokiFieldDescription>
      </JokiField>
    </JokiFieldSet>
  </form>
</template>
