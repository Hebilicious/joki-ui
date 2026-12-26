<script setup lang="ts">
import { computed, mergeProps, useAttrs, useTemplateRef, watch } from "vue";
import { useFamily } from "../shared/context.js";
import { callEventHandler, omitAttrs } from "../shared/event-attrs.js";
import { CALENDAR } from "./calendar-context.js";
import type { CalendarSelectState } from "./calendar-model.js";

defineOptions({ inheritAttrs: false });

defineSlots<{
  default?(props: CalendarSelectState): unknown;
}>();

const props = withDefaults(
  defineProps<{
    readonly as?: string;
  }>(),
  { as: "select" },
);

const attrs = useAttrs();
const calendar = useFamily(CALENDAR, "JokiCalendarMonthSelect", "JokiCalendar");
const selectEl = useTemplateRef<HTMLElement>("selectEl");

const state = computed(() => calendar.selectState("month"));

watch(
  [selectEl, () => state.value.value, () => state.value.options],
  ([el, value]) => {
    if (el instanceof HTMLSelectElement) {
      const next = String(value);
      if (el.value !== next) el.value = next;
    }
  },
  { flush: "post" },
);

const bindings = computed(() => {
  const current = state.value;
  const base: Record<string, unknown> = {
    "aria-label": "Month",
    disabled: current.disabled ? "" : undefined,
    "data-disabled": current.disabled ? "" : undefined,
    onChange: (event: Event) => {
      callEventHandler(attrs.onChange, event);
      if (event.defaultPrevented) return;
      const target = event.currentTarget;
      if (target instanceof HTMLSelectElement) {
        calendar.selectChange("month", Number(target.value), event);
        const expected = String(state.value.value);
        if (target.value !== expected) target.value = expected;
      }
    },
  };
  return mergeProps(base, omitAttrs(attrs, ["onChange"]));
});
</script>

<template>
  <component :is="props.as" ref="selectEl" v-bind="bindings">
    <slot :value="state.value" :options="state.options" :disabled="state.disabled">
      <option
        v-for="option in state.options"
        :key="option.value"
        :value="String(option.value)"
        :disabled="option.disabled ? true : undefined"
        :selected="option.value === state.value ? true : undefined"
      >
        {{ option.label }}
      </option>
    </slot>
  </component>
</template>
