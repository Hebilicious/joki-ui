<script setup lang="ts">
import JokiMenu from "../../../src/menu/JokiMenu.vue";
import JokiMenuContent from "../../../src/menu/JokiMenuContent.vue";
import JokiMenuItem from "../../../src/menu/JokiMenuItem.vue";
import JokiMenuTrigger from "../../../src/menu/JokiMenuTrigger.vue";
import JokiMenubar from "../../../src/menubar/JokiMenubar.vue";
import type { MenubarOrientation } from "../../../src/menubar/menubar-context.js";

const props = withDefaults(
  defineProps<{
    readonly orientation?: MenubarOrientation;
    readonly loop?: boolean;
    readonly disabled?: boolean;
    readonly firstDisabled?: boolean;
  }>(),
  {
    orientation: "horizontal",
    loop: true,
    disabled: false,
    firstDisabled: false,
  },
);

const emit = defineEmits<{ choose: [action: string] }>();
</script>

<template>
  <button type="button">Before</button>
  <JokiMenubar
    aria-label="Application"
    :orientation="props.orientation"
    :loop="props.loop"
    :disabled="props.disabled"
    :style="{
      display: 'inline-flex',
      flexDirection: props.orientation === 'vertical' ? 'column' : 'row',
      gap: '4px',
    }"
  >
    <JokiMenu :disabled="props.firstDisabled">
      <JokiMenuTrigger style="padding: 4px 12px">File</JokiMenuTrigger>
      <JokiMenuContent style="display: flex; flex-direction: column; min-width: 180px; padding: 4px">
        <JokiMenuItem @select="emit('choose', 'new-tab')">New Tab</JokiMenuItem>
        <JokiMenuItem @select="emit('choose', 'new-window')">New Window</JokiMenuItem>
        <JokiMenuItem @select="emit('choose', 'print')">Print…</JokiMenuItem>
      </JokiMenuContent>
    </JokiMenu>

    <JokiMenu>
      <JokiMenuTrigger style="padding: 4px 12px">Edit</JokiMenuTrigger>
      <JokiMenuContent style="display: flex; flex-direction: column; min-width: 180px; padding: 4px">
        <JokiMenuItem @select="emit('choose', 'undo')">Undo</JokiMenuItem>
        <JokiMenuItem disabled @select="emit('choose', 'redo')">Redo</JokiMenuItem>
        <JokiMenuItem @select="emit('choose', 'cut')">Cut</JokiMenuItem>
      </JokiMenuContent>
    </JokiMenu>

    <JokiMenu>
      <JokiMenuTrigger style="padding: 4px 12px">View</JokiMenuTrigger>
      <JokiMenuContent style="display: flex; flex-direction: column; min-width: 180px; padding: 4px">
        <JokiMenuItem @select="emit('choose', 'bookmarks')">Show bookmarks</JokiMenuItem>
        <JokiMenuItem @select="emit('choose', 'sidebar')">Toggle sidebar</JokiMenuItem>
      </JokiMenuContent>
    </JokiMenu>

    <JokiMenu disabled>
      <JokiMenuTrigger style="padding: 4px 12px">Help</JokiMenuTrigger>
      <JokiMenuContent>
        <JokiMenuItem @select="emit('choose', 'docs')">Documentation</JokiMenuItem>
      </JokiMenuContent>
    </JokiMenu>
  </JokiMenubar>
  <button type="button">After</button>
</template>
