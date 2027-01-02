<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { SWITCH } from "./switch-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      checked: boolean;
      disabled: boolean;
      readonly: boolean;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "span" });
const sw = useFamily(SWITCH, "JokiSwitchThumb", "JokiSwitch");
</script>

<template>
  <component :is="props.as" v-bind="sw.thumb.value">
    <slot :checked="sw.checked.value" :disabled="sw.disabled.value" :readonly="sw.readonly.value" />
  </component>
</template>
