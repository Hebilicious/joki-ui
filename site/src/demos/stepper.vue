<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiStepper,
  JokiStepperDescription,
  JokiStepperIndicator,
  JokiStepperItem,
  JokiStepperList,
  JokiStepperNext,
  JokiStepperPanel,
  JokiStepperPrevious,
  JokiStepperTitle,
  JokiStepperTrigger,
} from "joki-ui";

const step = ref<string | null>("install");
</script>

<template>
  <JokiStepper v-model="step" class="jk-card jk-stack" aria-label="Setup flow">
    <JokiStepperList class="jk-row" style="list-style: none; margin: 0; padding: 0; justify-content: space-between">
      <JokiStepperItem value="install" class="jk-row" style="gap: 8px">
        <JokiStepperTrigger class="jk-btn" style="padding: 0 10px">
          <JokiStepperIndicator>1</JokiStepperIndicator>
          <JokiStepperTitle>Install</JokiStepperTitle>
        </JokiStepperTrigger>
      </JokiStepperItem>
      <JokiStepperItem value="style" class="jk-row" style="gap: 8px">
        <JokiStepperTrigger class="jk-btn" style="padding: 0 10px">
          <JokiStepperIndicator>2</JokiStepperIndicator>
          <JokiStepperTitle>Style</JokiStepperTitle>
        </JokiStepperTrigger>
      </JokiStepperItem>
      <JokiStepperItem value="ship" class="jk-row" style="gap: 8px">
        <JokiStepperTrigger class="jk-btn" style="padding: 0 10px">
          <JokiStepperIndicator>3</JokiStepperIndicator>
          <JokiStepperTitle>Ship</JokiStepperTitle>
        </JokiStepperTrigger>
      </JokiStepperItem>
    </JokiStepperList>
    <JokiStepperPanel value="install" class="jk-muted">Run <code>pnpm add joki-ui vue xstate @xstate/vue</code>.</JokiStepperPanel>
    <JokiStepperPanel value="style" class="jk-muted">Target <code>[data-state]</code> and <code>--joki-*</code> tokens in CSS.</JokiStepperPanel>
    <JokiStepperPanel value="ship" class="jk-muted">SSR + hydrate in Vue Vapor with zero virtual DOM.</JokiStepperPanel>
    <div class="jk-row" style="justify-content: space-between">
      <JokiStepperPrevious class="jk-btn">Back</JokiStepperPrevious>
      <JokiStepperNext class="jk-btn jk-btn-primary">Next</JokiStepperNext>
    </div>
  </JokiStepper>
</template>
