<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { AVATAR } from "./avatar-context.js";

defineOptions({ inheritAttrs: false });

// Keep a 1x1 box instead of `display: none` or `hidden` so `loading="lazy"` still fetches the image.
const HIDDEN_IMAGE_STYLE = {
  position: "absolute",
  width: "1px",
  height: "1px",
  opacity: "0",
  pointerEvents: "none",
} as const;

const attrs = useAttrs();
const avatar = useFamily(AVATAR, "JokiAvatarImage", "JokiAvatar");
const image = useTemplateRef<HTMLImageElement>("image");

let unbind: (() => void) | undefined;

onMounted(() => {
  const el = image.value;
  if (el !== null) {
    unbind = avatar.bindImage(el);
  }
});

onBeforeUnmount(() => {
  unbind?.();
  unbind = undefined;
});

const bindings = computed(() => {
  const base = mergeProps({ "data-state": avatar.status }, attrs);
  if (avatar.status !== "loaded") {
    return mergeProps(base, {
      "aria-hidden": "true",
      style: HIDDEN_IMAGE_STYLE,
    });
  }
  return base;
});
</script>

<template>
  <img ref="image" v-bind="bindings" />
</template>
