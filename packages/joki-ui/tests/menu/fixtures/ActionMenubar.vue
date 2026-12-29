<script setup lang="ts">
import {
  JokiMenu,
  JokiMenuContent,
  JokiMenuItem,
  JokiMenuTrigger,
  JokiMenubar,
  type MenuActionContext,
  type MenuActionHandler,
} from "../../../src/index.ts";

const props = defineProps<{
  readonly handler?: MenuActionHandler | undefined;
}>();

function handleFileAction(value: string, context: MenuActionContext): void | PromiseLike<unknown> {
  return props.handler?.(value, context);
}
</script>

<template>
  <JokiMenubar aria-label="App">
    <JokiMenu @action="handleFileAction">
      <JokiMenuTrigger>File</JokiMenuTrigger>
      <JokiMenuContent>
        <JokiMenuItem value="save">Save</JokiMenuItem>
      </JokiMenuContent>
    </JokiMenu>
    <JokiMenu>
      <JokiMenuTrigger>Edit</JokiMenuTrigger>
      <JokiMenuContent>
        <JokiMenuItem value="undo">Undo</JokiMenuItem>
      </JokiMenuContent>
    </JokiMenu>
  </JokiMenubar>
</template>
