<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiAvatar, JokiAvatarFallback, JokiAvatarImage } from "joki-ui";

const useValid = ref(true);
</script>

<template>
  <div class="jk-row">
    <JokiAvatar
      style="display: inline-flex; width: 48px; height: 48px; border-radius: 50%; overflow: hidden; align-items: center; justify-content: center; background: var(--accent-soft); color: var(--accent); font-weight: 700; border: 1px solid var(--line-strong)"
    >
      <JokiAvatarImage
        :src="useValid ? '/favicon.svg' : '/missing-avatar.png'"
        alt="joki-ui kite"
        style="width: 100%; height: 100%; object-fit: cover"
      />
      <JokiAvatarFallback :delay="100">JK</JokiAvatarFallback>
    </JokiAvatar>
    <button type="button" class="jk-btn" @click="useValid = !useValid">
      {{ useValid ? "Trigger fallback" : "Load image" }}
    </button>
  </div>
</template>
