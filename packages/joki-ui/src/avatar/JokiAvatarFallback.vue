<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { AVATAR } from "./avatar-context.js";
import { normalizeFallbackDelay } from "./avatar-machine.js";

const props = withDefaults(
  defineProps<{
    readonly as?: string;
    /** Milliseconds to wait before showing the fallback so fast images do not flash it. */
    readonly delay?: number;
  }>(),
  {
    as: "span",
    delay: 0,
  },
);

const avatar = useFamily(AVATAR, "JokiAvatarFallback", "JokiAvatar");
const delayMs = computed(() => normalizeFallbackDelay(props.delay));

let registration: ReturnType<typeof avatar.registerFallback> | undefined;

onMounted(() => {
  registration = avatar.registerFallback(delayMs.value);
});

watch(delayMs, (next) => {
  registration?.update(next);
});

onBeforeUnmount(() => {
  registration?.unregister();
  registration = undefined;
});

const visible = computed(() => avatar.status !== "loaded" && (delayMs.value <= 0 || avatar.delayReady));
</script>

<template>
  <component :is="props.as" v-if="visible" :data-state="avatar.status">
    <slot :status="avatar.status" />
  </component>
</template>
