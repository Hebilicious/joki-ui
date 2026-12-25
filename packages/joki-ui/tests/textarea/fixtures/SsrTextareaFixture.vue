<script setup lang="ts">
import { shallowRef } from "vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";
import JokiTextarea from "../../../src/textarea/JokiTextarea.vue";

const props = withDefaults(
  defineProps<{
    readonly initialText?: string;
    readonly invalid?: boolean | undefined;
  }>(),
  {
    initialText: "Initial note",
    invalid: undefined,
  },
);

const text = shallowRef(props.initialText);
const submitted = shallowRef(0);
</script>

<template>
  <form @submit.prevent="submitted += 1">
    <JokiField name="summary" :invalid="props.invalid">
      <JokiFieldLabel>Summary</JokiFieldLabel>
      <JokiTextarea
        v-model="text"
        auto-resize
        submit-on="mod+enter"
        required
        rows="1"
        style="width: 240px; max-height: 120px"
      />
      <JokiFieldDescription>Keep it brief.</JokiFieldDescription>
      <JokiFieldError>Summary is required.</JokiFieldError>
    </JokiField>
    <button type="reset">Reset</button>
  </form>
  <output data-testid="ssr-submitted">{{ submitted }}</output>
  <output data-testid="ssr-model">{{ text }}</output>
</template>
