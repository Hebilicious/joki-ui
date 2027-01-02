<script setup lang="ts">
import { computed } from "vue";
import { useFamily } from "../shared/context.js";
import { COMMAND } from "./command-context.js";

defineSlots<{
  default?(): unknown;
}>();

const props = defineProps<{ readonly value?: string | undefined }>();
const command = useFamily(COMMAND, "JokiCommandPage", "JokiCommand");
const active = computed(() => (props.value ?? null) === command.page());
</script>

<template>
  <slot v-if="active" />
</template>
