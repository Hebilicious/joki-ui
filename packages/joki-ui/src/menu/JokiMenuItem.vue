<script setup lang="ts">
import { useId } from "vue";
import { MENU } from "./menu-context.js";
import { useFamily } from "../shared/context.js";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean;
    readonly closeOnSelect?: boolean;
    readonly as?: string;
  }>(),
  { disabled: false, closeOnSelect: true, as: "button" },
);
const emit = defineEmits<{ select: [] }>();
const menu = useFamily(MENU, "JokiMenuItem", "JokiMenu");
const key = useId();
</script>

<template>
  <component
    :is="props.as"
    :type="props.as === 'button' ? 'button' : undefined"
    v-bind="
      menu.item(key, {
        disabled: props.disabled,
        closeOnSelect: props.closeOnSelect,
        onSelect: () => emit('select'),
      })
    "
  >
    <slot />
  </component>
</template>
