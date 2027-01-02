<script setup lang="ts">
import { shallowRef } from "vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
import JokiSelect from "../../../src/select/JokiSelect.vue";
import JokiSelectContent from "../../../src/select/JokiSelectContent.vue";
import JokiSelectList from "../../../src/select/JokiSelectList.vue";
import JokiSelectOption from "../../../src/select/JokiSelectOption.vue";
import JokiSelectTrigger from "../../../src/select/JokiSelectTrigger.vue";
import type { SelectItemData } from "../../../src/select/select-context.js";

const props = withDefaults(
  defineProps<{
    readonly items: readonly SelectItemData[];
    readonly initialValue?: {} | null | undefined;
    readonly defaultValue?: {} | null | undefined;
    readonly uncontrolled?: boolean;
    readonly name?: string | undefined;
    readonly form?: string | undefined;
    readonly required?: boolean;
    readonly readonly?: boolean;
    readonly itemToString?: ((value: {}) => string) | undefined;
  }>(),
  {
    uncontrolled: false,
    name: undefined,
    form: undefined,
    required: false,
    readonly: false,
    itemToString: undefined,
  },
);

const model = shallowRef<{} | null>(props.initialValue ?? null);
const submitted = shallowRef("");
const submitCount = shallowRef(0);

function labelFor(value: unknown): string {
  return props.items.find((item) => Object.is(item.value, value))?.label ?? "Pick one";
}

function onUpdate(next: {} | null): void {
  if (!props.uncontrolled) model.value = next;
}

function onSubmit(event: SubmitEvent): void {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  submitCount.value += 1;
  submitted.value = `${submitCount.value}:${[...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&")}`;
}
</script>

<template>
  <div>
    <form :id="props.form" @submit="onSubmit">
      <JokiField v-if="props.form === undefined" name="region">
        <JokiFieldLabel>Region</JokiFieldLabel>
        <JokiSelect
          :model-value="props.uncontrolled ? undefined : model"
          :default-value="props.defaultValue"
          :items="props.items"
          :name="props.name"
          :required="props.required"
          :readonly="props.readonly"
          :item-to-string="props.itemToString"
          @update:model-value="onUpdate"
          v-slot="{ value }"
        >
          <JokiSelectTrigger>{{ labelFor(value) }}</JokiSelectTrigger>
          <JokiSelectContent>
            <JokiSelectList aria-label="Region">
              <JokiSelectOption v-for="(item, index) in props.items" :key="index" :index="index">
                {{ item.label }}
              </JokiSelectOption>
            </JokiSelectList>
          </JokiSelectContent>
        </JokiSelect>
      </JokiField>
      <button type="submit">Submit</button>
      <button type="reset">Reset</button>
      <output aria-label="Submitted">{{ submitted }}</output>
    </form>

    <JokiSelect
      v-if="props.form !== undefined"
      :model-value="props.uncontrolled ? undefined : model"
      :default-value="props.defaultValue"
      :items="props.items"
      :name="props.name ?? 'region'"
      :form="props.form"
      :required="props.required"
      :readonly="props.readonly"
      :item-to-string="props.itemToString"
      @update:model-value="onUpdate"
      v-slot="{ value }"
    >
      <JokiSelectTrigger aria-label="Region">{{ labelFor(value) }}</JokiSelectTrigger>
      <JokiSelectContent>
        <JokiSelectList aria-label="Region">
          <JokiSelectOption v-for="(item, index) in props.items" :key="index" :index="index">
            {{ item.label }}
          </JokiSelectOption>
        </JokiSelectList>
      </JokiSelectContent>
    </JokiSelect>
  </div>
</template>
