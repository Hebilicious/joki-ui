<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { COLLAPSIBLE } from "./collapsible-context.js";

const collapsible = useFamily(COLLAPSIBLE, "JokiCollapsibleTrigger", "JokiCollapsible");
</script>

<!-- A `<details>` takes its first `<summary>` child as its control, so this part is always a `<summary>`. -->
<template>
  <summary v-bind="collapsible.trigger">
    <slot :open="collapsible.open.value" />
  </summary>
</template>
