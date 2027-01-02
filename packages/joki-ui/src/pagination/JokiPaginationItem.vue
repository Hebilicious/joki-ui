<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";
import { PAGINATION } from "./pagination-context.js";

defineSlots<{
  default?(): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { as: "li" },
);

useFamily(PAGINATION, "JokiPaginationItem", "JokiPagination");
</script>

<template>
  <component :is="props.as" :role="isTag(props.as, 'li') ? undefined : 'listitem'">
    <slot />
  </component>
</template>
