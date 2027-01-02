<script setup lang="ts">
import { computed, mergeProps, onMounted, onScopeDispose, shallowRef, useAttrs, useTemplateRef } from "vue";
import { provideFamily, useFamily } from "../shared/context.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { isRightToLeft, rovingStep, rovingTarget, tabStopIndex } from "../shared/roving-focus.js";
import { createTypeahead, isTypeaheadKey } from "../shared/typeahead.js";
import {
  COLOR_PICKER,
  COLOR_PICKER_SWATCHES,
  definedAttrs,
  type ColorPickerState,
  type RegisteredSwatchItem,
} from "./color-picker-context.js";
import type { PolymorphicAs } from "../shared/polymorphic.js";

defineOptions({ inheritAttrs: false });

defineSlots<{ default?(props: ColorPickerState): unknown }>();

const props = withDefaults(
  defineProps<{
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    as: "div",
  },
);

const attrs = useAttrs();
const picker = useFamily(COLOR_PICKER, "JokiColorPickerSwatches", "JokiColorPicker");
const root = useTemplateRef<HTMLElement>("root");

const entries = shallowRef<readonly RegisteredSwatchItem[]>([]);
const mounted = shallowRef(false);
const focusedKey = shallowRef<string | null>(null);
const typeahead = createTypeahead();
let ssrClaimed: string | null = null;

function orderedEntries(): RegisteredSwatchItem[] {
  const container = root.value;
  const all = entries.value;
  if (container === null || !mounted.value) return [...all];
  const byEl = new Map<HTMLElement, RegisteredSwatchItem>();
  for (const entry of all) {
    const el = entry.el.value;
    if (el !== null) byEl.set(el, entry);
  }
  const ordered: RegisteredSwatchItem[] = [];
  for (const el of container.querySelectorAll<HTMLElement>('[role="option"]')) {
    if (el.closest('[role="listbox"]') !== container) continue;
    const found = byEl.get(el);
    if (found !== undefined) ordered.push(found);
  }
  return ordered.length > 0 ? ordered : [...all];
}

function itemLabel(entry: RegisteredSwatchItem): string {
  const el = entry.el.value;
  if (el === null) return "";
  const ariaLabel = el.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  const labelledBy = el.getAttribute("aria-labelledby")?.trim();
  if (labelledBy) {
    const doc = el.ownerDocument;
    const parts = labelledBy
      .split(/\s+/)
      .map((id) => doc.getElementById(id)?.textContent?.trim() ?? "")
      .filter(Boolean);
    if (parts.length > 0) return parts.join(" ");
  }
  return (el.textContent ?? "").trim();
}

const tabStopKey = computed<string | null>(() => {
  if (picker.state().disabled) return null;
  const ordered = orderedEntries();
  const candidates = ordered.map((entry) => ({
    disabled: false,
    preferred: picker.isSwatchSelected(entry.value()),
  }));
  const rememberedIndex =
    focusedKey.value === null ? -1 : ordered.findIndex((entry) => entry.key === focusedKey.value);
  return ordered[tabStopIndex(candidates, rememberedIndex)]?.key ?? null;
});

function isTabStop(entry: RegisteredSwatchItem): boolean {
  if (picker.state().disabled) return false;
  if (!mounted.value) {
    if (ssrClaimed === null) ssrClaimed = entry.key;
    return ssrClaimed === entry.key;
  }
  return tabStopKey.value === entry.key;
}

function focusItem(entry: RegisteredSwatchItem | undefined): void {
  if (entry === undefined) return;
  const el = entry.el.value;
  if (el === null || !el.isConnected) return;
  focusedKey.value = entry.key;
  el.focus({ preventScroll: true });
}

function searchTyped(event: KeyboardEvent, entry: RegisteredSwatchItem): boolean {
  const ordered = orderedEntries();
  if (ordered.length === 0) return false;
  const start = ordered.indexOf(entry);
  const labels = ordered.map(itemLabel);
  const match = typeahead.find(event.key, labels, start);
  if (match === undefined) return false;
  const target = ordered[match];
  if (target === undefined) return false;
  event.preventDefault();
  focusItem(target);
  return true;
}

provideFamily(COLOR_PICKER_SWATCHES, {
  registerItem(entry) {
    entries.value = [...entries.value, entry];
    onScopeDispose(() => {
      entries.value = entries.value.filter((other) => other !== entry);
      if (focusedKey.value === entry.key) focusedKey.value = null;
    });
  },
  isTabStop,
  handleItemFocus(entry) {
    if (!picker.state().disabled) focusedKey.value = entry.key;
  },
  handleItemKeydown(event, entry) {
    if (event.defaultPrevented || picker.state().disabled || isInputMethodKeydown(event)) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    if (!event.shiftKey) {
      const step = rovingStep(event.key, "both", isRightToLeft(root.value));
      if (step !== undefined) {
        event.preventDefault();
        focusItem(rovingTarget(orderedEntries(), entry, step, false));
        return;
      }
    }

    if (event.key === " " && typeahead.isTyping()) {
      if (searchTyped(event, entry)) return;
      typeahead.reset();
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      picker.chooseSwatch(entry.value(), event);
      return;
    }

    if (isTypeaheadKey(event)) {
      searchTyped(event, entry);
    }
  },
});

onMounted(() => {
  mounted.value = true;
});

function handleFocusout(event: FocusEvent): void {
  const container = root.value;
  const related = event.relatedTarget;
  if (container !== null && related instanceof Node && container.contains(related)) return;
  focusedKey.value = null;
  typeahead.reset();
}

const bindings = computed(() =>
  mergeProps(picker.swatchesAttrs(), { onFocusout: handleFocusout }, definedAttrs(attrs)),
);
</script>

<template>
  <component :is="props.as" ref="root" v-bind="bindings">
    <slot
      :value="picker.state().value"
      :color="picker.state().color"
      :space="picker.state().space"
      :disabled="picker.state().disabled"
      :readonly="picker.state().readonly"
      :required="picker.state().required"
      :out-of-gamut="picker.state().outOfGamut"
    />
  </component>
</template>
