<script setup lang="ts">
import { JokiRadio, JokiRadioGroup, JokiRadioIndicator } from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly readonly?: boolean;
  }>(),
  { readonly: false },
);

const model = defineModel<string | null>({ default: null });
</script>

<template>
  <div>
    <button type="button">Outside</button>
    <JokiRadioGroup v-model="model" :readonly="props.readonly" name="plan" aria-label="Plan">
      <label>
        <JokiRadio value="free"><JokiRadioIndicator /></JokiRadio>
        Free
      </label>
      <label>
        <JokiRadio value="pro"><JokiRadioIndicator /></JokiRadio>
        Pro
      </label>
      <label>
        <JokiRadio value="team" disabled><JokiRadioIndicator /></JokiRadio>
        Team
      </label>
      <label>
        <JokiRadio value="enterprise"><JokiRadioIndicator /></JokiRadio>
        Enterprise
      </label>
    </JokiRadioGroup>
  </div>
</template>
