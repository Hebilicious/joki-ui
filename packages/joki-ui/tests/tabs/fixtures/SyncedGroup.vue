<script setup lang="ts">
import JokiTabs from "../../../src/tabs/JokiTabs.vue";
import JokiTabsList from "../../../src/tabs/JokiTabsList.vue";
import JokiTabsPanel from "../../../src/tabs/JokiTabsPanel.vue";
import JokiTabsTab from "../../../src/tabs/JokiTabsTab.vue";
import { useSyncedChoice } from "../../../src/shared/use-synced-choice.js";

const props = defineProps<{
  readonly syncKey: string;
  readonly label: string;
  readonly values: readonly string[];
  /** Whether the choice is remembered in localStorage, or shared on the page only. */
  readonly remember: boolean;
}>();

const manager = useSyncedChoice(props.syncKey, props.remember ? {} : { storage: null });
</script>

<template>
  <JokiTabs v-model="manager">
    <JokiTabsList :aria-label="props.label">
      <JokiTabsTab v-for="value in props.values" :key="value" :value="value">{{ value }}</JokiTabsTab>
    </JokiTabsList>
    <JokiTabsPanel v-for="value in props.values" :key="value" :value="value">
      <code>{{ value }} install</code>
    </JokiTabsPanel>
  </JokiTabs>
</template>
