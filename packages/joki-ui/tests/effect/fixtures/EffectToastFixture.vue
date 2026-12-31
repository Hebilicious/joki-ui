<script setup lang="ts">
import type * as Effect from "effect/Effect";
import {
  JokiToast,
  JokiToastClose,
  JokiToastDescription,
  JokiToastRegion,
  JokiToastTitle,
  type Toaster,
} from "../../../src/index.js";
import {
  useEffectToast,
  type EffectToastMessages,
} from "../../../src/effect/index.js";

const props = defineProps<{
  readonly toaster: Toaster;
  readonly createEffect: () => Effect.Effect<string, { readonly code: string }, never>;
  readonly messages: EffectToastMessages<string, { readonly code: string }>;
}>();

const runToast = useEffectToast({ toaster: props.toaster });

function trigger(): void {
  runToast(props.createEffect(), props.messages);
}
</script>

<template>
  <div>
    <button type="button" @click="trigger">Run toast</button>
    <JokiToastRegion :toaster="props.toaster" class="effect-toast-region">
      <template #default="{ toast: item }">
        <JokiToast>
          <JokiToastTitle v-if="item.title !== undefined" />
          <JokiToastDescription v-if="item.description !== undefined" />
          <JokiToastClose>Dismiss</JokiToastClose>
        </JokiToast>
      </template>
    </JokiToastRegion>
  </div>
</template>

<style>
.effect-toast-region {
  position: fixed;
  inset: auto 16px 16px auto;
}
</style>
