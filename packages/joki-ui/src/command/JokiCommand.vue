<script setup lang="ts" generic="Item extends CommandItemData">
import { provideFamily } from "../shared/context.js";
import {
  COMMAND,
  type CommandItemData,
  type CommandPagesChangeDetails,
} from "./command-context.js";
import { useJokiCommand } from "./use-joki-command.js";

defineSlots<{
  default?: (props: {
      count: number;
      page: string | null;
      pages: readonly string[];
  }) => any;
}>();

const props = withDefaults(
  defineProps<{
    /** The results, already filtered by the app: the command filters nothing itself. */
    readonly items: readonly Item[];
    /** Whether the arrow keys wrap from the last result to the first, and back. */
    readonly loop?: boolean | undefined;
    /** Controlled stack of open pages, from the first page opened to the current one. */
    readonly pages?: readonly string[] | undefined;
    /** Initial stack of open pages when uncontrolled. */
    readonly defaultPages?: readonly string[] | undefined;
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
  input: command.input,
  get list() {
    return command.list;
  },
  item: command.item,
});

defineExpose({
  focus: command.focus,
});
</script>

<template>
  <slot :count="command.count" :page="command.page" :pages="command.pages" />
</template>
