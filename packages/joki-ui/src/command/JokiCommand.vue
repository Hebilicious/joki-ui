<script setup lang="ts" generic="Item extends JokiCommandItemData">
import { provideFamily } from "../shared/context.js";
import { COMMAND, type JokiCommandItemData } from "./command-context.js";
import type { CommandPagesChangeDetails } from "./command-pages-machine.js";
import { useJokiCommand } from "./use-joki-command.js";

const props = withDefaults(
  defineProps<{
    /** The results, already filtered by the app: the command filters nothing itself. */
    readonly items: readonly Item[];
    /** Whether the arrow keys wrap from the last result to the first, and back. */
    readonly loop?: boolean;
    /** Controlled stack of open pages, from the first page opened to the current one. */
    readonly pages?: readonly string[] | undefined;
    /** Initial stack of open pages when uncontrolled. */
    readonly defaultPages?: readonly string[];
  }>(),
  {
    loop: true,
    pages: undefined,
    defaultPages: () => [],
  },
);

const emit = defineEmits<{
  select: [item: Item];
  "update:pages": [pages: readonly string[]];
  pagesChange: [pages: readonly string[], details: CommandPagesChangeDetails];
}>();

const command = useJokiCommand({
  items: () => props.items,
  loop: () => props.loop,
  pages: () => props.pages,
  defaultPages: () => props.defaultPages,
  onSelect: (index) => {
    const item = props.items[index];
    if (item !== undefined) emit("select", item);
  },
  onUpdatePages: (next) => emit("update:pages", next),
  onPagesChange: (next, details) => emit("pagesChange", next, details),
});

provideFamily(COMMAND, {
  count: () => command.count,
  page: () => command.page,
  pages: () => command.pages,
  connectInput: command.connectInput,
  registerItemPage: command.registerItemPage,
  input: command.input,
  get list() {
    return command.list;
  },
  item: command.item,
});

defineExpose({
  push: (page: string) => command.push(page, "imperative"),
  pop: () => command.pop("imperative"),
  setPages: (pages: readonly string[]) => command.setPages(pages, "imperative"),
});
</script>

<template>
  <slot :count="command.count" :page="command.page" :pages="command.pages" />
</template>
