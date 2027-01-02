<script setup lang="ts">
import { computed, shallowRef } from "vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
import JokiSelect from "../../../src/select/JokiSelect.vue";
import JokiSelectContent from "../../../src/select/JokiSelectContent.vue";
import JokiSelectList from "../../../src/select/JokiSelectList.vue";
import JokiSelectOption from "../../../src/select/JokiSelectOption.vue";
import JokiSelectTrigger from "../../../src/select/JokiSelectTrigger.vue";
import type { SelectItemData } from "../../../src/select/select-context.js";

const props = withDefaults(
  defineProps<{
    readonly items: readonly SelectItemData<unknown>[];
    readonly initialValue?: unknown;
    readonly defaultValue?: unknown;
    readonly uncontrolled?: boolean;
    readonly name?: string | undefined;
    readonly fieldName?: string | undefined;
    readonly form?: string | undefined;
    readonly required?: boolean;
    readonly readonly?: boolean;
    readonly disabled?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly itemToString?: ((value: unknown) => string) | undefined;
  }>(),
  {
    uncontrolled: false,
    name: undefined,
    fieldName: "region",
    form: undefined,
    required: false,
    readonly: false,
    disabled: false,
    fieldsetDisabled: false,
    itemToString: undefined,
  },
);

const model = shallowRef<unknown>(props.initialValue ?? null);
const submitted = shallowRef("");
const submitCount = shallowRef(0);

const currentLabel = computed(() => {
  const found = props.items.find((item) => Object.is(item.value, model.value));
  return found?.label ?? "Pick one";
});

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
      <fieldset v-if="props.form === undefined" :disabled="props.fieldsetDisabled">
        <JokiField :name="props.fieldName">
          <JokiFieldLabel>Region</JokiFieldLabel>
          <JokiSelect
            v-if="props.uncontrolled"
            :default-value="props.defaultValue"
            :items="props.items"
            :name="props.name"
            :required="props.required"
            :readonly="props.readonly"
            :disabled="props.disabled"
            :item-to-string="props.itemToString"
            v-slot="{ value }"
          >
            <JokiSelectTrigger>{{ props.items.find((i) => Object.is(i.value, value))?.label ?? "Pick one" }}</JokiSelectTrigger>
            <JokiSelectContent>
              <JokiSelectList aria-label="Region">
                <JokiSelectOption v-for="(item, index) in props.items" :key="index" :index="index">
                  {{ item.label }}
                </JokiSelectOption>
              </JokiSelectList>
            </JokiSelectContent>
          </JokiSelect>
          <JokiSelect
            v-else
            v-model="model"
            :default-value="props.defaultValue"
            :items="props.items"
            :name="props.name"
            :required="props.required"
            :readonly="props.readonly"
            :disabled="props.disabled"
            :item-to-string="props.itemToString"
          >
            <JokiSelectTrigger>{{ currentLabel }}</JokiSelectTrigger>
            <JokiSelectContent>
              <JokiSelectList aria-label="Region">
                <JokiSelectOption v-for="(item, index) in props.items" :key="index" :index="index">
                  {{ item.label }}
                </JokiSelectOption>
              </JokiSelectList>
            </JokiSelectContent>
          </JokiSelect>
          <JokiFieldError>Region is required.</JokiFieldError>
        </JokiField>
      </fieldset>
      <button type="submit">Submit</button>
      <button type="reset">Reset</button>
      <output aria-label="Submitted">{{ submitted }}</output>
    </form>

    <JokiSelect
      v-if="props.form !== undefined"
      v-model="model"
      :default-value="props.defaultValue"
      :items="props.items"
      :name="props.name ?? props.fieldName"
      :form="props.form"
      :required="props.required"
      :readonly="props.readonly"
      :disabled="props.disabled"
      :item-to-string="props.itemToString"
    >
      <JokiSelectTrigger aria-label="Region">{{ currentLabel }}</JokiSelectTrigger>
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
