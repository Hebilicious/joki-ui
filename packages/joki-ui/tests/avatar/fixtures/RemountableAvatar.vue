<script setup lang="ts">
import { ref } from "vue";
import { JokiAvatar, JokiAvatarFallback, JokiAvatarImage } from "../../../src/index.ts";

const props = defineProps<{
  readonly src: string;
}>();

const mountKey = ref(0);
</script>

<template>
  <div>
    <button type="button" @click="mountKey += 1">Remount</button>
    <JokiAvatar :key="mountKey" class="avatar">
      <JokiAvatarImage class="avatar-image" :src="props.src" alt="Ada Lovelace" />
      <JokiAvatarFallback class="avatar-fallback">AL</JokiAvatarFallback>
    </JokiAvatar>
  </div>
</template>
