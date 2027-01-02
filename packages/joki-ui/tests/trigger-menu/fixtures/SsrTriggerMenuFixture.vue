<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiField,
  JokiFieldLabel,
  JokiTriggerMenu,
  JokiTriggerMenuContent,
  JokiTriggerMenuInput,
  JokiTriggerMenuItem,
  JokiTriggerMenuStatus,
  type TriggerDefinition,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly as?: "textarea" | "input";
    readonly controlled?: boolean;
    readonly acceptUpdate?: boolean;
    readonly initialValue?: string;
  }>(),
  {
    as: "textarea",
    controlled: false,
    acceptUpdate: true,
    initialValue: "Draft",
  },
);

const emit = defineEmits<{ "update:modelValue": [value: string] }>();
const model = shallowRef(props.initialValue);

function onUpdate(next: string): void {
  emit("update:modelValue", next);
  if (props.acceptUpdate) model.value = next;
}

const triggers: readonly TriggerDefinition[] = [
  {
    char: "#",
    items: [
      { value: "DEM-12", label: "DEM-12" },
      { value: "DEM-14", label: "DEM-14" },
    ],
  },
];
</script>

<template>
  <JokiField name="description">
    <JokiFieldLabel>Description</JokiFieldLabel>
    <JokiTriggerMenu :triggers="triggers">
      <template #default="{ items }">
        <JokiTriggerMenuInput
          v-if="props.controlled"
          :as="props.as"
          :model-value="model"
          @update:model-value="onUpdate"
        />
        <JokiTriggerMenuInput
          v-else
          :as="props.as"
          :default-value="props.initialValue"
          @update:model-value="onUpdate"
        />
        <JokiTriggerMenuContent>
          <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
            {{ item.label }}
          </JokiTriggerMenuItem>
        </JokiTriggerMenuContent>
        <JokiTriggerMenuStatus />
      </template>
    </JokiTriggerMenu>
    <output data-testid="ssr-model">{{ model }}</output>
  </JokiField>
</template>
