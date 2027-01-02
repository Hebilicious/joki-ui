<script setup lang="ts">
import {
  JokiStepper,
  JokiStepperItem,
  JokiStepperList,
  JokiStepperPanel,
  JokiStepperTrigger,
  JokiTabs,
  JokiTabsList,
  JokiTabsPanel,
  JokiTabsTab,
} from "../../../src/index.ts";

const values = [":a", "Ϊ", "_3a_"] as const;
</script>

<template>
  <div>
    <JokiTabs model-value=":a">
      <JokiTabsList aria-label="Special tabs">
        <JokiTabsTab v-for="value in values" :key="value" :value="value">{{ value }}</JokiTabsTab>
      </JokiTabsList>
      <JokiTabsPanel v-for="value in values" :key="value" :value="value">Panel {{ value }}</JokiTabsPanel>
    </JokiTabs>

    <JokiStepper default-value=":a">
      <JokiStepperList aria-label="Special steps">
        <JokiStepperItem v-for="value in values" :key="value" :value="value">
          <JokiStepperTrigger>{{ value }}</JokiStepperTrigger>
        </JokiStepperItem>
      </JokiStepperList>
      <JokiStepperPanel v-for="value in values" :key="value" :value="value">Step {{ value }}</JokiStepperPanel>
    </JokiStepper>
  </div>
</template>
