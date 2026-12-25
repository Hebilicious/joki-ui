<script setup lang="ts">
import { shallowRef } from "vue";
import JokiMenu from "../../../src/menu/JokiMenu.vue";
import JokiMenuCheckboxItem from "../../../src/menu/JokiMenuCheckboxItem.vue";
import JokiMenuContent from "../../../src/menu/JokiMenuContent.vue";
import JokiMenuItem from "../../../src/menu/JokiMenuItem.vue";
import JokiMenuRadioGroup from "../../../src/menu/JokiMenuRadioGroup.vue";
import JokiMenuRadioItem from "../../../src/menu/JokiMenuRadioItem.vue";
import JokiMenuTrigger from "../../../src/menu/JokiMenuTrigger.vue";

const props = withDefaults(
  defineProps<{
    readonly initialOpen?: boolean;
    readonly initialSort?: string | null;
    readonly cancelSidebar?: boolean;
    readonly closeOnSelect?: boolean;
    readonly groupDisabled?: boolean;
    readonly itemAs?: string;
  }>(),
  {
    initialOpen: false,
    initialSort: "name",
    cancelSidebar: false,
    closeOnSelect: false,
    groupDisabled: false,
    itemAs: "button",
  },
);

const emit = defineEmits<{
  sidebarChange: [checked: boolean];
  sortChange: [value: string];
  action: [name: string];
}>();

const open = shallowRef(props.initialOpen);
const sidebar = shallowRef(true);
const sort = shallowRef<string | null>(props.initialSort);

function onSidebarUpdate(next: boolean): void {
  emit("sidebarChange", next);
  if (!props.cancelSidebar) sidebar.value = next;
}

function onSortUpdate(next: string): void {
  emit("sortChange", next);
  sort.value = next;
}
</script>

<template>
  <JokiMenu v-model:open="open" :placement="{ offset: 6, padding: 8 }">
    <JokiMenuTrigger>View</JokiMenuTrigger>
    <JokiMenuContent aria-label="View">
      <JokiMenuItem :as="props.itemAs" @select="emit('action', 'reset')">Reset</JokiMenuItem>
      <JokiMenuCheckboxItem
        :as="props.itemAs"
        :model-value="sidebar"
        :close-on-select="props.closeOnSelect"
        @update:model-value="onSidebarUpdate"
      >
        <template #default="{ checked }">Show sidebar{{ checked ? " ✓" : "" }}</template>
      </JokiMenuCheckboxItem>
      <JokiMenuCheckboxItem default-checked value="wrap">Word wrap</JokiMenuCheckboxItem>
      <JokiMenuCheckboxItem default-checked disabled>Lock layout</JokiMenuCheckboxItem>
      <JokiMenuRadioGroup
        :model-value="sort"
        :disabled="props.groupDisabled"
        aria-label="Sort by"
        @update:model-value="onSortUpdate"
      >
        <JokiMenuRadioItem :as="props.itemAs" value="name" :close-on-select="props.closeOnSelect">
          <template #default="{ checked }">Name{{ checked ? " •" : "" }}</template>
        </JokiMenuRadioItem>
        <JokiMenuRadioItem :as="props.itemAs" value="date" :close-on-select="props.closeOnSelect">
          Date
        </JokiMenuRadioItem>
        <JokiMenuRadioItem value="size" disabled>Size</JokiMenuRadioItem>
      </JokiMenuRadioGroup>
      <JokiMenuRadioGroup default-value="comfortable" name="density" aria-label="Density">
        <JokiMenuRadioItem value="comfortable">Comfortable</JokiMenuRadioItem>
        <JokiMenuRadioItem value="compact">Compact</JokiMenuRadioItem>
      </JokiMenuRadioGroup>
      <JokiMenuItem :close-on-select="false" @select="emit('action', 'refresh')">Refresh</JokiMenuItem>
    </JokiMenuContent>
  </JokiMenu>
</template>
