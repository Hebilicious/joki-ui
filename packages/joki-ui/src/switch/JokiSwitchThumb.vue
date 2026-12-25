<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { SWITCH } from "./switch-context.js";

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "span" });
const sw = useFamily(SWITCH, "JokiSwitchThumb", "JokiSwitch");
</script>

<template>
  <component :is="props.as" v-bind="sw.thumb.value">
    <slot :checked="sw.checked.value" :disabled="sw.disabled.value" :readonly="sw.readonly.value" />
  </component>
</template>
