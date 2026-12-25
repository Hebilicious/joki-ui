<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiField,
  JokiFieldDescription,
  JokiFieldError,
  JokiFieldLabel,
  JokiRating,
  JokiRatingItem,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly required?: boolean;
    readonly name?: string;
    readonly initial?: number | null;
  }>(),
  {
    disabled: false,
    required: false,
    name: "score",
    initial: null,
  },
);

const score = shallowRef<number | null>(props.initial);
</script>

<template>
  <form @submit.prevent>
    <JokiField :name="props.name" :disabled="props.disabled">
      <JokiFieldLabel>Overall rating</JokiFieldLabel>
      <JokiRating v-model="score" :required="props.required" v-slot="{ items }">
        <JokiRatingItem
          v-for="index in items"
          :key="index"
          :index="index"
          class="rating-item"
          style="display: inline-block; width: 24px; height: 24px"
          v-slot="{ fill }"
        >
          <span>{{ fill }}</span>
        </JokiRatingItem>
      </JokiRating>
      <JokiFieldDescription>Pick from 1 to 5 stars.</JokiFieldDescription>
      <JokiFieldError match="valueMissing">Rating is required.</JokiFieldError>
    </JokiField>
    <button type="submit">Submit</button>
  </form>
</template>
