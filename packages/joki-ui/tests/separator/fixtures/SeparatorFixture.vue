<script setup lang="ts">
import JokiSeparator from "../../../src/separator/JokiSeparator.vue";
import type { SeparatorOrientation } from "../../../src/separator/separator.js";

const props = defineProps<{
  readonly orientation?: SeparatorOrientation | undefined;
  readonly decorative?: boolean | undefined;
  readonly as?: string | undefined;
  readonly showSlot?: boolean | undefined;
  readonly title?: string | undefined;
}>();
</script>

<template>
  <JokiSeparator
    v-if="props.showSlot"
    :as="props.as"
    :orientation="props.orientation"
    :decorative="props.decorative"
    :title="props.title"
    class="fixture-separator"
    v-slot="{ orientation: slotOrientation }"
  >
    {{ slotOrientation }}
  </JokiSeparator>
  <JokiSeparator
    v-else
    :as="props.as"
    :orientation="props.orientation"
    :decorative="props.decorative"
    :title="props.title"
    class="fixture-separator"
  />
</template>
