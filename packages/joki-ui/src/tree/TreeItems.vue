<script setup lang="ts" generic="Item extends TreeItemData & { readonly children?: readonly Item[] | undefined } = TreeItemData">
import { useFamily } from "../shared/context.js";
import { TREE, type TreeItemData } from "./tree-context.js";
defineSlots<{ default(props: { item: Item; level: number; selected: boolean; expanded: boolean }): unknown }>();
const props = defineProps<{
  readonly items: readonly Item[];
  readonly level: number;
}>();
const tree = useFamily(TREE, "TreeItems", "JokiTree");
</script>
<template>
  <div
    v-for="(item, index) in props.items"
    :key="item.value"
    role="treeitem"
    :aria-label="item.label"
    :aria-level="props.level"
    :aria-posinset="index + 1"
    :aria-setsize="props.items.length"
    :aria-expanded="item.children?.length ? tree.expanded(item.value) : undefined"
    :aria-selected="tree.selected(item.value)"
    :aria-disabled="item.disabled || undefined"
    :aria-current="item.value === tree.current ? 'page' : undefined"
    :data-state="tree.selected(item.value) ? 'checked' : 'unchecked'"
    :data-disabled="item.disabled ? '' : undefined"
    :data-current="item.value === tree.current ? '' : undefined"
    :tabindex="tree.stop === item.value ? 0 : -1"
    @focus="tree.focus(item.value)"
    @click.stop="tree.press(item)"
  >
    <slot
      :item="item"
      :level="props.level"
      :selected="tree.selected(item.value)"
      :expanded="Boolean(item.children?.length && tree.expanded(item.value))"
    >
      {{ item.label }}
    </slot>
    <div v-if="item.children?.length && tree.expanded(item.value)" role="group">
      <TreeItems :items="item.children" :level="props.level + 1">
        <template #default="row"><slot v-bind="row">{{ row.item.label }}</slot></template>
      </TreeItems>
    </div>
  </div>
</template>
