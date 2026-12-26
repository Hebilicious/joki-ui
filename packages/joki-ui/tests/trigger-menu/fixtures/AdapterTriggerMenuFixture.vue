<script setup lang="ts">
import { computed, provide } from "vue";
import {
  JokiTriggerMenu,
  JokiTriggerMenuContent,
  JokiTriggerMenuInput,
  JokiTriggerMenuItem,
  type TextEditorAdapter,
  type TokenInsert,
  type TriggerDefinition,
  type TriggerMenuSelectDetails,
} from "../../../src/index.js";
import { TEXT_EDITOR } from "../../../src/shared/text-editor.js";
import type { DemoItem } from "./demo-data.js";

const props = withDefaults(
  defineProps<{
    readonly mode?: "injected" | "prop";
    readonly adapter?: TextEditorAdapter | undefined;
    readonly triggers: readonly TriggerDefinition<DemoItem>[];
    readonly showMenu?: boolean;
    readonly showInput?: boolean;
    readonly onSelect?:
      | ((item: DemoItem, details: TriggerMenuSelectDetails<DemoItem>) => void | PromiseLike<void | Partial<TokenInsert>>)
      | undefined;
  }>(),
  {
    mode: "injected",
    adapter: undefined,
    showMenu: true,
    showInput: false,
    onSelect: undefined,
  },
);

if (props.mode === "injected") {
  provide(TEXT_EDITOR, () => props.adapter);
}

const explicitEditor = computed(() => (props.mode === "prop" ? props.adapter : undefined));
</script>

<template>
  <div style="padding: 24px">
    <JokiTriggerMenu
      v-if="props.showMenu"
      :triggers="props.triggers"
      :editor="explicitEditor"
      @select="props.onSelect"
    >
      <template #default="{ items }">
        <JokiTriggerMenuInput v-if="props.showInput" aria-label="Native" />
        <JokiTriggerMenuContent
          style="background: white; border: 1px solid #ccc; min-width: 160px; max-height: 200px; overflow: auto"
        >
          <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
            {{ item.label }}
          </JokiTriggerMenuItem>
        </JokiTriggerMenuContent>
      </template>
    </JokiTriggerMenu>
    <button type="button">After</button>
  </div>
</template>
