<script setup lang="ts">
import { computed, shallowRef } from "vue";
import JokiCommand from "../../../src/command/JokiCommand.vue";
import JokiCommandEmpty from "../../../src/command/JokiCommandEmpty.vue";
import JokiCommandGroup from "../../../src/command/JokiCommandGroup.vue";
import JokiCommandGroupLabel from "../../../src/command/JokiCommandGroupLabel.vue";
import JokiCommandInput from "../../../src/command/JokiCommandInput.vue";
import JokiCommandItem from "../../../src/command/JokiCommandItem.vue";
import JokiCommandList from "../../../src/command/JokiCommandList.vue";
import JokiCommandPage from "../../../src/command/JokiCommandPage.vue";
import JokiCommandStatus from "../../../src/command/JokiCommandStatus.vue";
import type {
  CommandPagesChangeDetails,
  CommandPagesChangeReason,
} from "../../../src/command/command-pages-machine.js";
import { commandsForPage, type PaletteCommand } from "./command-pages-data.js";

const props = withDefaults(
  defineProps<{
    readonly pages?: readonly string[] | undefined;
    readonly defaultPages?: readonly string[];
    readonly cancelReason?: CommandPagesChangeReason | undefined;
    readonly freezeControlled?: boolean;
    readonly customStatus?: boolean;
  }>(),
  {
    pages: undefined,
    defaultPages: () => [],
    cancelReason: undefined,
    freezeControlled: false,
    customStatus: false,
  },
);

const emit = defineEmits<{
  select: [item: PaletteCommand];
  "update:pages": [pages: readonly string[]];
  pagesChange: [pages: readonly string[], details: CommandPagesChangeDetails];
}>();

const query = shallowRef("");
const localPages = shallowRef<readonly string[]>([...(props.pages ?? props.defaultPages)]);
const activePages = computed(() => (props.pages !== undefined ? props.pages : localPages.value));
const currentPage = computed(() => activePages.value.at(-1) ?? null);
const visible = computed<readonly PaletteCommand[]>(() => commandsForPage(currentPage.value, query.value));

const grouped = computed(() => {
  const map = new Map<string, { item: PaletteCommand; index: number }[]>();
  visible.value.forEach((item, index) => {
    const bucket = map.get(item.group) ?? [];
    bucket.push({ item, index });
    map.set(item.group, bucket);
  });
  return [...map].map(([name, entries]) => ({ name, entries }));
});

function onUpdatePages(next: readonly string[]): void {
  if (props.pages === undefined) {
    localPages.value = next;
  } else if (!props.freezeControlled) {
    emit("update:pages", next);
  }
}

function onPagesChange(next: readonly string[], details: CommandPagesChangeDetails): void {
  if (props.cancelReason !== undefined && details.reason === props.cancelReason) {
    details.cancel();
  }
  emit("pagesChange", next, details);
}

function onSelect(item: PaletteCommand): void {
  emit("select", item);
}
</script>

<template>
  <JokiCommand
    :items="visible"
    :pages="pages"
    :default-pages="defaultPages"
    @update:pages="onUpdatePages"
    @pages-change="onPagesChange"
    @select="onSelect"
    v-slot="{ page }"
  >
    <div data-testid="active-page">{{ page ?? "root" }}</div>
    <JokiCommandInput v-model="query" aria-label="Search commands" />
    <JokiCommandStatus v-if="customStatus" v-slot="{ count, page: statusPage, pages: statusPages }">
      {{ statusPage === null ? `Root (${count})` : `${statusPages.join(" > ")} (${count})` }}
    </JokiCommandStatus>
    <JokiCommandStatus v-else />
    <JokiCommandList aria-label="Commands">
      <JokiCommandPage>
        <JokiCommandGroup v-for="section in grouped" :key="section.name">
          <JokiCommandGroupLabel>{{ section.name }}</JokiCommandGroupLabel>
          <JokiCommandItem v-for="entry in section.entries" :key="entry.item.id" :index="entry.index">
            {{ entry.item.label }}
          </JokiCommandItem>
        </JokiCommandGroup>
      </JokiCommandPage>
      <JokiCommandPage value="theme">
        <JokiCommandItem v-for="(item, index) in visible" :key="item.id" :index="index">
          {{ item.label }}
        </JokiCommandItem>
      </JokiCommandPage>
      <JokiCommandPage value="accent">
        <JokiCommandItem v-for="(item, index) in visible" :key="item.id" :index="index">
          {{ item.label }}
        </JokiCommandItem>
      </JokiCommandPage>
      <JokiCommandPage value="status">
        <JokiCommandItem v-for="(item, index) in visible" :key="item.id" :index="index">
          {{ item.label }}
        </JokiCommandItem>
      </JokiCommandPage>
    </JokiCommandList>
    <JokiCommandEmpty>No results</JokiCommandEmpty>
  </JokiCommand>
</template>
