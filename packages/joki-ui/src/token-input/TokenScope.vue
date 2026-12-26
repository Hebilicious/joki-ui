<script setup lang="ts">
import { provideFamily } from "../shared/context.js";
import { TOKEN_INPUT_TOKEN } from "./token-input-context.js";

const props = defineProps<{
  readonly rootId: string;
  readonly tokenId: string;
}>();

provideFamily(TOKEN_INPUT_TOKEN, {
  rootId: props.rootId,
  tokenId: props.tokenId,
});
</script>

<template>
  <slot />
</template>
