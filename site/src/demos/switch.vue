<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiSwitch, JokiSwitchThumb } from "joki-ui";

const enabled = ref(true);
</script>

<template>
  <label class="jk-row" style="cursor: pointer">
    <JokiSwitch v-model="enabled" class="jk-switch" aria-label="Enable Vapor mode">
      <JokiSwitchThumb class="jk-switch-thumb" />
    </JokiSwitch>
    <span>Vapor mode: <strong>{{ enabled ? "ON" : "OFF" }}</strong></span>
  </label>
</template>
