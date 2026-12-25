<script setup lang="ts">
import { computed, ref, shallowRef } from "vue";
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
  JokiStepperSeparator,
  JokiStepperTitle,
  JokiStepperTrigger,
  type StepperChangeDetails,
  type StepperOrientation,
} from "../../../src/index.js";

export interface StepConfig {
  readonly value: string;
  readonly title: string;
  readonly description: string;
  readonly panel: string;
}

const DEFAULT_STEPS: readonly StepConfig[] = [
  { value: "address", title: "Address", description: "Where it ships", panel: "Address form" },
  { value: "shipping", title: "Shipping", description: "How fast it comes", panel: "Shipping form" },
  { value: "payment", title: "Payment", description: "How you pay", panel: "Payment form" },
  { value: "review", title: "Review", description: "Check and place it", panel: "Review form" },
];

const props = withDefaults(
  defineProps<{
    readonly value?: string | null | undefined;
    readonly defaultValue?: string | null;
    readonly controlled?: boolean;
    readonly freezeControlled?: boolean;
    readonly orientation?: StepperOrientation;
    readonly linear?: boolean;
    readonly loop?: boolean;
    readonly disabledSteps?: readonly string[];
    readonly completedSteps?: readonly string[];
    readonly keepMounted?: boolean;
    readonly omitTitles?: boolean;
    readonly omitDescriptions?: boolean;
    readonly cancelStep?: string | undefined;
    readonly cancelRemoved?: boolean;
    readonly triggerAs?: string;
    readonly controlAs?: string;
    readonly itemAs?: string;
    readonly listAs?: string;
  }>(),
  {
    value: undefined,
    defaultValue: null,
    controlled: false,
    freezeControlled: false,
    orientation: "horizontal",
    linear: true,
    loop: true,
    disabledSteps: () => [],
    completedSteps: () => [],
    keepMounted: false,
    omitTitles: false,
    omitDescriptions: false,
    cancelStep: undefined,
    cancelRemoved: false,
    triggerAs: "button",
    controlAs: "button",
    itemAs: "li",
    listAs: "ol",
  },
);

const steps = ref<StepConfig[]>([...DEFAULT_STEPS]);
const controlledValue = shallowRef<string | null>(props.value ?? props.defaultValue ?? null);
const changes = ref<string[]>([]);
const controller = createStepperController();

const boundModelValue = computed(() => {
  if (props.controlled) return controlledValue.value;
  return props.value;
});

function handleUpdateModelValue(next: string | null) {
  if (props.controlled && !props.freezeControlled) {
    controlledValue.value = next;
  }
}

function handleValueChange(next: string | null, details: StepperChangeDetails) {
  if (
    (props.cancelStep !== undefined && next === props.cancelStep) ||
    (props.cancelRemoved && details.reason === "item-removed")
  ) {
    details.cancel();
    return;
  }
  changes.value.push(`${next ?? "null"}:${details.reason}`);
}

function removeStep(target: string) {
  steps.value = steps.value.filter((step) => step.value !== target);
}

function prependIntro() {
  if (steps.value.some((step) => step.value === "intro")) return;
  steps.value = [
    { value: "intro", title: "Intro", description: "Start here", panel: "Intro form" },
    ...steps.value,
  ];
}
</script>

<template>
  <div>
    <button type="button">Before</button>
    <JokiStepper
      aria-label="Checkout"
      :model-value="boundModelValue"
      :default-value="props.defaultValue"
      :orientation="props.orientation"
      :linear="props.linear"
      :loop="props.loop"
      :controller="controller"
      @update:model-value="handleUpdateModelValue"
      @value-change="handleValueChange"
    >
      <template #default="{ value: active, hasNext, hasPrevious }">
        <JokiStepperList :as="props.listAs">
          <JokiStepperItem
            v-for="(step, index) in steps"
            :key="step.value"
            :as="props.itemAs"
            :value="step.value"
            :disabled="props.disabledSteps.includes(step.value)"
            :completed="props.completedSteps.includes(step.value)"
            :data-step="step.value"
          >
            <JokiStepperTrigger
              :as="props.triggerAs"
              :aria-label="props.omitTitles ? step.title : undefined"
              :data-trigger="step.value"
            >
              <JokiStepperIndicator :data-indicator="step.value">{{ index + 1 }}</JokiStepperIndicator>
            </JokiStepperTrigger>
            <JokiStepperTitle v-if="!props.omitTitles" :data-title="step.value">{{ step.title }}</JokiStepperTitle>
            <JokiStepperDescription v-if="!props.omitDescriptions" :data-description="step.value">
              {{ step.description }}
            </JokiStepperDescription>
            <JokiStepperSeparator v-if="index < steps.length - 1" :data-separator="step.value" />
          </JokiStepperItem>
        </JokiStepperList>

        <JokiStepperPanel
          v-for="step in steps"
          :key="step.value"
          :value="step.value"
          :keep-mounted="props.keepMounted"
          :aria-label="props.omitTitles ? step.title : undefined"
          :data-panel="step.value"
        >
          <span>{{ step.panel }}</span>
          <input v-if="props.keepMounted" :aria-label="`${step.title} note`" />
        </JokiStepperPanel>

        <JokiStepperPrevious :as="props.controlAs">Back</JokiStepperPrevious>
        <JokiStepperNext :as="props.controlAs">Next</JokiStepperNext>

        <output data-testid="meta">{{ active ?? "null" }}:{{ hasPrevious }}:{{ hasNext }}</output>
      </template>
    </JokiStepper>

    <button type="button" @click="controller.setValue('review')">Go to Review</button>
    <button type="button" @click="controller.next()">Controller Next</button>
    <button type="button" @click="controller.previous()">Controller Previous</button>
    <button type="button" @click="controller.focus()">Focus Stepper</button>
    <button type="button" @click="removeStep('payment')">Remove Payment</button>
    <button type="button" @click="removeStep('address')">Remove Address</button>
    <button type="button" @click="prependIntro">Prepend Intro</button>
    <button type="button">After</button>
    <output data-testid="changes">{{ changes.join(" ") }}</output>
  </div>
</template>
