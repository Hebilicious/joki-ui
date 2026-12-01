<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef } from "vue";

/**
 * A horizontal listbox written by hand for the pattern checker's own tests: roving focus, arrows that follow the
 * reading direction, Home and End, Space to select and typeahead. Each fault breaks one rule on purpose.
 */
export type Fault = "unnamed" | "two-tab-stops" | "ignores-direction" | "drops-focus-on-end";

const props = withDefaults(defineProps<{ readonly faults?: readonly Fault[] }>(), { faults: () => [] });
const fruits = ["Apple", "Banana", "Cherry", "Date"] as const;
const active = shallowRef(0);
const selected = shallowRef(0);
const gone = shallowRef(-1);
const list = useTemplateRef<HTMLElement>("list");
const has = (fault: Fault) => props.faults.includes(fault);
const label = computed(() => (has("unnamed") ? undefined : "Fruit"));

function tabindexOf(index: number): number {
  return index === active.value || (has("two-tab-stops") && index === 1) ? 0 : -1;
}

async function focusAt(index: number): Promise<void> {
  active.value = (index + fruits.length) % fruits.length;
  await nextTick();
  list.value?.querySelectorAll<HTMLElement>('[role="option"]')[active.value]?.focus();
}

function onKeydown(event: KeyboardEvent): void {
  const rtl = !has("ignores-direction") && getComputedStyle(event.currentTarget as Element).direction === "rtl";
  const forward = rtl ? "ArrowLeft" : "ArrowRight";
  const back = rtl ? "ArrowRight" : "ArrowLeft";
  if (event.key === forward) void focusAt(active.value + 1);
  else if (event.key === back) void focusAt(active.value - 1);
  else if (event.key === "Home") void focusAt(0);
  else if (event.key === "End") {
    if (has("drops-focus-on-end")) gone.value = active.value;
    else void focusAt(fruits.length - 1);
  } else if (event.key === " ") selected.value = active.value;
  else {
    const match = fruits.findIndex((fruit) => fruit.toLowerCase().startsWith(event.key.toLowerCase()));
    if (event.key.length === 1 && match !== -1) void focusAt(match);
    else return;
  }
  event.preventDefault();
}
</script>

<template>
  <div ref="list" role="listbox" aria-orientation="horizontal" :aria-label="label" @keydown="onKeydown">
    <template v-for="(fruit, index) in fruits" :key="fruit">
      <span v-if="index !== gone" role="option" :aria-selected="index === selected" :tabindex="tabindexOf(index)">
        {{ fruit }}
      </span>
    </template>
  </div>
</template>
