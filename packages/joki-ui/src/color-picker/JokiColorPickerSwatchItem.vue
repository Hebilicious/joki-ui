<script setup lang="ts">
import { computed, inject, mergeProps, useAttrs, useId, useTemplateRef } from "vue";
import { useFamily } from "../shared/context.js";
import { type PolymorphicAs } from "../shared/polymorphic.js";
import {
  COLOR_PICKER,
  COLOR_PICKER_SWATCHES,
  definedAttrs,
  type ColorPickerSwatchItemState,
  type RegisteredSwatchItem,
} from "./color-picker-context.js";

defineOptions({ inheritAttrs: false });

defineSlots<{ default?(props: ColorPickerSwatchItemState): unknown }>();

const props = withDefaults(
  defineProps<{
    readonly value: string;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    as: "div",
  },
);

const attrs = useAttrs();
const picker = useFamily(COLOR_PICKER, "JokiColorPickerSwatchItem", "JokiColorPicker");
const swatches = inject(COLOR_PICKER_SWATCHES, null);
const el = useTemplateRef<HTMLElement>("item");

const entry: RegisteredSwatchItem = {
  key: useId(),
  el,
  value: () => props.value,
};
swatches?.registerItem(entry);

const itemState = computed(() => picker.swatchItemState(props.value));

const bindings = computed(() => {
  const disabled = picker.state().disabled;
  const tabIndex = disabled ? -1 : swatches !== null ? (swatches.isTabStop(entry) ? 0 : -1) : 0;
  return mergeProps(
    picker.swatchItemAttrs(props.value, props.as, tabIndex),
    {
      onFocusin: () => swatches?.handleItemFocus(entry),
      onKeydown: (event: KeyboardEvent) => {
        if (swatches !== null) {
          swatches.handleItemKeydown(event, entry);
          return;
        }
        if (event.defaultPrevented || disabled) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          picker.chooseSwatch(props.value, event);
        }
      },
    },
    definedAttrs(attrs),
  );
});
</script>

<template>
  <component :is="props.as" ref="item" v-bind="bindings">
    <slot
      :selected="itemState.selected"
      :disabled="itemState.disabled"
      :readonly="itemState.readonly"
    />
  </component>
</template>
