<script setup lang="ts" vapor>
import { ref } from "vue";
import {
  JokiAccordion,
  JokiAccordionItem,
  JokiAccordionPanel,
  JokiAccordionTrigger,
} from "joki-ui";

const open = ref<string[]>(["vapor"]);
</script>

<template>
  <JokiAccordion v-model="open" class="jk-stack">
    <JokiAccordionItem value="vapor" class="jk-card" style="padding: 0; overflow: hidden">
      <JokiAccordionTrigger style="display: block; padding: 12px 14px; font-weight: 600; cursor: pointer">
        Why Vue Vapor?
      </JokiAccordionTrigger>
      <JokiAccordionPanel style="padding: 0 14px 12px" class="jk-muted">
        Compiles templates straight to direct DOM updates with zero virtual DOM overhead.
      </JokiAccordionPanel>
    </JokiAccordionItem>
    <JokiAccordionItem value="toplayer" class="jk-card" style="padding: 0; overflow: hidden">
      <JokiAccordionTrigger style="display: block; padding: 12px 14px; font-weight: 600; cursor: pointer">
        Why native Top Layer?
      </JokiAccordionTrigger>
      <JokiAccordionPanel style="padding: 0 14px 12px" class="jk-muted">
        Dialogs and popovers render above every stacking context without portal hacks.
      </JokiAccordionPanel>
    </JokiAccordionItem>
  </JokiAccordion>
</template>
