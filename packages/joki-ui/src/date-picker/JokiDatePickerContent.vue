<script setup lang="ts">
import { computed, mergeProps, onBeforeUnmount, useAttrs, useTemplateRef } from "vue";
import JokiCalendarGrid from "../calendar/JokiCalendarGrid.vue";
import JokiCalendarHeading from "../calendar/JokiCalendarHeading.vue";
import JokiCalendarNext from "../calendar/JokiCalendarNext.vue";
import JokiCalendarPrevious from "../calendar/JokiCalendarPrevious.vue";
import { bindPanel, bindPresence, useFamily } from "../shared/context.js";
import { useFloatingLayer } from "../shared/floating-layer.js";
import type { PlacementOptions } from "../shared/placement.js";
import { usePresence } from "../shared/presence.js";
import { leaveTopLayer } from "../shared/top-layer.js";
import { DATE_PICKER, type DatePickerContentState } from "./date-picker-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: DatePickerContentState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly placement?: PlacementOptions | undefined;
    readonly keepMounted?: boolean | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    placement: undefined,
    keepMounted: false,
    as: "div",
  },
);

const attrs = useAttrs();
const picker = useFamily(DATE_PICKER, "JokiDatePickerContent", "JokiDatePicker");
const panel = useTemplateRef<HTMLElement>("panel");
bindPanel(picker.elements, panel, attrs);

const stopPlacement = picker.setContentPlacement(() => props.placement);
onBeforeUnmount(stopPlacement);

const presence = usePresence({
  open: () => picker.open.value,
  element: picker.elements.panel,
  onExitComplete: () => {
    const panelEl = picker.elements.panel.value;
    if (props.keepMounted && panelEl !== null) {
      leaveTopLayer(panelEl);
    }
    picker.onExitComplete();
  },
});
bindPresence(picker.elements, presence.present);

const rendered = computed(() => presence.present.value || props.keepMounted);

const layer = useFloatingLayer({
  panel: picker.elements.panel,
  active: () => picker.open.value,
  dismiss: (event) => picker.onEscapeKey(event),
  bindings: () => ({
    id: picker.elements.panelId,
    role: "dialog",
    tabindex: -1,
    "aria-label": picker.dialogLabel.value,
    "data-state": presence.state.value,
    hidden: props.keepMounted && !presence.present.value ? "" : undefined,
  }),
});

const gridOffsets = computed(() =>
  Array.from({ length: picker.months.value }, (_, index) => index),
);
const bindings = computed(() => mergeProps(layer.bindings(), attrs));
</script>

<template>
  <component :is="props.as" v-if="rendered" ref="panel" v-bind="bindings">
    <slot :open="picker.open.value">
      <div>
        <JokiCalendarPrevious />
        <JokiCalendarHeading />
        <JokiCalendarNext />
      </div>
      <JokiCalendarGrid v-for="offset in gridOffsets" :key="offset" :offset="offset" />
    </slot>
  </component>
</template>
