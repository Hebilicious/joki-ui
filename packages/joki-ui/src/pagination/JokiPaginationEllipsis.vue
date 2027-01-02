<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { PAGINATION } from "./pagination-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "span" },
);

useFamily(PAGINATION, "JokiPaginationEllipsis", "JokiPagination");
</script>

<template>
  <component :is="props.as" aria-hidden="true">
    <slot>…</slot>
  </component>
</template>
