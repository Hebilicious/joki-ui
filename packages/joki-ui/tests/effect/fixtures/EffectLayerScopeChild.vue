<script setup lang="ts">
import * as Effect from "effect/Effect";
import { shallowRef } from "vue";
import { useJokiRuntime } from "../../../src/effect/index.js";
import { Greeter, GreeterRuntime } from "./greeter.js";

const runtime = useJokiRuntime(GreeterRuntime);
const greeting = shallowRef("");

async function runGreeting(): Promise<void> {
  greeting.value = await runtime.runPromise(
    Effect.flatMap(Greeter, (greeter) => greeter.greet("Vapor")),
  );
}
</script>

<template>
  <div>
    <button type="button" @click="runGreeting">Greet</button>
    <output data-testid="greeting">{{ greeting }}</output>
  </div>
</template>
