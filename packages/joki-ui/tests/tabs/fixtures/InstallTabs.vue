<script setup lang="ts">
import { shallowRef } from "vue";
import type { CancelableChangeDetails } from "../../../src/shared/controllable.js";
import JokiTabs from "../../../src/tabs/JokiTabs.vue";
import JokiTabsList from "../../../src/tabs/JokiTabsList.vue";
import JokiTabsPanel from "../../../src/tabs/JokiTabsPanel.vue";
import JokiTabsTab from "../../../src/tabs/JokiTabsTab.vue";
import type { TabsActivation, TabsOrientation } from "../../../src/tabs/use-joki-tabs.js";

const props = withDefaults(
  defineProps<{
    readonly initial?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly orientation?: TabsOrientation;
    readonly activation?: TabsActivation;
    readonly loop?: boolean;
    readonly hiddenUntilFound?: boolean;
    readonly panelHiddenUntilFound?: Readonly<Record<string, boolean>> | undefined;
    readonly as?: string;
    readonly cancelValueChange?: boolean;
    readonly onBeforeChangeHook?: ((value: string) => void) | undefined;
    readonly onUpdateHook?: ((value: string) => void) | undefined;
  }>(),
  {
    initial: undefined,
    defaultValue: undefined,
    orientation: "horizontal",
    activation: "automatic",
    loop: true,
    hiddenUntilFound: false,
    panelHiddenUntilFound: undefined,
    as: "button",
    cancelValueChange: false,
    onBeforeChangeHook: undefined,
    onUpdateHook: undefined,
  },
);
const emit = defineEmits<{ change: [value: string] }>();

const managers = [
  { value: "npm", command: "npm install joki-ui", disabled: false },
  { value: "pnpm", command: "pnpm add joki-ui", disabled: true },
  { value: "yarn", command: "yarn add joki-ui", disabled: false },
  { value: "bun", command: "bun add joki-ui", disabled: false },
] as const;
const choice = shallowRef(props.initial);

function handleValueChange(value: string, details: CancelableChangeDetails): void {
  props.onBeforeChangeHook?.(value);
  if (props.cancelValueChange) details.cancel();
}

function choose(value: string): void {
  choice.value = value;
  props.onUpdateHook?.(value);
  emit("change", value);
}
</script>

<template>
  <JokiTabs
    :model-value="choice"
    :default-value="props.defaultValue"
    :orientation="props.orientation"
    :activation="props.activation"
    :loop="props.loop"
    :hidden-until-found="props.hiddenUntilFound"
    @value-change="handleValueChange"
    @update:model-value="choose"
  >
    <JokiTabsList aria-label="Package manager">
      <JokiTabsTab
        v-for="manager in managers"
        :key="manager.value"
        :value="manager.value"
        :disabled="manager.disabled"
        :as="props.as"
      >
        {{ manager.value }}
      </JokiTabsTab>
    </JokiTabsList>
    <JokiTabsPanel
      v-for="manager in managers"
      :key="manager.value"
      :value="manager.value"
      :hidden-until-found="props.panelHiddenUntilFound?.[manager.value]"
    >
      <code>{{ manager.command }}</code>
    </JokiTabsPanel>
  </JokiTabs>
  <output>{{ choice ?? "none" }}</output>
</template>
