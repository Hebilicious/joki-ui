<script setup lang="ts">
import { ref } from "vue";
import JokiHoverCard from "../../../src/hover-card/JokiHoverCard.vue";
import JokiHoverCardContent from "../../../src/hover-card/JokiHoverCardContent.vue";
import JokiHoverCardTrigger from "../../../src/hover-card/JokiHoverCardTrigger.vue";
import type { PlacementOptions } from "../../../src/shared/placement.js";

const open = defineModel<boolean>("open", { default: false });
const props = withDefaults(
  defineProps<{
    readonly placement?: PlacementOptions;
    readonly openDelay?: number;
    readonly closeDelay?: number;
    readonly disabled?: boolean;
    readonly textOnly?: boolean;
    readonly disabledCardControl?: boolean;
    readonly animate?: boolean;
    readonly triggerAs?: string;
  }>(),
  {
    placement: () => ({ offset: 8, padding: 8 }),
    disabled: false,
    textOnly: false,
    disabledCardControl: false,
    animate: false,
    triggerAs: "a",
  },
);

const triggerRef = ref<{ focus: () => void } | null>(null);
</script>

<template>
  <div class="hover-card-fixture">
    <button type="button">Before</button>
    <JokiHoverCard
      v-model:open="open"
      :placement="props.placement"
      :open-delay="props.openDelay"
      :close-delay="props.closeDelay"
      :disabled="props.disabled"
    >
      <JokiHoverCardTrigger
        ref="triggerRef"
        :as="props.triggerAs"
        :href="props.triggerAs === 'a' ? '#ada' : undefined"
        class="hover-card-trigger"
      >
        @ada
      </JokiHoverCardTrigger>
      <button type="button">After</button>
      <JokiHoverCardContent
        aria-label="Ada Lovelace"
        :class="['hover-card-panel', { animated: props.animate }]"
      >
        <p>Wrote the first program for the Analytical Engine.</p>
        <template v-if="!props.textOnly">
          <button v-if="props.disabledCardControl" type="button" disabled tabindex="0">Unavailable</button>
          <a href="#ada-profile">View profile</a>
          <button type="button">Follow</button>
        </template>
      </JokiHoverCardContent>
    </JokiHoverCard>
    <button type="button" @click="triggerRef?.focus()">Focus trigger</button>
    <output data-testid="open-state">{{ open ? "open" : "closed" }}</output>
  </div>
</template>

<style>
.hover-card-fixture {
  padding: 80px;
}
.hover-card-trigger {
  display: inline-block;
  padding: 4px 8px;
}
.hover-card-panel {
  width: 220px;
  padding: 12px;
  background: white;
  border: 1px solid #ccc;
}
.hover-card-panel.animated {
  opacity: 1;
  transition: opacity 80ms linear;
}
.hover-card-panel.animated[data-state="closed"] {
  opacity: 0;
}
</style>
