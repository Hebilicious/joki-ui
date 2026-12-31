<script setup lang="ts">
import type * as Effect from "effect/Effect";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import {
  JokiToast,
  JokiToastClose,
  JokiToastDescription,
  JokiToastRegion,
  JokiToastTitle,
  type ToastDismissDetails,
  type Toaster,
} from "../../../src/index.js";
import {
  provideJokiRuntime,
  useEffectToast,
  type EffectToastMessages,
} from "../../../src/effect/index.js";

const props = withDefaults(
  defineProps<{
    readonly toaster: Toaster;
    readonly runtime?: ManagedRuntime.ManagedRuntime<never, never> | undefined;
    readonly createEffect: () => Effect.Effect<string, { readonly code: string }, never>;
    readonly messages: EffectToastMessages<string, { readonly code: string }>;
    readonly interruptOnDismiss?: boolean | undefined;
    readonly onDismiss?: ((details: ToastDismissDetails) => void) | undefined;
  }>(),
  {
    runtime: undefined,
    interruptOnDismiss: undefined,
    onDismiss: undefined,
  },
);

if (props.runtime !== undefined) {
  provideJokiRuntime(props.runtime);
}

const runToast = useEffectToast({
  toaster: props.toaster,
  interruptOnDismiss: props.interruptOnDismiss,
});

function trigger(): void {
  runToast(props.createEffect(), props.messages, {
    onDismiss: props.onDismiss,
  });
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
