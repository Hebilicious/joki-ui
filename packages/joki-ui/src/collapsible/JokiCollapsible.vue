<script setup lang="ts">
import { shallowRef, useTemplateRef } from "vue";
import { provideFamily } from "../shared/context.js";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import { COLLAPSIBLE } from "./collapsible-context.js";
import { useJokiCollapsible } from "./use-joki-collapsible.js";

defineSlots<{
  default?: (props: {
      open: boolean;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly open?: boolean | undefined;
    readonly defaultOpen?: boolean | undefined;
    readonly disabled?: boolean | undefined;
  }>(),
  { open: undefined, defaultOpen: false, disabled: false },
);
const emit = defineEmits<{
  "update:open": [open: boolean];
  openChange: [open: boolean, details: CancelableChangeDetails];
}>();

const open = useControllable<boolean>({
  value: () => props.open,
  defaultValue: () => props.defaultOpen,
  onBeforeChange: (next, details) => emit("openChange", next, details),
  onUpdate: (next) => emit("update:open", next),
});

const details = useTemplateRef<HTMLDetailsElement>("details");
const panelElement = shallowRef<HTMLElement | null>(null);
const collapsible = useJokiCollapsible({
  open: open.model,
  isControlled: open.isControlled,
  disabled: () => props.disabled,
  details,
  panel: panelElement,
});
provideFamily(COLLAPSIBLE, {
  open: open.model,
  panelElement,
  get trigger() {
    return collapsible.trigger;
  },
  get panel() {
    return collapsible.panel;
  },
});
</script>

<!--
  The page may open or close the <details> before hydration; `data-allow-mismatch` keeps Vue from reporting the `open`
  it finds as a mismatch, and on mount the element's state becomes `open`.
-->
<template>
  <details ref="details" data-allow-mismatch="attribute" v-bind="collapsible.root">
    <slot :open="open.value.value" />
  </details>
</template>
