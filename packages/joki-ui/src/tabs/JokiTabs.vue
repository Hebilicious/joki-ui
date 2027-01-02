<script setup lang="ts">
import { useId } from "vue";
import { provideFamily } from "../shared/context.js";
import type { CancelableChangeDetails } from "../shared/controllable.js";
import { TABS } from "./tabs-context.js";
import { useJokiTabs, type TabsActivation, type TabsOrientation } from "./use-joki-tabs.js";

defineSlots<{
  default?: (props: {
      value: string | undefined;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    /** The selected tab's value. Without it, the first enabled tab is selected. */
    readonly modelValue?: string | undefined;
    /** Initial selected tab when uncontrolled. */
    readonly defaultValue?: string | undefined;
    readonly orientation?: TabsOrientation | undefined;
    readonly activation?: TabsActivation | undefined;
    /** Whether arrow keys wrap from the last tab to the first. */
    readonly loop?: boolean | undefined;
    /** Hides the other panels with `hidden="until-found"`, so find in page matches their text and selects their tab. */
    readonly hiddenUntilFound?: boolean | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    orientation: "horizontal",
    activation: "automatic",
    loop: true,
    hiddenUntilFound: false,
  },
);
const emit = defineEmits<{
  "update:modelValue": [value: string];
  valueChange: [value: string, details: CancelableChangeDetails];
}>();

const tabs = useJokiTabs({
  id: `joki-tabs-${useId()}`,
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  onBeforeChange: (value, details) => emit("valueChange", value, details),
  onChange: (value) => emit("update:modelValue", value),
  orientation: () => props.orientation,
  activation: () => props.activation,
  loop: () => props.loop,
  hiddenUntilFound: () => props.hiddenUntilFound,
});
provideFamily(TABS, tabs);

defineExpose({
  focus: tabs.focus,
});
</script>

<template>
  <slot :value="tabs.selected()" />
</template>
