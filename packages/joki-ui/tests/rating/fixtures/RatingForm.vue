<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiRating,
  JokiRatingItem,
  type RatingValueChangeDetails,
  type RatingValueLabelDetails,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly controlled?: boolean;
    readonly initial?: number | null | undefined;
    readonly defaultValue?: number | null | undefined;
    readonly max?: number;
    readonly step?: number;
    readonly deselectable?: boolean;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly loop?: boolean;
    readonly name?: string | null | undefined;
    readonly cancelScore?: number | null | undefined;
    readonly rejectUpdate?: boolean;
    readonly fieldsetDisabled?: boolean;
    readonly getValueLabel?: ((value: number, details: RatingValueLabelDetails) => string) | undefined;
  }>(),
  {
    controlled: true,
    initial: undefined,
    defaultValue: undefined,
    max: 5,
    step: 1,
    deselectable: false,
    disabled: false,
    readonly: false,
    required: false,
    loop: false,
    name: "quality",
    cancelScore: undefined,
    rejectUpdate: false,
    fieldsetDisabled: false,
    getValueLabel: undefined,
  },
);

const emit = defineEmits<{
  change: [value: number | null, reason: string];
  submit: [entries: string];
}>();

const selected = shallowRef<number | null>(props.initial ?? null);

function onValueChange(next: number | null, details: RatingValueChangeDetails) {
  emit("change", next, details.reason);
  if (props.cancelScore !== undefined && next === props.cancelScore) {
    details.cancel();
  }
}

function onUpdate(next: number | null) {
  if (!props.rejectUpdate) selected.value = next;
}

function onSubmit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement;
  const entries = [...new FormData(form).entries()].map(([key, value]) => `${key}=${String(value)}`).join("&");
  emit("submit", entries);
}
</script>

<template>
  <form @submit.prevent="onSubmit">
    <button type="button">Before</button>
    <fieldset :disabled="props.fieldsetDisabled">
      <JokiRating
        class="rating-root"
        :aria-label="props.readonly ? undefined : 'Quality'"
        :model-value="props.controlled ? selected : undefined"
        :default-value="props.controlled ? props.defaultValue : (props.defaultValue ?? props.initial)"
        :max="props.max"
        :step="props.step"
        :deselectable="props.deselectable"
        :disabled="props.disabled"
        :readonly="props.readonly"
        :required="props.required"
        :loop="props.loop"
        :name="props.name === null ? undefined : props.name"
        :get-value-label="props.getValueLabel"
        @update:model-value="onUpdate"
        @value-change="onValueChange"
        v-slot="{ items }"
      >
        <JokiRatingItem
          v-for="star in items"
          :key="star"
          :value="star"
          class="rating-item"
          style="display: inline-block; width: 24px; height: 24px"
          v-slot="{ fill }"
        >
          <span class="star-fill">{{ fill }}</span>
        </JokiRatingItem>
      </JokiRating>
    </fieldset>
    <button type="submit">Save</button>
    <button type="reset">Reset</button>
  </form>
</template>
