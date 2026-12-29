<script setup lang="ts">
import {
  JokiMenu,
  JokiMenuContent,
  JokiMenuItem,
  JokiMenuTrigger,
  type MenuActionContext,
  type MenuActionHandler,
} from "../../../src/index.ts";

const open = defineModel<boolean>("open", { default: false });

const props = withDefaults(
  defineProps<{
    readonly handler?: MenuActionHandler | undefined;
    readonly itemAs?: string;
    readonly stayOpenOnArchive?: boolean;
    readonly deferArchive?: boolean;
  }>(),
  {
    handler: undefined,
    itemAs: "button",
    stayOpenOnArchive: false,
    deferArchive: false,
  },
);

const emit = defineEmits<{ select: [name: string] }>();
let resolveDeferredArchive: (() => void) | undefined;

function handleAction(value: string, context: MenuActionContext): void | PromiseLike<unknown> {
  if (props.deferArchive && value === "archive") {
    return new Promise<void>((resolve) => {
      resolveDeferredArchive = resolve;
    });
  }
  return props.handler?.(value, context);
}

function finishArchive(): void {
  resolveDeferredArchive?.();
  resolveDeferredArchive = undefined;
}

function formatError(error: unknown): string {
  if (error === undefined) return "";
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "tag" in error) {
    return String((error as { readonly tag: unknown }).tag);
  }
  return String(error);
}
</script>

<template>
  <button type="button">Elsewhere</button>
  <button v-if="props.deferArchive" type="button" @click="finishArchive">Finish archive</button>
  <JokiMenu v-model:open="open" @action="handleAction">
    <JokiMenuTrigger>Actions</JokiMenuTrigger>
    <JokiMenuContent aria-label="Actions">
      <JokiMenuItem
        v-slot="{ pending, error }"
        :as="props.itemAs"
        value="rename"
        @select="emit('select', 'rename')"
      >
        Rename
        <span data-testid="state-rename">{{ JSON.stringify({ pending, error: formatError(error) }) }}</span>
      </JokiMenuItem>
      <JokiMenuItem
        v-slot="{ pending, error }"
        :as="props.itemAs"
        value="archive"
        :close-on-select="!props.stayOpenOnArchive"
        @select="emit('select', 'archive')"
      >
        Archive
        <span data-testid="state-archive">{{ JSON.stringify({ pending, error: formatError(error) }) }}</span>
      </JokiMenuItem>
      <JokiMenuItem
        v-slot="{ pending, error }"
        :as="props.itemAs"
        value="delete"
      >
        Delete
        <span data-testid="state-delete">{{ JSON.stringify({ pending, error: formatError(error) }) }}</span>
      </JokiMenuItem>
      <JokiMenuItem value="">Empty value</JokiMenuItem>
      <JokiMenuItem @select="emit('select', 'plain')">Plain select</JokiMenuItem>
    </JokiMenuContent>
  </JokiMenu>
</template>
