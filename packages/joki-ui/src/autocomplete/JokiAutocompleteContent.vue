<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from "vue";
import { bindPanel, bindPresence, useFamily } from "../shared/context.js";
import { useFloatingLayer } from "../shared/floating-layer.js";
import { usePresence } from "../shared/presence.js";
import { leaveTopLayer } from "../shared/top-layer.js";
import { AUTOCOMPLETE } from "./autocomplete-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";
import type { AutocompleteItemData, AutocompleteStatus } from "./autocomplete-context.js";

defineSlots<{
  default?: (props: {
      items: readonly AutocompleteItemData[];
      status: AutocompleteStatus;
      count: number;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
    readonly keepMounted?: boolean | undefined;
  }>(),
  { as: "div", keepMounted: false },
);
const autocomplete = useFamily(AUTOCOMPLETE, "JokiAutocompleteContent", "JokiAutocomplete");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(autocomplete.elements, panel, useAttrs());

const presence = usePresence({
  open: autocomplete.isOpen,
  element: autocomplete.elements.panel,
  onExitComplete: () => {
    const el = autocomplete.elements.panel.value;
    if (props.keepMounted && el !== null) leaveTopLayer(el);
  },
});
bindPresence(autocomplete.elements, presence.present);

const rendered = computed(() => presence.present.value || props.keepMounted);

const layer = useFloatingLayer({
  panel: autocomplete.elements.panel,
  active: autocomplete.isOpen,
  dismiss: autocomplete.dismiss,
  bindings: () => ({
    ...autocomplete.panelBindings(),
    "data-state": presence.state.value,
    hidden: props.keepMounted && !presence.present.value ? "" : undefined,
  }),
});
</script>

<template>
  <component :is="props.as" v-if="rendered" ref="panel" v-bind="layer.bindings()">
    <slot :items="autocomplete.visibleItems()" :status="autocomplete.status()" :count="autocomplete.count()" />
  </component>
</template>
