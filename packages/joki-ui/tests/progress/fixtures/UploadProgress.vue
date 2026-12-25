<script setup lang="ts">
import { ref, watch } from "vue";
import JokiProgress from "../../../src/progress/JokiProgress.vue";
import JokiProgressIndicator from "../../../src/progress/JokiProgressIndicator.vue";
import JokiProgressLabel from "../../../src/progress/JokiProgressLabel.vue";
import JokiProgressTrack from "../../../src/progress/JokiProgressTrack.vue";
import JokiProgressValue from "../../../src/progress/JokiProgressValue.vue";
import type { GaugeFormat, GaugeLabelDetails } from "../../../src/shared/gauge.js";

const props = withDefaults(
  defineProps<{
    readonly value?: number | null | undefined;
    readonly min?: number | undefined;
    readonly max?: number | undefined;
    readonly format?: GaugeFormat | undefined;
    readonly locale?: string | undefined;
    readonly getValueLabel?: ((value: number | null, details: GaugeLabelDetails<number | null>) => string) | undefined;
    readonly showLabel?: boolean;
    readonly ariaLabel?: string | undefined;
    readonly customValueSlot?: boolean;
    readonly showControls?: boolean;
    readonly lang?: string | undefined;
    readonly as?: string;
  }>(),
  {
    value: 40,
    min: 0,
    max: 100,
    format: undefined,
    locale: undefined,
    getValueLabel: undefined,
    showLabel: true,
    ariaLabel: undefined,
    customValueSlot: false,
    showControls: false,
    lang: undefined,
    as: "div",
  },
);

const currentValue = ref<number | null | undefined>(props.value);
const labelVisible = ref(props.showLabel);

watch(
  () => props.value,
  (next) => {
    currentValue.value = next;
  },
);
watch(
  () => props.showLabel,
  (next) => {
    labelVisible.value = next;
  },
);
</script>

<template>
  <div :lang="props.lang">
    <JokiProgress
      :as="props.as"
      :value="currentValue"
      :min="props.min"
      :max="props.max"
      :format="props.format"
      :locale="props.locale"
      :get-value-label="props.getValueLabel"
      :aria-label="props.ariaLabel"
      class="upload-progress"
    >
      <JokiProgressLabel v-if="labelVisible" class="upload-label">Uploading</JokiProgressLabel>
      <JokiProgressValue v-if="props.customValueSlot" v-slot="{ text, state }" class="upload-value">
        Done: {{ text }} ({{ state }})
      </JokiProgressValue>
      <JokiProgressValue v-else class="upload-value" />
      <JokiProgressTrack class="upload-track" style="width: 200px; height: 8px; position: relative">
        <JokiProgressIndicator class="upload-indicator" style="height: 100%" />
      </JokiProgressTrack>
    </JokiProgress>
    <div v-if="props.showControls">
      <button type="button" @click="currentValue = 75">Set 75</button>
      <button type="button" @click="currentValue = 100">Set 100</button>
      <button type="button" @click="currentValue = null">Set indeterminate</button>
      <button type="button" @click="labelVisible = !labelVisible">Toggle label</button>
    </div>
  </div>
</template>
