<script setup lang="ts" generic="Item extends TreeItemData & { readonly children?: readonly Item[] | undefined } = TreeItemData, Multiple extends boolean = false">
import { computed, useTemplateRef, watch } from "vue";
import { useActorRef, useSelector } from "@xstate/vue";
import { treeMachine } from "./tree-machine.js";
import { provideFamily } from "../shared/context.js";
import { useControllable, type CancelableChangeDetails } from "../shared/controllable.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { moveIndex, rovingStep, isRightToLeft } from "../shared/roving-focus.js";
import { createTypeahead, isTypeaheadKey } from "../shared/typeahead.js";
import { TREE, type TreeItemData, type TreeModelInput, type TreeValue } from "./tree-context.js";
import TreeItems from "./TreeItems.vue";
import { resolveElement, type PolymorphicAs } from "../shared/polymorphic.js";

defineSlots<{ default?(props: { item: Item; level: number; selected: boolean; expanded: boolean }): unknown }>();
const props = withDefaults(
  defineProps<{
    readonly items: readonly Item[];
    readonly modelValue?: TreeModelInput<Multiple> | undefined;
    readonly defaultValue?: TreeModelInput<Multiple> | undefined;
    readonly expanded?: readonly string[] | undefined;
    readonly defaultExpanded?: readonly string[] | undefined;
    readonly multiple?: (Multiple & boolean) | undefined;
    readonly current?: string | null | undefined;
    readonly as?: PolymorphicAs | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    expanded: undefined,
    defaultExpanded: undefined,
    current: undefined,
    as: "div",
  },
);
const emit = defineEmits<{
  "update:modelValue": [value: TreeValue<Multiple>];
  valueChange: [value: TreeValue<Multiple>, details: CancelableChangeDetails];
  "update:expanded": [value: string[]];
  expandedChange: [value: string[], details: CancelableChangeDetails];
}>();

const isMultiple = computed(() => props.multiple === true);

const selectionState = useControllable<string | readonly string[] | null>({
  value: () => props.modelValue,
  defaultValue: () =>
    typeof props.defaultValue === "string" || props.defaultValue === null || props.defaultValue === undefined
      ? (props.defaultValue ?? null)
      : [...props.defaultValue],
  onBeforeChange: (next, details) =>
    emit("valueChange", (typeof next === "string" || next === null ? next : [...next]) as TreeValue<Multiple>, details),
  onUpdate: (next) =>
    emit("update:modelValue", (typeof next === "string" || next === null ? next : [...next]) as TreeValue<Multiple>),
});
const expandedState = useControllable<readonly string[]>({
  value: () => props.expanded,
  defaultValue: () => (props.defaultExpanded !== undefined ? [...props.defaultExpanded] : []),
  onBeforeChange: (next, details) => emit("expandedChange", [...next], details),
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
  item: TreeItemData;
  parent: Row | undefined;
}
const rows = computed(() => {
  const result: Row[] = [];
  function visit(items: readonly TreeItemData[], parent?: Row) {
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
  resolveElement(root.value)?.querySelectorAll<HTMLElement>('[role="treeitem"]')[index]?.focus();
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

function toggle(item: TreeItemData) {
  expandedValues.value = isOpen(item.value)
    ? expandedValues.value.filter((value) => value !== item.value)
    : [...expandedValues.value, item.value];
}
function select(item: TreeItemData) {
  const values = Array.isArray(selection.value) ? selection.value : [];
  selection.value = !isMultiple.value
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

function press(item: TreeItemData) {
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
  if (!(event.relatedTarget instanceof Node && resolveElement(root.value)?.contains(event.relatedTarget)))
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
  if ((event.ctrlKey || event.metaKey) && isMultiple.value && key.toLowerCase() === "a") {
    actor.send({ type: "SELECT_ALL" });
  } else if (event.ctrlKey || event.metaKey || event.altKey) return;
  else if (step !== undefined) {
    const target = moveIndex(index, step, list.length, false);
    move(target);
  } else if (key === "ArrowLeft" || key === "ArrowRight") {
    const forward = key === (isRightToLeft(resolveElement(root.value)) ? "ArrowLeft" : "ArrowRight");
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

const rootBindings = computed(() => ({
  role: "tree",
  "aria-multiselectable": isMultiple.value || undefined,
  onKeydown: keydown,
  onFocusout: leave,
}));

defineExpose({
  focus: () => {
    const el = resolveElement(root.value);
    if (el === null) return;
    const target =
      el.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]') ??
      el.querySelector<HTMLElement>('[role="treeitem"]');
    target?.focus();
  },
});
</script>
<template>
  <component :is="props.as" ref="root" v-bind="rootBindings">
    <TreeItems :items="props.items" :level="1">
      <template #default="row"><slot v-bind="row">{{ row.item.label }}</slot></template>
    </TreeItems>
  </component>
</template>
