<script setup lang="ts" vapor>
import { ref } from "vue";
import { JokiCalendar, type ISODate } from "joki-ui";

const selected = ref<ISODate | null>("2027-01-15");
</script>

<template>
  <div class="jk-stack" style="align-items: center">
    <JokiCalendar v-model="selected" default-month="2027-01" class="jk-card jk-cal" />
    <span class="jk-code-pill">ISO: {{ selected ?? "null" }}</span>
  </div>
</template>
