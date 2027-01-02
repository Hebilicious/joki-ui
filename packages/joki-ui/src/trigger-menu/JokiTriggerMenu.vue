<script setup lang="ts" generic="Item extends TriggerMenuItemData">
import { provideFamily } from "../shared/context.js";
import type { PlacementOptions } from "../shared/placement.js";
import type { TextEditorAdapter, TokenInsert } from "../shared/text-editor.js";
import {
  TRIGGER_MENU,
  type TriggerMenuItemData,
  type TriggerDefinition,
  type TriggerMenuOpenChangeDetails,
  type TriggerMenuQueryChangeDetails,
  type TriggerMenuSelectDetails,
} from "./trigger-context.js";
import { useJokiTriggerMenu } from "./use-joki-trigger-menu.js";
import type { TriggerMenuAsyncStatus } from "./trigger-context.js";
import type { TriggerMatch } from "./trigger-match.js";

defineSlots<{
  default?: (props: {
      open: boolean;
      trigger: string | null;
      query: string;
      items: readonly Item[];
      loading: boolean;
      status: TriggerMenuAsyncStatus;
      match: TriggerMatch | null;
      count: number;
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    readonly triggers: readonly TriggerDefinition<Item>[];
    readonly editor?: TextEditorAdapter | undefined;
    readonly open?: boolean | undefined;
    readonly loop?: boolean | undefined;
    /** Where the popup opens beside the trigger character. */
    readonly placement?: PlacementOptions | undefined;
    /** Runs when an item is chosen. Returning a Promise forwards it as `{ pending }` for token insertions. Binds to `@select`. */
    readonly onSelect?:
      | ((item: Item, details: TriggerMenuSelectDetails<Item>) => void | PromiseLike<void | Partial<TokenInsert>>)
      | undefined;
  }>(),
  {
    editor: undefined,
    open: undefined,
    loop: true,
    placement: () => ({}),
    onSelect: undefined,
  },
);

const emit = defineEmits<{
  "update:open": [open: boolean];
  openChange: [open: boolean, details: TriggerMenuOpenChangeDetails];
  queryChange: [query: string, details: TriggerMenuQueryChangeDetails];
}>();

const menu = useJokiTriggerMenu<Item>({
  triggers: () => props.triggers,
  editor: () => props.editor,
  open: () => props.open,
  loop: () => props.loop,
  placement: () => props.placement,
  onUpdateOpen: (open) => emit("update:open", open),
  onOpenChange: (open, details) => emit("openChange", open, details),
  onQueryChange: (query, details) => emit("queryChange", query, details),
  onSelect: (item, details) => props.onSelect?.(item, details),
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
