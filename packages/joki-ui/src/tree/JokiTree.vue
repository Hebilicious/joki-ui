<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue";
import { provideFamily } from "../shared/context.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { moveIndex, rovingStep, isRightToLeft } from "../shared/roving-focus.js";
import { createTypeahead, isTypeaheadKey } from "../shared/typeahead.js";
import { TREE, type JokiTreeItemData } from "./tree-context.js";
import TreeItems from "./TreeItems.vue";

defineSlots<{ default?(props: { item: JokiTreeItemData; level: number }): unknown }>();
const props = defineProps<{
  readonly items: readonly JokiTreeItemData[];
  readonly multiple?: boolean;
  readonly current?: string | null;
}>();
const selection = defineModel<string | string[] | null>({ default: null });
const expanded = defineModel<string[]>("expanded", { default: () => [] });
const root = useTemplateRef<HTMLElement>("root");
const active = ref<string>();
const search = createTypeahead();
const selected = (value: string) =>
  Array.isArray(selection.value) ? selection.value.includes(value) : selection.value === value;
const isOpen = (value: string) => expanded.value.includes(value);

interface Row {
  item: JokiTreeItemData;
  parent: Row | undefined;
}
const rows = computed(() => {
  const result: Row[] = [];
  function visit(items: readonly JokiTreeItemData[], parent?: Row) {
    for (const item of items) {
      const row = { item, parent };
      result.push(row);
      if (item.children && isOpen(item.value)) visit(item.children, row);
    }
  }
  visit(props.items);
  return result;
});
const stop = computed(
  () =>
    rows.value.find((row) => row.item.value === active.value)?.item.value ??
    rows.value.find((row) => selected(row.item.value))?.item.value ??
    rows.value[0]?.item.value,
);

function focus(index: number) {
  root.value?.querySelectorAll<HTMLElement>('[role="treeitem"]')[index]?.focus();
}

// When an external expansion change hides the focused row, keep focus on its closest visible ancestor.
watch(rows, (next, previous) => {
  let row = previous.find((entry) => entry.item.value === active.value);
  if (!row || next.some((entry) => entry.item.value === active.value)) return;
  const held = root.value?.contains(document.activeElement);
  while (row && !next.some((entry) => entry.item.value === row?.item.value)) row = row.parent;
  active.value = row?.item.value ?? next[0]?.item.value;
  if (held) focus(previous.findIndex((entry) => entry.item.value === active.value));
});

function toggle(item: JokiTreeItemData) {
  if (item.disabled || !item.children?.length) return;
  expanded.value = isOpen(item.value)
    ? expanded.value.filter((value) => value !== item.value)
    : [...expanded.value, item.value];
}
function select(item: JokiTreeItemData) {
  if (item.disabled) return;
  const values = Array.isArray(selection.value) ? selection.value : [];
  selection.value = !props.multiple
    ? item.value
    : values.includes(item.value)
      ? values.filter((value) => value !== item.value)
      : [...values, item.value];
}
function press(item: JokiTreeItemData) {
  focus(rows.value.findIndex((row) => row.item.value === item.value));
  select(item);
  toggle(item);
}

provideFamily(TREE, {
  get current() {
    return props.current;
  },
  get stop() {
    return stop.value;
  },
  expanded: isOpen,
  selected,
  press,
  focus(value) {
    active.value = value;
  },
});

function keydown(event: KeyboardEvent) {
  if (event.defaultPrevented || isInputMethodKeydown(event)) return;
  const list = rows.value;
  const index = list.findIndex((row) => row.item.value === active.value);
  const row = list[index];
  if (!row) return;
  const { item, parent } = row;
  const key = event.key;
  const step = rovingStep(key, "vertical", false);
  if ((event.ctrlKey || event.metaKey) && props.multiple && key.toLowerCase() === "a") {
    const values = list.filter((entry) => !entry.item.disabled).map((entry) => entry.item.value);
    selection.value = values.every(selected) ? [] : values;
  } else if (event.ctrlKey || event.metaKey || event.altKey) return;
  else if (step !== undefined) {
    const target = moveIndex(index, step, list.length, false);
    focus(target);
  } else if (key === "ArrowLeft" || key === "ArrowRight") {
    const forward = key === (isRightToLeft(root.value) ? "ArrowLeft" : "ArrowRight");
    if (forward) {
      if (!item.children?.length) return;
      if (isOpen(item.value)) focus(index + 1);
      else toggle(item);
    } else if (item.children?.length && isOpen(item.value) && !item.disabled) toggle(item);
    else if (parent) focus(list.indexOf(parent));
  } else if (key === "*") {
    const siblings = list.filter(
      (entry) => entry.parent === parent && entry.item.children?.length && !entry.item.disabled,
    );
    expanded.value = [
      ...new Set([...expanded.value, ...siblings.map((entry) => entry.item.value)]),
    ];
  } else if (key === "Enter") press(item);
  else if (key === " ") select(item);
  else if (isTypeaheadKey(event)) {
    const match = search.find(
      key,
      list.map((entry) => entry.item.label),
      index,
    );
    if (match !== undefined) focus(match);
  } else return;
  event.preventDefault();
}
</script>
<template>
  <div
    ref="root"
    role="tree"
    :aria-multiselectable="props.multiple || undefined"
    @keydown="keydown"
  >
    <TreeItems :items="props.items" :level="1">
      <template #default="row"><slot v-bind="row">{{ row.item.label }}</slot></template>
    </TreeItems>
  </div>
</template>
