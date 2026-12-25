<script setup lang="ts">
import JokiCheckbox from "../../../src/checkbox/JokiCheckbox.vue";
import JokiCheckboxGroup from "../../../src/checkbox/JokiCheckboxGroup.vue";
import JokiCheckboxIndicator from "../../../src/checkbox/JokiCheckboxIndicator.vue";

const props = withDefaults(
  defineProps<{
    readonly modelValue: readonly string[];
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly disableC?: boolean;
  }>(),
  { disabled: false, readonly: false, disableC: false },
);
const emit = defineEmits<{ "update:modelValue": [value: string[]] }>();
</script>

<template>
  <form @submit.prevent>
    <JokiCheckboxGroup
      :model-value="props.modelValue"
      :all-values="['a', 'b', 'c']"
      :disabled="props.disabled"
      :readonly="props.readonly"
      name="items"
      aria-label="Items"
      @update:model-value="emit('update:modelValue', $event)"
    >
      <label>
        <JokiCheckbox parent>
          <JokiCheckboxIndicator class="indicator">✓</JokiCheckboxIndicator>
        </JokiCheckbox>
        All items
      </label>
      <label>
        <JokiCheckbox value="a">
          <JokiCheckboxIndicator class="indicator">✓</JokiCheckboxIndicator>
        </JokiCheckbox>
        Item A
      </label>
      <label>
        <JokiCheckbox value="b">
          <JokiCheckboxIndicator class="indicator">✓</JokiCheckboxIndicator>
        </JokiCheckbox>
        Item B
      </label>
      <label>
        <JokiCheckbox value="c" :disabled="props.disableC">
          <JokiCheckboxIndicator class="indicator">✓</JokiCheckboxIndicator>
        </JokiCheckbox>
        Item C
      </label>
    </JokiCheckboxGroup>
  </form>
</template>
