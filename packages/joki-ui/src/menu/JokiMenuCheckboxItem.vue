<script setup lang="ts">
import { computed, useId } from "vue";
import { MENU } from "./menu-context.js";
import { useFamily } from "../shared/context.js";
import { isTag, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      checked: boolean;
      disabled: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly modelValue?: boolean | undefined;
    readonly defaultChecked?: boolean | undefined;
    readonly value?: string | undefined;
    readonly disabled?: boolean | undefined;
    readonly closeOnSelect?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultChecked: false,
    value: undefined,
    disabled: false,
    closeOnSelect: false,
    as: "button",
  },
);
const emit = defineEmits<{ "update:modelValue": [checked: boolean] }>();
const menu = useFamily(MENU, "JokiMenuCheckboxItem", "JokiMenu");
const key = useId();
const localChecked = menu.checkboxState(props.value, props.defaultChecked);
const checked = computed(() => (props.modelValue !== undefined ? props.modelValue : localChecked.value));

function toggle(): void {
  const next = !checked.value;
  if (props.modelValue === undefined) localChecked.value = next;
  emit("update:modelValue", next);
}
</script>

<template>
  <component
    :is="props.as"
    :type="isTag(props.as, 'button') ? 'button' : undefined"
    v-bind="
      menu.item(key, {
        role: 'menuitemcheckbox',
        checked,
        disabled: props.disabled,
        closeOnSelect: props.closeOnSelect,
        onSelect: toggle,
      })
    "
  >
    <slot :checked="checked" :disabled="props.disabled" />
  </component>
</template>
