<script setup lang="ts">
import { inject, mergeProps, useAttrs, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import type { CancelableChangeDetails } from "../shared/controllable.js";
import { ROVING_SCOPE } from "../shared/roving-scope.js";
import { TOGGLE_GROUP, type ToggleGroupOrientation } from "./toggle-context.js";
import { useJokiToggleGroup } from "./use-joki-toggle-group.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{
  default?: (props: {
      value: readonly string[];
      disabled: boolean;
      orientation: ToggleGroupOrientation;
  }) => any;
}>();

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Controlled set of pressed toggle values bound through `v-model` (`string[]` in both single and multiple modes). */
    readonly modelValue?: readonly string[] | undefined;
    /** Initial set of pressed toggle values when uncontrolled. */
    readonly defaultValue?: readonly string[] | undefined;
    /** Whether several toggles can be pressed at once. */
    readonly multiple?: boolean | undefined;
    /** Whether the pressed toggle can be unpressed in single mode. Ignored when `multiple` is true. */
    readonly deselectable?: boolean | undefined;
    /** Disables every toggle in the group while keeping them focusable with `aria-disabled`. */
    readonly disabled?: boolean | undefined;
    readonly orientation?: ToggleGroupOrientation | undefined;
    /** Whether arrow keys wrap from the last toggle to the first. */
    readonly loop?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    multiple: false,
    deselectable: true,
    disabled: false,
    orientation: "horizontal",
    loop: true,
    as: "div",
  },
);
const emit = defineEmits<{
  "update:modelValue": [value: string[]];
  valueChange: [value: string[], details: CancelableChangeDetails];
}>();
const attrs = useAttrs();

const root = useTemplateRef<HTMLElement>("root");
const rovingScope = inject(ROVING_SCOPE, null);
const group = useJokiToggleGroup({
  root,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  onBeforeChange: (next, details) => emit("valueChange", next, details),
  onChange: (next) => emit("update:modelValue", next),
  multiple: () => props.multiple,
  deselectable: () => props.deselectable,
  disabled: () => props.disabled,
  orientation: () => props.orientation,
  loop: () => props.loop,
  rovingScope,
});
provideFamily(TOGGLE_GROUP, group);
defineExpose({ focus: (key?: string) => group.focus(key) });
</script>

<template>
  <component :is="props.as" ref="root" v-bind="mergeProps(group.root, attrs)">
    <slot :value="group.value()" :disabled="group.disabled()" :orientation="group.orientation()" />
  </component>
</template>
