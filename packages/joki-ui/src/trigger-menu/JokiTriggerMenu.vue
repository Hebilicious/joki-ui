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
import { useJokiTriggerMenu } from "./use-joki-trigger-menu.js";

const props = withDefaults(
  defineProps<{
    readonly triggers: readonly TriggerDefinition<Item>[];
    readonly open?: boolean | undefined;
    readonly loop?: boolean;
    /** Where the popup opens beside the trigger character. */
    readonly placement?: PlacementOptions;
  }>(),
  {
    open: undefined,
    loop: true,
    placement: () => ({}),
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
  loop: () => props.loop,
  placement: () => props.placement,
  onUpdateOpen: (open) => emit("update:open", open),
  onOpenChange: (open, details) => emit("openChange", open, details),
  onQueryChange: (query, details) => emit("queryChange", query, details),
  onSelect: (item, details) => emit("select", item, details),
});

provideFamily(TRIGGER_MENU, menu.family);
</script>

<template>
  <slot
    :open="menu.family.isOpen()"
    :trigger="menu.family.trigger()"
    :query="menu.family.query()"
    :items="menu.items()"
    :loading="menu.family.isLoading()"
    :status="menu.family.status()"
    :match="menu.match()"
    :count="menu.family.count()"
  />
</template>
