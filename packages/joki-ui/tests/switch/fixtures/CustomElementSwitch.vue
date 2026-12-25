<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import JokiSwitch from "../../../src/switch/JokiSwitch.vue";
import JokiSwitchThumb from "../../../src/switch/JokiSwitchThumb.vue";

const emit = defineEmits<{ switchClick: [] }>();
const sw = useTemplateRef<InstanceType<typeof JokiSwitch>>("sw");
const enabled = ref(false);
</script>

<template>
  <label>
    <JokiSwitch
      ref="sw"
      v-model="enabled"
      as="span"
      class="custom-switch"
      style="display: inline-block; width: 24px; height: 14px"
      title="Custom switch"
      @click="emit('switchClick')"
    >
      <JokiSwitchThumb as="i" class="custom-thumb" />
    </JokiSwitch>
    <span>Dark mode</span>
  </label>
  <button type="button" @click="sw?.focus()">Focus switch</button>
  <output data-testid="enabled">{{ String(enabled) }}</output>
</template>
