<script setup lang="ts">
import { computed, mergeProps, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { RATING, type RatingItemFillState } from "./rating-context.js";
import RatingRadio from "./RatingRadio.vue";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: {
    readonly value: number;
    readonly fill: number;
    readonly state: RatingItemFillState;
    readonly checked: boolean;
    readonly highlighted: boolean;
    readonly disabled: boolean;
    readonly readonly: boolean;
  }): unknown;
}>();

const props = withDefaults(
  defineProps<{
    /** Which star this is, 1-indexed. */
    readonly value: number;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "span" },
);

const attrs = useAttrs();
const rating = useFamily(RATING, "JokiRatingItem", "JokiRating");

const itemState = computed(() => rating.itemState(props.value));
const scores = computed(() => rating.itemValues(props.value));
const bindings = computed(() => mergeProps(rating.itemAttrs(props.value), attrs));
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot
      :value="itemState.value"
      :fill="itemState.fill"
      :state="itemState.state"
      :checked="itemState.checked"
      :highlighted="itemState.highlighted"
      :disabled="itemState.disabled"
      :readonly="itemState.readonly"
    />
    <RatingRadio
      v-for="(score, partIndex) in scores"
      :key="score"
      :score="score"
      :part-index="partIndex"
      :parts="scores.length"
    />
  </component>
</template>
