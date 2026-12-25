<script setup lang="ts">
import { computed, onBeforeUnmount } from "vue";
import { useFamily } from "../shared/context.js";
import { COMMAND } from "./command-context.js";

const query = defineModel<string>({ default: "" });
const command = useFamily(COMMAND, "JokiCommandInput", "JokiCommand");

const disconnect = command.connectInput({
  getQuery: () => query.value,
  setQuery: (next) => {
    query.value = next;
  },
});
onBeforeUnmount(disconnect);

const bindings = computed(() => command.input());

function update(event: Event): void {
  if (event.target instanceof HTMLInputElement) query.value = event.target.value;
}
</script>

<template>
  <input type="text" :value="query" v-bind="bindings" @input="update" />
</template>
