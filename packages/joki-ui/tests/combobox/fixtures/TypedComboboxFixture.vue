<script setup lang="ts">
import { shallowRef } from "vue";
import JokiCombobox from "../../../src/combobox/JokiCombobox.vue";
import JokiComboboxContent from "../../../src/combobox/JokiComboboxContent.vue";
import JokiComboboxInput from "../../../src/combobox/JokiComboboxInput.vue";
import JokiComboboxList from "../../../src/combobox/JokiComboboxList.vue";
import JokiComboboxOption from "../../../src/combobox/JokiComboboxOption.vue";
import type { ComboboxItemData, ComboboxValue } from "../../../src/combobox/combobox-context.js";

const props = withDefaults(
  defineProps<{
    readonly items: readonly ComboboxItemData[];
    readonly initialValue?: ComboboxValue | null;
    readonly decline?: boolean;
    readonly required?: boolean;
    readonly name?: string | undefined;
  }>(),
  {
    initialValue: null,
    decline: false,
    required: false,
    name: undefined,
  },
);

const emit = defineEmits<{
  proposed: [value: ComboboxValue | null];
}>();

const value = shallowRef<ComboboxValue | null>(props.initialValue);
const submitted = shallowRef("");

function onUpdate(next: ComboboxValue | null): void {
  emit("proposed", next);
  if (!props.decline) {
    value.value = next;
  }
}

function onSubmit(event: SubmitEvent): void {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  submitted.value = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
}
</script>

<template>
  <form @submit="onSubmit">
    <JokiCombobox
      :model-value="value"
      :items="items"
      :required="required"
      :name="name"
      @update:model-value="onUpdate"
    >
      <JokiComboboxInput aria-label="Choice" />
      <JokiComboboxContent>
        <JokiComboboxList aria-label="Choice">
          <JokiComboboxOption v-for="(item, index) in items" :key="`${typeof item.value}:${item.value}`" :index="index">
            {{ item.label }}
          </JokiComboboxOption>
        </JokiComboboxList>
      </JokiComboboxContent>
    </JokiCombobox>
    <button type="submit">Submit</button>
    <output aria-label="Submitted">{{ submitted }}</output>
  </form>
</template>
