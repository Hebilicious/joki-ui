<script setup lang="ts">
import { ref, watch } from "vue";
import JokiMeter from "../../../src/meter/JokiMeter.vue";
import JokiMeterIndicator from "../../../src/meter/JokiMeterIndicator.vue";
import JokiMeterLabel from "../../../src/meter/JokiMeterLabel.vue";
import JokiMeterTrack from "../../../src/meter/JokiMeterTrack.vue";
import JokiMeterValue from "../../../src/meter/JokiMeterValue.vue";
import type { MeterLabelDetails } from "../../../src/meter/use-joki-meter.js";
import type { GaugeFormat } from "../../../src/shared/gauge.js";

const props = withDefaults(
  defineProps<{
    readonly value?: number;
    readonly min?: number | undefined;
    readonly max?: number | undefined;
    readonly format?: GaugeFormat | undefined;
    readonly locale?: string | undefined;
    readonly getValueLabel?: ((value: number, details: MeterLabelDetails) => string) | undefined;
    readonly label?: string;
    readonly showLabel?: boolean;
    readonly ariaLabel?: string | undefined;
    readonly customValueSlot?: boolean;
    readonly showControls?: boolean;
    readonly lang?: string | undefined;
    readonly as?: string;
  }>(),
  {
    value: 60,
    min: 0,
    max: 100,
    format: undefined,
    locale: undefined,
    getValueLabel: undefined,
    label: "Storage",
    showLabel: true,
    ariaLabel: undefined,
    customValueSlot: false,
    showControls: false,
    lang: undefined,
    as: "div",
  },
);

const currentValue = ref<number>(props.value);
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
    <JokiMeter
      :as="props.as"
      :value="currentValue"
      :min="props.min"
      :max="props.max"
      :format="props.format"
      :locale="props.locale"
      :get-value-label="props.getValueLabel"
      :aria-label="props.ariaLabel"
      class="storage-meter"
    >
      <JokiMeterLabel v-if="labelVisible" class="storage-label">{{ props.label }}</JokiMeterLabel>
      <JokiMeterValue v-if="props.customValueSlot" v-slot="{ value, percent, text }" class="storage-value">
        Used: {{ text }} ({{ value }} / {{ percent }}%)
      </JokiMeterValue>
      <JokiMeterValue v-else class="storage-value" />
      <JokiMeterTrack class="storage-track" style="width: 200px; height: 8px; position: relative">
        <JokiMeterIndicator class="storage-indicator" style="height: 100%" />
      </JokiMeterTrack>
    </JokiMeter>
    <div v-if="props.showControls">
      <button type="button" @click="currentValue += 20">Fill</button>
      <button type="button" @click="currentValue = props.value">Reset</button>
      <button type="button" @click="labelVisible = !labelVisible">Toggle label</button>
    </div>
  </div>
</template>
