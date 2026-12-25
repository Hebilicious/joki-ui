<script setup lang="ts">
import {
  JokiAvatar,
  JokiAvatarFallback,
  JokiAvatarImage,
  type AvatarLoadingStatus,
  type AvatarLoadingStatusChangeDetails,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly as?: string;
    readonly fallbackAs?: string;
    readonly src?: string | undefined;
    readonly srcset?: string | undefined;
    readonly alt?: string;
    readonly initials?: string;
    readonly delay?: number;
    readonly showImage?: boolean;
    readonly showFallback?: boolean;
    readonly imageKey?: number;
    readonly referrerPolicy?: "no-referrer" | undefined;
    readonly crossOrigin?: "anonymous" | undefined;
    readonly imageStyle?: Record<string, string> | undefined;
    readonly onStatusChange?:
      | ((status: AvatarLoadingStatus, details: AvatarLoadingStatusChangeDetails) => void)
      | undefined;
    readonly onImageLoad?: ((event: Event) => void) | undefined;
    readonly onImageError?: ((event: Event) => void) | undefined;
  }>(),
  {
    as: "span",
    fallbackAs: "span",
    src: undefined,
    srcset: undefined,
    alt: "Ada Lovelace",
    initials: "AL",
    delay: 0,
    showImage: true,
    showFallback: true,
    imageKey: 0,
    referrerPolicy: undefined,
    crossOrigin: undefined,
    imageStyle: undefined,
  },
);

function handleStatusChange(
  status: AvatarLoadingStatus,
  details: AvatarLoadingStatusChangeDetails,
): void {
  props.onStatusChange?.(status, details);
}
</script>

<template>
  <JokiAvatar
    :as="props.as"
    class="avatar"
    @loading-status-change="handleStatusChange"
  >
    <template #default="{ status }">
      <JokiAvatarImage
        v-if="props.showImage"
        :key="props.imageKey"
        class="avatar-image"
        :src="props.src"
        :srcset="props.srcset"
        :alt="props.alt"
        :referrerpolicy="props.referrerPolicy"
        :crossorigin="props.crossOrigin"
        :style="props.imageStyle"
        @load="props.onImageLoad?.($event)"
        @error="props.onImageError?.($event)"
      />
      <JokiAvatarFallback
        v-if="props.showFallback"
        :as="props.fallbackAs"
        class="avatar-fallback"
        :delay="props.delay"
      >
        {{ props.initials }}
      </JokiAvatarFallback>
      <output class="avatar-status" :data-slot-status="status">{{ status }}</output>
    </template>
  </JokiAvatar>
</template>
