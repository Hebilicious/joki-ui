<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import type { PaginationStepState } from "./pagination-context.js";
import { usePaginationStep } from "./use-joki-pagination.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: PaginationStepState): unknown;
}>();

const props = defineProps<{
  readonly as?: PolymorphicAs | undefined;
}>();

const attrs = useAttrs();
const control = useTemplateRef<HTMLElement>("control");
const step = usePaginationStep("previous", "JokiPaginationPrevious", () => props.as, attrs, control);

defineExpose({ focus: () => control.value?.focus() });
</script>

<template>
  <component :is="step.tag.value" ref="control" v-bind="step.bindings.value">
    <slot :page="step.state.value.page" :disabled="step.state.value.disabled" />
  </component>
</template>
