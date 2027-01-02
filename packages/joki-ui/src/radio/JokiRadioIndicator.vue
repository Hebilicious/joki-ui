<script setup lang="ts">
import { useFamily } from "../shared/context.js";
import { RADIO_ITEM } from "./radio-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      checked: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    /** Keeps the indicator in the DOM while unchecked, with `data-state="unchecked"`. */
    readonly keepMounted?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  { keepMounted: false, as: "span" },
);

const item = useFamily(RADIO_ITEM, "JokiRadioIndicator", "JokiRadio");
</script>

<template>
  <component :is="props.as" v-if="props.keepMounted || item.checked()" v-bind="item.indicator()">
    <slot :checked="item.checked()" />
  </component>
</template>
