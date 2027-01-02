<script setup lang="ts">
import { computed } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { MENU, MENU_RADIO_GROUP } from "./menu-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: string | null;
      disabled: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | null | undefined;
    readonly defaultValue?: string | null | undefined;
    readonly name?: string | undefined;
    readonly disabled?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: null,
    name: undefined,
    disabled: false,
    as: "div",
  },
);
const emit = defineEmits<{ "update:modelValue": [value: string] }>();
const menu = useFamily(MENU, "JokiMenuRadioGroup", "JokiMenu");
const localValue = menu.radioState(props.name, props.defaultValue ?? null);
const value = computed<string | null>(() => (props.modelValue !== undefined ? props.modelValue : localValue.value));

function select(next: string): void {
  if (props.disabled || value.value === next) return;
  if (props.modelValue === undefined) localValue.value = next;
  emit("update:modelValue", next);
}

provideFamily(MENU_RADIO_GROUP, {
  value,
  disabled: () => props.disabled,
  select,
});
</script>

<template>
  <component :is="props.as" role="group" :data-disabled="props.disabled ? '' : undefined">
    <slot :value="value" :disabled="props.disabled" />
  </component>
</template>
