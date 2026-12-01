<script setup lang="ts">
import { shallowRef } from "vue";
import JokiTabs from "../../../src/tabs/JokiTabs.vue";
import JokiTabsList from "../../../src/tabs/JokiTabsList.vue";
import JokiTabsPanel from "../../../src/tabs/JokiTabsPanel.vue";
import JokiTabsTab from "../../../src/tabs/JokiTabsTab.vue";
import type { TabsActivation, TabsOrientation } from "../../../src/tabs/use-joki-tabs.js";

const props = withDefaults(
  defineProps<{
    readonly initial?: string | undefined;
    readonly orientation?: TabsOrientation;
    readonly activation?: TabsActivation;
    readonly loop?: boolean;
    readonly hiddenUntilFound?: boolean;
    readonly as?: string;
  }>(),
  {
    initial: undefined,
    orientation: "horizontal",
    activation: "automatic",
    loop: true,
    hiddenUntilFound: false,
    as: "button",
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

function choose(value: string): void {
  choice.value = value;
  emit("change", value);
}
</script>

<!--
  One root <div> because of a vize bug, not a joki-ui need: vize writes a multi-root Vapor component's server HTML
  wrapped in virtual-DOM fragment markers ("[" and "]" comments), but Vue 3.6.0-rc.15+ writes a Vapor range
  ("[$" and "]" in rc.17), and its Vapor runtime only hydrates that range, so a multi-root fixture fails with
  "Hydration node mismatch".
  Bug: https://github.com/Hebilicious/vize/issues/19 (fix: https://github.com/Hebilicious/vize/pull/20).
  Remove the wrapper once a vize release with the fix is in the catalog.
-->
<template>
  <div>
  <JokiTabs
    :model-value="choice"
    :orientation="props.orientation"
    :activation="props.activation"
    :loop="props.loop"
    :hidden-until-found="props.hiddenUntilFound"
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
    <JokiTabsPanel v-for="manager in managers" :key="manager.value" :value="manager.value">
      <code>{{ manager.command }}</code>
    </JokiTabsPanel>
  </JokiTabs>
  <output>{{ choice ?? "none" }}</output>
  </div>
</template>
