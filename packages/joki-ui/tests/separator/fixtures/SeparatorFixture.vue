<script setup lang="ts">
import { ref, watch } from "vue";
import JokiSeparator from "../../../src/separator/JokiSeparator.vue";
import type { SeparatorOrientation } from "../../../src/separator/separator.js";

const props = withDefaults(
  defineProps<{
    readonly orientation?: SeparatorOrientation;
    readonly decorative?: boolean;
    readonly as?: string;
    readonly showControls?: boolean;
    readonly showSlot?: boolean;
    readonly title?: string | undefined;
  }>(),
  {
    orientation: "horizontal",
    decorative: false,
    as: "div",
    showControls: false,
    showSlot: false,
    title: undefined,
  },
);

const currentOrientation = ref<SeparatorOrientation>(props.orientation);
const isDecorative = ref<boolean>(props.decorative);

watch(
  () => props.orientation,
  (next) => {
    currentOrientation.value = next;
  },
);
watch(
  () => props.decorative,
  (next) => {
    isDecorative.value = next;
  },
);
</script>

<template>
  <div>
    <JokiSeparator
      v-if="props.showSlot"
      :as="props.as"
      :orientation="currentOrientation"
      :decorative="isDecorative"
      :title="props.title"
      class="fixture-separator"
      v-slot="{ orientation: slotOrientation }"
    >
      {{ slotOrientation }}
    </JokiSeparator>
    <JokiSeparator
      v-else
      :as="props.as"
      :orientation="currentOrientation"
      :decorative="isDecorative"
      :title="props.title"
      class="fixture-separator"
    />
    <div v-if="props.showControls">
      <button type="button" @click="currentOrientation = 'vertical'">Set vertical</button>
      <button type="button" @click="currentOrientation = 'horizontal'">Set horizontal</button>
      <button type="button" @click="isDecorative = !isDecorative">Toggle decorative</button>
    </div>
  </div>
</template>
