<script setup lang="ts">
import { computed } from "vue";
import { useFamily } from "../shared/context.js";
import { COMMAND } from "./command-context.js";

const query = defineModel<string>({ default: "" });
const command = useFamily(COMMAND, "JokiCommandInput", "JokiCommand");
const bindings = computed(() =>
  command.input(
    () => query.value,
    () => {
      query.value = "";
    },
  ),
);

function update(event: Event): void {
  if (event.target instanceof HTMLInputElement) query.value = event.target.value;
}
</script>

<template>
  <input type="text" :value="query" v-bind="bindings" @input="update" />
</template>
