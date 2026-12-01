<script setup lang="ts" generic="Item extends JokiCommandItemData">
import { provideFamily } from "../shared/context.js";
import { COMMAND, type JokiCommandItemData } from "./command-context.js";
import { useJokiCommand } from "./use-joki-command.js";

const props = withDefaults(
  defineProps<{
    /** The results, already filtered by the app: the command filters nothing itself. */
    readonly items: readonly Item[];
    /** Whether the arrow keys wrap from the last result to the first, and back. */
    readonly loop?: boolean;
  }>(),
  { loop: true },
);
const emit = defineEmits<{ select: [item: Item] }>();

const command = useJokiCommand({
  items: () => props.items,
  loop: () => props.loop,
  onSelect: (index) => {
    const item = props.items[index];
    if (item !== undefined) emit("select", item);
  },
});
provideFamily(COMMAND, {
  count: () => command.count,
  input: command.input,
  get list() {
    return command.list;
  },
  item: command.item,
});
</script>

<template>
  <slot :count="command.count" />
</template>
