<script setup lang="ts">
import { ref } from "vue";
import JokiSlider from "../../../src/slider/JokiSlider.vue";
import JokiSliderControl from "../../../src/slider/JokiSliderControl.vue";
import JokiSliderRange from "../../../src/slider/JokiSliderRange.vue";
import JokiSliderThumb from "../../../src/slider/JokiSliderThumb.vue";
import JokiSliderTrack from "../../../src/slider/JokiSliderTrack.vue";
import JokiSliderValue from "../../../src/slider/JokiSliderValue.vue";
import type {
  SliderOrientation,
  SliderValue,
  SliderValueChangeDetails,
  SliderValueCommitDetails,
  SliderValueLabelDetails,
} from "../../../src/slider/slider-context.js";
import type { GaugeFormat } from "../../../src/shared/gauge.js";

const props = withDefaults(
  defineProps<{
    readonly mode?: "single" | "range";
    readonly controlled?: boolean;
    readonly defaultValue?: SliderValue | undefined;
    readonly min?: number;
    readonly max?: number;
    readonly step?: number;
    readonly largeStep?: number | undefined;
    readonly minStepsBetweenThumbs?: number;
    readonly orientation?: SliderOrientation;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly required?: boolean;
    readonly name?: string | undefined;
    readonly cancelChanges?: boolean;
    readonly useControl?: boolean;
    readonly format?: GaugeFormat | undefined;
    readonly locale?: string | undefined;
    readonly getValueLabel?: ((value: number, details: SliderValueLabelDetails) => string) | undefined;
    readonly dir?: "ltr" | "rtl";
    readonly customValueSlot?: boolean;
    readonly outsideForm?: boolean;
  }>(),
  {
    mode: "single",
    controlled: false,
    defaultValue: undefined,
    min: 0,
    max: 100,
    step: 1,
    largeStep: undefined,
    minStepsBetweenThumbs: 0,
    orientation: "horizontal",
    disabled: false,
    readonly: false,
    required: false,
    name: "volume",
    cancelChanges: false,
    useControl: false,
    format: undefined,
    locale: undefined,
    getValueLabel: undefined,
    dir: "ltr",
    customValueSlot: false,
    outsideForm: false,
  },
);

const initialModel = (): SliderValue =>
  props.defaultValue ?? (props.mode === "range" ? [20, 80] : 50);

const model = ref<SliderValue>(initialModel());
const dynamicDisabled = ref(props.disabled);
const fieldsetDisabled = ref(false);
const changes = ref<string[]>([]);
const commits = ref<string[]>([]);
const inputEvents = ref(0);
const changeEvents = ref(0);
const submitted = ref("");

function onValueChange(value: SliderValue, details: SliderValueChangeDetails) {
  if (props.cancelChanges) {
    details.cancel();
    return;
  }
  changes.value = [...changes.value, `${JSON.stringify(value)}:${details.reason}:${details.thumb}`];
}

function onValueCommit(value: SliderValue, details: SliderValueCommitDetails) {
  commits.value = [...commits.value, `${JSON.stringify(value)}:${details.reason}:${details.thumb}`];
}

function onSubmit(event: Event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!(form instanceof HTMLFormElement)) return;
  submitted.value = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
}

function trackStyle() {
  return props.orientation === "vertical"
    ? "width: 20px; height: 200px; background: #eee;"
    : "width: 200px; height: 20px; background: #eee;";
}

const thumbBoxStyle = "width: 16px; height: 16px; background: #333;";
</script>

<template>
  <div :dir="props.dir" style="padding: 40px;">
    <form
      id="slider-form"
      @submit="onSubmit"
      @input="inputEvents += 1"
      @change="changeEvents += 1"
    >
      <fieldset :disabled="fieldsetDisabled">
        <JokiSlider
          v-if="!props.outsideForm"
          class="slider-root"
          :model-value="props.controlled ? model : undefined"
          :default-value="props.controlled ? undefined : initialModel()"
          :min="props.min"
          :max="props.max"
          :step="props.step"
          :large-step="props.largeStep"
          :min-steps-between-thumbs="props.minStepsBetweenThumbs"
          :orientation="props.orientation"
          :disabled="dynamicDisabled"
          :readonly="props.readonly"
          :required="props.required"
          :name="props.name"
          :format="props.format"
          :locale="props.locale"
          :get-value-label="props.getValueLabel"
          @update:model-value="(next) => (model = next)"
          @value-change="onValueChange"
          @value-commit="onValueCommit"
        >
          <JokiSliderControl v-if="props.useControl" class="slider-control" style="padding: 8px;">
            <JokiSliderTrack class="slider-track" :style="trackStyle()">
              <JokiSliderRange class="slider-range" style="background: #00f;" />
              <JokiSliderThumb
                v-if="props.mode === 'single'"
                class="slider-thumb"
                :style="thumbBoxStyle"
                aria-label="Volume"
              />
              <template v-else>
                <JokiSliderThumb
                  :index="0"
                  class="slider-thumb slider-thumb-min"
                  :style="thumbBoxStyle"
                  aria-label="Minimum"
                />
                <JokiSliderThumb
                  :index="1"
                  class="slider-thumb slider-thumb-max"
                  :style="thumbBoxStyle"
                  aria-label="Maximum"
                />
              </template>
            </JokiSliderTrack>
          </JokiSliderControl>
          <JokiSliderTrack v-else class="slider-track" :style="trackStyle()">
            <JokiSliderRange class="slider-range" style="background: #00f;" />
            <JokiSliderThumb
              v-if="props.mode === 'single'"
              class="slider-thumb"
              :style="thumbBoxStyle"
              aria-label="Volume"
            />
            <template v-else>
              <JokiSliderThumb
                :index="0"
                class="slider-thumb slider-thumb-min"
                :style="thumbBoxStyle"
                aria-label="Minimum"
              />
              <JokiSliderThumb
                :index="1"
                class="slider-thumb slider-thumb-max"
                :style="thumbBoxStyle"
                aria-label="Maximum"
              />
            </template>
          </JokiSliderTrack>
          <JokiSliderValue v-if="!props.customValueSlot" class="slider-value" />
          <JokiSliderValue v-else v-slot="{ text, dragging }" class="slider-value">
            {{ dragging ? `Dragging: ${text}` : `Value: ${text}` }}
          </JokiSliderValue>
        </JokiSlider>
      </fieldset>
      <button type="submit">Save</button>
      <button type="reset">Reset</button>
    </form>

    <JokiSlider
      v-if="props.outsideForm"
      class="slider-root"
      form="slider-form"
      :default-value="initialModel()"
      :name="props.name"
    >
      <JokiSliderTrack class="slider-track" :style="trackStyle()">
        <JokiSliderRange class="slider-range" />
        <JokiSliderThumb class="slider-thumb" :style="thumbBoxStyle" aria-label="Volume" />
      </JokiSliderTrack>
    </JokiSlider>

    <button type="button" @click="dynamicDisabled = !dynamicDisabled">Toggle disabled</button>
    <button type="button" @click="fieldsetDisabled = !fieldsetDisabled">Toggle fieldset</button>
    <button type="button" @click="model = props.mode === 'range' ? [30, 70] : 75">Set external</button>

    <output data-testid="model">{{ JSON.stringify(model) }}</output>
    <output data-testid="changes">{{ changes.join("|") }}</output>
    <output data-testid="commits">{{ commits.join("|") }}</output>
    <output data-testid="input-events">{{ inputEvents }}</output>
    <output data-testid="change-events">{{ changeEvents }}</output>
    <output data-testid="submitted">{{ submitted }}</output>
  </div>
</template>
