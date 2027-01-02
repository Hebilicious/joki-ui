<script setup lang="ts">
import { computed, useId } from "vue";
import { useFamily } from "../shared/context.js";
import { MENU, MENU_RADIO_GROUP } from "./menu-context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      checked: boolean;
      disabled: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly value: string;
    readonly disabled?: boolean | undefined;
    readonly closeOnSelect?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    disabled: false,
    closeOnSelect: false,
    as: "button",
  },
);
const group = useFamily(MENU_RADIO_GROUP, "JokiMenuRadioItem", "JokiMenuRadioGroup");
const menu = useFamily(MENU, "JokiMenuRadioItem", "JokiMenu");
const key = useId();
const checked = computed(() => group.value.value === props.value);
const disabled = computed(() => props.disabled || group.disabled());
</script>

<template>
  <component
    :is="props.as"
    :type="isTag(props.as, 'button') ? 'button' : undefined"
    v-bind="
      menu.item(key, {
        role: 'menuitemradio',
        checked,
        disabled,
        closeOnSelect: props.closeOnSelect,
        onSelect: () => group.select(props.value),
      })
    "
  >
    <slot :checked="checked" :disabled="disabled" />
  </component>
</template>
