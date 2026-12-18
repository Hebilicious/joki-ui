<script setup lang="ts">
import JokiTabs from "../../../src/tabs/JokiTabs.vue";
import JokiTabsList from "../../../src/tabs/JokiTabsList.vue";
import JokiTabsPanel from "../../../src/tabs/JokiTabsPanel.vue";
import JokiTabsTab from "../../../src/tabs/JokiTabsTab.vue";
import type { TabsActivation, TabsOrientation } from "../../../src/tabs/use-joki-tabs.js";

const props = withDefaults(
  defineProps<{
    readonly orientation?: TabsOrientation;
    readonly activation?: TabsActivation;
    readonly loop?: boolean;
  }>(),
  { orientation: "horizontal", activation: "manual", loop: true },
);
const model = defineModel<string | undefined>();

const managers = [
  { value: "npm", command: "npm install joki-ui", disabled: false },
  { value: "pnpm", command: "pnpm add joki-ui", disabled: true },
  { value: "yarn", command: "yarn add joki-ui", disabled: false },
  { value: "bun", command: "bun add joki-ui", disabled: false },
] as const;
</script>

<template>
  <button type="button">Outside</button>
  <JokiTabs
    v-model="model"
    :orientation="props.orientation"
    :activation="props.activation"
    :loop="props.loop"
  >
    <JokiTabsList aria-label="Package manager">
      <JokiTabsTab v-for="manager in managers" :key="manager.value" :value="manager.value" :disabled="manager.disabled">
        {{ manager.value }}
      </JokiTabsTab>
    </JokiTabsList>
    <JokiTabsPanel v-for="manager in managers" :key="manager.value" :value="manager.value">
      <code>{{ manager.command }}</code>
    </JokiTabsPanel>
  </JokiTabs>
</template>
