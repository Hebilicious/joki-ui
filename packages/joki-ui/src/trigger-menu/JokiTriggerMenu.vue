<script setup lang="ts" generic="Item extends JokiTriggerMenuItemData">
import type { PlacementOptions } from "../shared/placement.js";
import { provideFamily } from "../shared/context.js";
import {
  TRIGGER_MENU,
  type JokiTriggerMenuItemData,
  type TriggerDefinition,
  type TriggerMenuOpenChangeDetails,
  type TriggerMenuQueryChangeDetails,
  type TriggerMenuSelectDetails,
} from "./trigger-context.js";
import type { TriggerMenuAsyncStatus } from "./trigger-menu-machine.js";
import { useJokiTriggerMenu } from "./use-joki-trigger-menu.js";

const props = withDefaults(
  defineProps<{
    readonly triggers: readonly TriggerDefinition<Item>[];
    readonly open?: boolean | undefined;
    /** Highlights the first match automatically so Enter and Tab choose it. */
    readonly autoHighlight?: boolean;
    readonly loop?: boolean;
    /** Where the popup opens beside the trigger character. */
    readonly placement?: PlacementOptions;
    /** Keyboard shortcut to reopen a dismissed match at the caret, or `false` to disable. */
    readonly shortcut?: string | false;
    /** External async status when items are managed outside a loader. */
    readonly status?: TriggerMenuAsyncStatus | undefined;
    /** Keeps the menu open when no options match even before `JokiTriggerMenuEmpty` mounts. */
    readonly keepOpenWhenEmpty?: boolean;
  }>(),
  {
    open: undefined,
    autoHighlight: true,
    loop: true,
    placement: () => ({}),
    shortcut: "ctrl+space",
    status: undefined,
    keepOpenWhenEmpty: false,
  },
);

const emit = defineEmits<{
  "update:open": [open: boolean];
  openChange: [open: boolean, details: TriggerMenuOpenChangeDetails];
  queryChange: [query: string, details: TriggerMenuQueryChangeDetails];
  select: [item: Item, details: TriggerMenuSelectDetails<Item>];
}>();

const menu = useJokiTriggerMenu<Item>({
  triggers: () => props.triggers,
  open: () => props.open,
  autoHighlight: () => props.autoHighlight,
  loop: () => props.loop,
  placement: () => props.placement,
  shortcut: () => props.shortcut,
  status: () => props.status,
  keepOpenWhenEmpty: () => props.keepOpenWhenEmpty,
  onUpdateOpen: (open) => emit("update:open", open),
  onOpenChange: (open, details) => emit("openChange", open, details),
  onQueryChange: (query, details) => emit("queryChange", query, details),
  onSelect: (item, details) => emit("select", item, details),
});

provideFamily(TRIGGER_MENU, {
  elements: menu.elements,
  isOpen: menu.isOpen,
  isMounted: menu.isMounted,
  isSettling: menu.isSettling,
  isEmpty: menu.isEmpty,
  isLoading: menu.isLoading,
  status: menu.status,
  trigger: menu.trigger,
  query: menu.query,
  count: menu.count,
  match: menu.match,
  listed: menu.listed,
  panelId: menu.panelId,
  listId: menu.listId,
  registerField: menu.registerField,
  registerList: menu.registerList,
  registerEmpty: menu.registerEmpty,
  syncExternalValue: menu.syncExternalValue,
  close: menu.close,
  dismiss: menu.dismiss,
  inputBindings: menu.inputBindings,
  contentBindings: menu.contentBindings,
  listBindings: menu.listBindings,
  itemBindings: menu.itemBindings,
});

defineExpose({
  close: menu.close,
  insert: menu.insert,
  focus: menu.focus,
});
</script>

<template>
  <slot
    :open="menu.isOpen()"
    :trigger="menu.trigger()"
    :query="menu.query()"
    :items="menu.items()"
    :loading="menu.isLoading()"
    :status="menu.status()"
    :match="menu.match()"
    :count="menu.count()"
    :close="menu.close"
    :insert="menu.insert"
  />
</template>
