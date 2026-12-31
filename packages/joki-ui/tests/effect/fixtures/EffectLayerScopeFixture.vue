<script setup lang="ts">
import type * as Layer from "effect/Layer";
import { provideJokiLayer } from "../../../src/effect/index.js";
import EffectLayerScopeChild from "./EffectLayerScopeChild.vue";
import type { Greeter } from "./greeter.js";

const props = defineProps<{
  readonly layer: Layer.Layer<Greeter, never, never>;
}>();

provideJokiLayer(props.layer);
</script>

<template>
  <EffectLayerScopeChild />
</template>
