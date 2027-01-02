<script setup lang="ts">
import type * as Layer from "effect/Layer";
import EffectLayerScopeChild from "./EffectLayerScopeChild.vue";
import { GreeterRuntime, type Greeter } from "./greeter.js";

const props = defineProps<{
  readonly layer: Layer.Layer<Greeter, never, never>;
}>();

GreeterRuntime.provideLayer(props.layer);
</script>

<template>
  <EffectLayerScopeChild />
</template>
