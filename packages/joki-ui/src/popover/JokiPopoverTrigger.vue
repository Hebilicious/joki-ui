<script setup lang="ts">
import { computed, useAttrs } from "vue";
import { POPOVER } from "./popover-context.js";
import { useFamily } from "../shared/context.js";
import { buildActionBindings, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: PolymorphicAs | undefined }>(), { as: "button" });
const attrs = useAttrs();
const popover = useFamily(POPOVER, "JokiPopoverTrigger", "JokiPopover");

const bindings = computed(() => {
  const { onClick, ...rest } = popover.trigger;
  return buildActionBindings({
    as: props.as,
    attrs,
    extra: rest,
    onPress: onClick,
  });
});

defineExpose({ focus: () => popover.elements.trigger()?.focus() });
</script>

<template>
  <component :is="props.as" v-bind="bindings">
    <slot :open="popover.open.value" />
  </component>
</template>
