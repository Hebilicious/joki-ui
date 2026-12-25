<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, useAttrs } from "vue";
import { useFamily } from "../shared/context.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { INPUT_GROUP } from "./input-context.js";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ readonly as?: string }>(), { as: "button" });
const attrs = useAttrs();
const group = useFamily(INPUT_GROUP, "JokiInputClear", "JokiInputGroup");

const unregister = group.registerClear();
onBeforeUnmount(unregister);

const buttonProps = computed(() => {
  const isButtonTag = props.as === "button";
  return mergeProps(
    {
      type: isButtonTag ? "button" : undefined,
      role: isButtonTag ? undefined : "button",
      tabindex: isButtonTag ? undefined : 0,
      ...group.dataAttrs(),
      onClick: (event: MouseEvent) => {
        if (event.defaultPrevented) return;
        group.clear(event);
      },
      onKeydown: isButtonTag
        ? undefined
        : (event: KeyboardEvent) => {
            if (event.defaultPrevented || isInputMethodKeydown(event)) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              group.clear(event);
            }
          },
    },
    attrs,
  );
});
</script>

<template>
  <component :is="props.as" v-if="group.canClear()" v-bind="buttonProps">
    <slot />
  </component>
</template>
