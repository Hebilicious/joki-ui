<script setup lang="ts">
import { computed, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { RATING } from "./rating-context.js";

const props = defineProps<{
  readonly score: number;
  readonly partIndex: number;
  readonly parts: number;
}>();

const rating = useFamily(RATING, "RatingRadio", "JokiRating");
const control = useTemplateRef<HTMLButtonElement>("control");
const input = useTemplateRef<HTMLInputElement>("input");

rating.registerRadio({
  score: () => props.score,
  control,
  input,
});

watch(
  [input, () => rating.initial() === props.score],
  ([el, isInitial]) => {
    if (el !== null) el.defaultChecked = isInitial;
  },
  { immediate: true, flush: "sync" },
);

watch(
  [input, () => rating.value() === props.score],
  ([el, checked]) => {
    if (el !== null && el.checked !== checked) el.checked = checked;
  },
  { immediate: true, flush: "sync" },
);

const radioBindings = computed(() => rating.radioAttrs(props.score, props.partIndex, props.parts));
const inputBindings = computed(() => rating.inputAttrs(props.score));
</script>

<template>
  <button ref="control" v-bind="radioBindings" />
  <input ref="input" v-bind="inputBindings" />
</template>
