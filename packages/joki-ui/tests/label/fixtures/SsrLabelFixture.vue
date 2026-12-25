<script setup lang="ts">
import {
  JokiCheckbox,
  JokiLabel,
  JokiRadio,
  JokiRadioGroup,
  JokiSlider,
  JokiSliderControl,
  JokiSliderRange,
  JokiSliderThumb,
  JokiSliderTrack,
} from "../../../src/index.js";
</script>

<template>
  <div>
    <JokiLabel for="ssr-email">Email</JokiLabel>
    <input id="ssr-email" type="email" />

    <JokiLabel for="ssr-plan">Plan</JokiLabel>
    <JokiRadioGroup id="ssr-plan" default-value="pro">
      <JokiRadio value="free">Free</JokiRadio>
      <JokiRadio value="pro">Pro</JokiRadio>
    </JokiRadioGroup>

    <JokiLabel for="ssr-volume">Volume</JokiLabel>
    <JokiSlider id="ssr-volume" :default-value="40">
      <JokiSliderControl>
        <JokiSliderTrack>
          <JokiSliderRange />
          <JokiSliderThumb />
        </JokiSliderTrack>
      </JokiSliderControl>
    </JokiSlider>

    <JokiLabel>
      <JokiCheckbox />
      Accept terms
    </JokiLabel>
  </div>
</template>
