<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiLabel, JokiRadio, JokiRadioGroup, JokiRadioIndicator } from "joki-ui";

const plan = ref<string | null>("pro");
</script>

<template>
  <div class="jk-stack" style="max-width: 300px">
    <JokiLabel for="demo-plan-group" style="font-weight: 600; cursor: pointer">
      Click this label to focus the RadioGroup
    </JokiLabel>
    <JokiRadioGroup id="demo-plan-group" v-model="plan" class="jk-row">
      <JokiRadio value="free" class="jk-radio"><JokiRadioIndicator class="jk-radio-dot" /> Free</JokiRadio>
      <JokiRadio value="pro" class="jk-radio"><JokiRadioIndicator class="jk-radio-dot" /> Pro</JokiRadio>
    </JokiRadioGroup>
  </div>
</template>
