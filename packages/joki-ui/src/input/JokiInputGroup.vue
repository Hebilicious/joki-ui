<script setup lang="ts">
import { provideFamily } from "../shared/context.js";
import { INPUT_GROUP } from "./input-context.js";
import { useJokiInputGroup } from "./use-joki-input-group.js";
import { usePolymorphicElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      filled: boolean;
      disabled: boolean;
      readonly: boolean;
      clear: (event?: Event) => void;
  }) => any;
}>();

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "div" });
const [root, vEl] = usePolymorphicElement();

const group = useJokiInputGroup({ root });
provideFamily(INPUT_GROUP, group.context);

defineExpose({
  focus: () => group.focus(),
  clear: () => group.clear(),
});
</script>

<template>
  <component :is="props.as" v-el v-bind="group.root.value">
    <slot
      :filled="group.filled.value"
      :disabled="group.disabled.value"
      :readonly="group.readonly.value"
      :clear="group.clear"
    />
  </component>
</template>
