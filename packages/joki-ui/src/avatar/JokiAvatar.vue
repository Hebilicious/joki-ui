<script setup lang="ts">
import { provideFamily } from "../shared/context.js";
import {
  AVATAR,
  type AvatarLoadingStatus,
  type AvatarLoadingStatusChangeDetails,
} from "./avatar-context.js";
import { useJokiAvatar } from "./use-joki-avatar.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      status: AvatarLoadingStatus;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    as: "span",
  },
);

const emit = defineEmits<{
  loadingStatusChange: [status: AvatarLoadingStatus, details: AvatarLoadingStatusChangeDetails];
}>();

const avatar = useJokiAvatar({
  onLoadingStatusChange: (status, details) => emit("loadingStatusChange", status, details),
});

provideFamily(AVATAR, avatar);
</script>

<template>
  <component :is="props.as" :data-state="avatar.status">
    <slot :status="avatar.status" />
  </component>
</template>
