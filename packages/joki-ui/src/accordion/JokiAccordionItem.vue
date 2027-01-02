<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, useTemplateRef } from "vue";
import { useJokiCollapsible } from "../collapsible/use-joki-collapsible.js";
import { provideFamily, useFamily } from "../shared/context.js";
import { ACCORDION, ACCORDION_ITEM } from "./accordion-context.js";

const props = defineProps<{ readonly value: string; readonly disabled?: boolean | undefined }>();
const accordion = useFamily(ACCORDION, "JokiAccordionItem", "JokiAccordion");

const open = computed({
  get: () => accordion.isOpen(props.value),
  set: (next: boolean) => {
    accordion.setOpen(props.value, next);
  },
});

const details = useTemplateRef<HTMLDetailsElement>("details");
const unregisterItem = accordion.registerItem({
  trigger: () => details.value?.querySelector<HTMLElement>(":scope > summary") ?? null,
  disabled: () => Boolean(props.disabled),
});
onScopeDispose(unregisterItem);
const panelElement = shallowRef<HTMLElement | null>(null);
const collapsible = useJokiCollapsible({
  open,
  isControlled: () => true,
  disabled: () => props.disabled || accordion.disabled || (open.value && accordion.locked),
  details,
  panel: panelElement,
});

provideFamily(ACCORDION_ITEM, {
  open,
  panelElement,
  get trigger() {
    return collapsible.trigger;
  },
  get panel() {
    return collapsible.panel;
  },
});
</script>

<template>
  <details ref="details" :name="accordion.name" data-allow-mismatch="attribute" v-bind="collapsible.root">
    <slot :open="open" />
  </details>
</template>
