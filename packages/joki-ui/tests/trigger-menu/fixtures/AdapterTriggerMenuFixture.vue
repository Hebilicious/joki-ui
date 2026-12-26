<script setup lang="ts">
import { computed, provide } from "vue";
import {
  JokiTriggerMenu,
  JokiTriggerMenuContent,
  JokiTriggerMenuEmpty,
  JokiTriggerMenuItem,
  JokiTriggerMenuList,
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
    readonly useListWrapper?: boolean;
    readonly onSelect?:
      | ((item: DemoItem, details: TriggerMenuSelectDetails<DemoItem>) => void | PromiseLike<void | Partial<TokenInsert>>)
      | undefined;
  }>(),
  {
    mode: "injected",
    adapter: undefined,
    showMenu: true,
    useListWrapper: false,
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
        <slot />
        <JokiTriggerMenuContent
          style="background: white; border: 1px solid #ccc; min-width: 160px; max-height: 200px; overflow: auto"
        >
          <JokiTriggerMenuList v-if="props.useListWrapper">
            <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
              {{ item.label }}
            </JokiTriggerMenuItem>
          </JokiTriggerMenuList>
          <template v-else>
            <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
              {{ item.label }}
            </JokiTriggerMenuItem>
          </template>
          <JokiTriggerMenuEmpty>No matches</JokiTriggerMenuEmpty>
        </JokiTriggerMenuContent>
      </template>
    </JokiTriggerMenu>
    <slot v-else />
    <button type="button">After</button>
  </div>
</template>
