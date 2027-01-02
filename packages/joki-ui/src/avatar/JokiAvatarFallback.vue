<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { AVATAR } from "./avatar-context.js";
import { normalizeFallbackDelay } from "./avatar-machine.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { AvatarLoadingStatus } from "./avatar-context.js";

defineSlots<{
  default?: (props: {
      status: AvatarLoadingStatus;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    /** Milliseconds to wait before showing the fallback so fast images do not flash it. */
    readonly delay?: number | undefined;
  }>(),
  {
    as: "span",
    delay: 0,
  },
);

const avatar = useFamily(AVATAR, "JokiAvatarFallback", "JokiAvatar");
const delayMs = computed(() => normalizeFallbackDelay(props.delay));

onMounted(() => {
  avatar.setFallbackDelay(delayMs.value);
});

watch(delayMs, (next) => {
  avatar.setFallbackDelay(next);
});

onBeforeUnmount(() => {
  avatar.setFallbackDelay(null);
});

const visible = computed(() => avatar.status !== "loaded" && (delayMs.value <= 0 || avatar.delayReady));
</script>

<template>
  <component :is="props.as" v-if="visible" :data-state="avatar.status">
    <slot :status="avatar.status" />
  </component>
</template>
