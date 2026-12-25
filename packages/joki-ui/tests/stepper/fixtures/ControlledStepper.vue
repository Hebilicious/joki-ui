<script setup lang="ts">
import { onMounted } from "vue";
import {
  createStepperController,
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
  type StepperController,
} from "../../../src/index.js";

export interface MbtStepConfig {
  readonly value: string;
  readonly label: string;
  readonly disabled: boolean;
  readonly completed: boolean;
}

const props = defineProps<{
  readonly steps: readonly MbtStepConfig[];
  readonly linear: boolean;
  readonly loop: boolean;
  readonly onReady?: (controller: StepperController) => void;
}>();

const controller = createStepperController();

onMounted(() => {
  props.onReady?.(controller);
});
</script>

<template>
  <div>
    <button type="button">Outside</button>
    <JokiStepper aria-label="Checkout" :linear="props.linear" :loop="props.loop" :controller="controller">
      <JokiStepperList>
        <JokiStepperItem
          v-for="(step, index) in props.steps"
          :key="step.value"
          :value="step.value"
          :disabled="step.disabled"
          :completed="step.completed"
          :data-step="step.value"
        >
          <JokiStepperTrigger :data-trigger="step.value">
            <JokiStepperIndicator>{{ index + 1 }}</JokiStepperIndicator>
          </JokiStepperTrigger>
          <JokiStepperTitle>{{ step.label }}</JokiStepperTitle>
          <JokiStepperDescription>{{ step.label }} details</JokiStepperDescription>
        </JokiStepperItem>
      </JokiStepperList>
      <JokiStepperPanel
        v-for="step in props.steps"
        :key="step.value"
        :value="step.value"
        :data-panel="step.value"
      >
        {{ step.label }} panel
      </JokiStepperPanel>
      <JokiStepperPrevious>Back</JokiStepperPrevious>
      <JokiStepperNext>Next</JokiStepperNext>
    </JokiStepper>
  </div>
</template>
