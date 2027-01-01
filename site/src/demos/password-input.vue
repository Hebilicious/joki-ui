<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiPasswordInput, JokiPasswordInputControl, JokiPasswordInputToggle } from "joki-ui";

const secret = ref("vapor-top-layer");
</script>

<template>
  <div class="jk-stack" style="max-width: 320px">
    <JokiPasswordInput v-slot="{ visible, capsLock }" v-model="secret" class="jk-row" style="gap: 6px; flex-wrap: nowrap">
      <JokiPasswordInputControl class="jk-input" aria-label="Password" />
      <JokiPasswordInputToggle class="jk-btn" aria-label="Toggle password visibility">
        {{ visible ? "Hide" : "Show" }}
      </JokiPasswordInputToggle>
      <span v-if="capsLock" class="jk-code-pill">CAPS</span>
    </JokiPasswordInput>
  </div>
</template>
