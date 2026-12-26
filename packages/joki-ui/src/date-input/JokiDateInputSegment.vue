<script setup lang="ts">
import { computed, useAttrs, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import type {
  DateInputSegmentData,
  EditableSegmentType,
} from "../shared/segmented-date-time/index.js";
import { DATE_INPUT, type DateInputSegmentState } from "./date-input-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: Omit<DateInputSegmentState, "key">): unknown;
}>();

const props = defineProps<{
  readonly segment: DateInputSegmentData;
}>();

const attrs = useAttrs();
const inputEl = useTemplateRef<HTMLInputElement>("input");
const family = useFamily(DATE_INPUT, "JokiDateInputSegment", "JokiDateInput");

const current = computed(() => family.segmentData(props.segment));
const bindings = computed(() => family.segmentBindings(props.segment, attrs));

watch(
  inputEl,
  (el, _prev, onCleanup) => {
    if (el === null) return;
    const initialType = current.value.type;
    if (initialType === "literal") return;
    const getType = (): EditableSegmentType => {
      const next = current.value.type;
      return next === "literal" ? initialType : next;
    };
    onCleanup(family.registerSegment(el, getType));
  },
  { flush: "sync" },
);
</script>

<template>
  <input v-if="current.editable" ref="input" v-bind="bindings" />
  <span v-else v-bind="bindings">
    <slot
      :type="current.type"
      :text="current.text"
      :value="current.value"
      :min="current.min"
      :max="current.max"
      :empty="current.empty"
      :editable="current.editable"
      :label="current.label"
      :disabled="current.disabled"
      :readonly="current.readonly"
      :required="current.required"
      :invalid="current.invalid"
    >{{ current.text }}</slot>
  </span>
</template>
