<script setup lang="ts">
import { computed, useTemplateRef, watch } from "vue";
import { useActorRef, useSelector } from "@xstate/vue";
import { treeMachine } from "./tree-machine.js";
import { provideFamily } from "../shared/context.js";
import { useControllable } from "../shared/controllable.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { moveIndex, rovingStep, isRightToLeft } from "../shared/roving-focus.js";
import { createTypeahead, isTypeaheadKey } from "../shared/typeahead.js";
import { TREE, type JokiTreeItemData } from "./tree-context.js";
import TreeItems from "./TreeItems.vue";

defineSlots<{ default?(props: { item: JokiTreeItemData; level: number }): unknown }>();
const props = withDefaults(
  defineProps<{
    readonly items: readonly JokiTreeItemData[];
    readonly modelValue?: string | readonly string[] | null | undefined;
    readonly defaultValue?: string | readonly string[] | null | undefined;
    readonly expanded?: readonly string[] | undefined;
    readonly defaultExpanded?: readonly string[] | undefined;
    readonly multiple?: boolean;
    readonly current?: string | null | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    expanded: undefined,
    defaultExpanded: undefined,
    multiple: false,
    current: undefined,
  },
);
const emit = defineEmits<{
  "update:modelValue": [value: string | string[] | null];
  "update:expanded": [value: string[]];
}>();

const selectionState = useControllable<string | readonly string[] | null>({
  value: () => props.modelValue,
  defaultValue: () =>
    typeof props.defaultValue === "string" || props.defaultValue === null || props.defaultValue === undefined
      ? (props.defaultValue ?? null)
      : [...props.defaultValue],
  onUpdate: (next) => emit("update:modelValue", typeof next === "string" || next === null ? next : [...next]),
});
const expandedState = useControllable<readonly string[]>({
  value: () => props.expanded,
  defaultValue: () => (props.defaultExpanded !== undefined ? [...props.defaultExpanded] : []),
  onUpdate: (next) => emit("update:expanded", [...next]),
});
const selection = selectionState.model;
const expandedValues = expandedState.model;
const root = useTemplateRef<HTMLElement>("root");
const actor = useActorRef(treeMachine, {
  input: { focus, select, toggle, selectAll, expandSiblings },
});
const active = useSelector(actor, (snapshot) => snapshot.context.active);
const search = createTypeahead();
const selected = (value: string) =>
  Array.isArray(selection.value) ? selection.value.includes(value) : selection.value === value;
const isOpen = (value: string) => expandedValues.value.includes(value);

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
  while (row && !next.some((entry) => entry.item.value === row?.item.value)) row = row.parent;
  const value = row?.item.value ?? next[0]?.item.value;
  actor.send({
    type: "HIDDEN",
    value,
    index: previous.findIndex((entry) => entry.item.value === value),
  });
});

function toggle(item: JokiTreeItemData) {
  expandedValues.value = isOpen(item.value)
    ? expandedValues.value.filter((value) => value !== item.value)
    : [...expandedValues.value, item.value];
}
function select(item: JokiTreeItemData) {
  const values = Array.isArray(selection.value) ? selection.value : [];
  selection.value = !props.multiple
    ? item.value
    : values.includes(item.value)
      ? values.filter((value) => value !== item.value)
      : [...values, item.value];
}
function selectAll() {
  const values = rows.value
    .filter((entry) => !entry.item.disabled)
    .map((entry) => entry.item.value);
  selection.value = values.every(selected) ? [] : values;
}

function expandSiblings() {
  const parent = rows.value.find((row) => row.item.value === active.value)?.parent;
  const siblings = rows.value.filter(
    (entry) => entry.parent === parent && entry.item.children?.length && !entry.item.disabled,
  );
  expandedValues.value = [...new Set([...expandedValues.value, ...siblings.map((entry) => entry.item.value)])];
}

function press(item: JokiTreeItemData) {
  actor.send({
    type: "PRESS",
    item,
    index: rows.value.findIndex((row) => row.item.value === item.value),
  });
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
    actor.send({ type: "FOCUS", value });
  },
});

function leave(event: FocusEvent) {
  if (!(event.relatedTarget instanceof Node && root.value?.contains(event.relatedTarget)))
    actor.send({ type: "BLUR" });
}

function move(index: number) {
  actor.send({ type: "MOVE", index });
}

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
    actor.send({ type: "SELECT_ALL" });
  } else if (event.ctrlKey || event.metaKey || event.altKey) return;
  else if (step !== undefined) {
    const target = moveIndex(index, step, list.length, false);
    move(target);
  } else if (key === "ArrowLeft" || key === "ArrowRight") {
    const forward = key === (isRightToLeft(root.value) ? "ArrowLeft" : "ArrowRight");
    if (forward && !item.children?.length) return;
    actor.send({
      type: "BRANCH",
      item,
      forward,
      expanded: isOpen(item.value),
      index: forward ? index + 1 : parent ? list.indexOf(parent) : -1,
    });
  } else if (key === "*") {
    actor.send({ type: "EXPAND_SIBLINGS" });
  } else if (key === "Enter") press(item);
  else if (key === " ") actor.send({ type: "SELECT", item });
  else if (isTypeaheadKey(event)) {
    const match = search.find(
      key,
      list.map((entry) => entry.item.label),
      index,
    );
    if (match !== undefined) move(match);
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
    @focusout="leave"
  >
    <TreeItems :items="props.items" :level="1">
      <template #default="row"><slot v-bind="row">{{ row.item.label }}</slot></template>
    </TreeItems>
  </div>
</template>
