<script setup lang="ts">
import {
  JokiMenu,
  JokiMenuContent,
  JokiMenuItem,
  JokiMenuTrigger,
  JokiToggle,
  JokiToggleGroup,
  JokiToolbar,
  JokiToolbarButton,
  JokiToolbarGroup,
  JokiToolbarLink,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly groupDisabled?: boolean;
    readonly styles?: readonly string[];
  }>(),
  {
    groupDisabled: false,
    styles: () => [],
  },
);

const emit = defineEmits<{
  "update:styles": [value: string[]];
  selectFont: [font: string];
  undo: [];
}>();
</script>

<template>
  <div>
    <button type="button">Outside</button>
    <JokiToolbar aria-label="Editor">
      <JokiToggleGroup
        :model-value="props.styles"
        multiple
        aria-label="Style"
        @update:model-value="(next) => emit('update:styles', next)"
      >
        <JokiToggle value="bold">Bold</JokiToggle>
      </JokiToggleGroup>

      <JokiToolbarGroup aria-label="Actions" :disabled="props.groupDisabled">
        <JokiToolbarButton @click="emit('undo')">Undo</JokiToolbarButton>
        <JokiToolbarButton disabled focusable-when-disabled>Redo</JokiToolbarButton>
        <JokiToolbarButton disabled :focusable-when-disabled="false">Skipped</JokiToolbarButton>
        <JokiMenu>
          <JokiMenuTrigger>Font</JokiMenuTrigger>
          <JokiMenuContent aria-label="Font">
            <JokiMenuItem @select="emit('selectFont', 'Sans')">Sans</JokiMenuItem>
            <JokiMenuItem @select="emit('selectFont', 'Serif')">Serif</JokiMenuItem>
          </JokiMenuContent>
        </JokiMenu>
      </JokiToolbarGroup>

      <JokiToolbarLink href="#toolbar-mbt-help" @click.prevent>Help</JokiToolbarLink>
    </JokiToolbar>
  </div>
</template>
