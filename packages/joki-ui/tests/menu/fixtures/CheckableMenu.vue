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
    readonly initialSidebar?: boolean;
    readonly initialSort?: string | null;
    readonly cancelSidebar?: boolean;
    readonly closeOnCheck?: boolean;
    readonly closeOnRadio?: boolean;
    readonly groupDisabled?: boolean;
    readonly itemAs?: string;
    readonly reversed?: boolean;
    readonly checkableOnly?: boolean;
  }>(),
  {
    initialOpen: false,
    initialSidebar: true,
    initialSort: "name",
    cancelSidebar: false,
    closeOnCheck: false,
    closeOnRadio: false,
    groupDisabled: false,
    itemAs: "button",
    reversed: false,
    checkableOnly: false,
  },
);

const emit = defineEmits<{
  sidebarChange: [checked: boolean];
  sortChange: [value: string];
  action: [name: string];
}>();

const open = shallowRef(props.initialOpen);
const sidebar = shallowRef(props.initialSidebar);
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
  <button type="button">Outside</button>
  <JokiMenu v-model:open="open" :placement="{ offset: 6, padding: 8 }">
    <JokiMenuTrigger>View</JokiMenuTrigger>
    <JokiMenuContent aria-label="View">
      <template v-if="!props.reversed">
        <JokiMenuItem v-if="!props.checkableOnly" @select="emit('action', 'reset')">Reset</JokiMenuItem>
        <JokiMenuCheckboxItem
          :as="props.itemAs"
          :model-value="sidebar"
          :close-on-select="props.closeOnCheck"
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
          <JokiMenuRadioItem :as="props.itemAs" value="name" :close-on-select="props.closeOnRadio">
            <template #default="{ checked }">Name{{ checked ? " •" : "" }}</template>
          </JokiMenuRadioItem>
          <JokiMenuRadioItem :as="props.itemAs" value="date" :close-on-select="props.closeOnRadio">
            Date
          </JokiMenuRadioItem>
          <JokiMenuRadioItem value="size" disabled>Size</JokiMenuRadioItem>
        </JokiMenuRadioGroup>
        <JokiMenuRadioGroup default-value="comfortable" name="density" aria-label="Density">
          <JokiMenuRadioItem value="comfortable">Comfortable</JokiMenuRadioItem>
          <JokiMenuRadioItem value="compact">Compact</JokiMenuRadioItem>
        </JokiMenuRadioGroup>
        <JokiMenuItem v-if="!props.checkableOnly" :close-on-select="false" @select="emit('action', 'refresh')">
          Refresh
        </JokiMenuItem>
      </template>
      <template v-else>
        <JokiMenuRadioGroup default-value="comfortable" name="density" aria-label="Density">
          <JokiMenuRadioItem value="comfortable">Comfortable</JokiMenuRadioItem>
          <JokiMenuRadioItem value="compact">Compact</JokiMenuRadioItem>
        </JokiMenuRadioGroup>
        <JokiMenuCheckboxItem default-checked value="wrap">Word wrap</JokiMenuCheckboxItem>
      </template>
    </JokiMenuContent>
  </JokiMenu>
</template>
