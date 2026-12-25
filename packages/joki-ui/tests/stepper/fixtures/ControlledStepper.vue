<script setup lang="ts">
import { onMounted, useTemplateRef } from "vue";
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
  type StepperPublicApi,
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
  readonly onReady?: (api: StepperPublicApi) => void;
}>();

const stepperRef = useTemplateRef<StepperPublicApi>("stepper");

onMounted(() => {
  if (stepperRef.value !== null) props.onReady?.(stepperRef.value);
});
</script>

<template>
  <div>
    <button type="button">Outside</button>
    <JokiStepper ref="stepper" aria-label="Checkout" :linear="props.linear">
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
