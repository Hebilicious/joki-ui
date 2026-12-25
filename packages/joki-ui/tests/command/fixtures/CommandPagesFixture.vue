<script setup lang="ts">
import { computed, onMounted, shallowRef, useTemplateRef } from "vue";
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

export interface CommandPagesController {
  readonly push: (page: string) => boolean;
  readonly pop: () => boolean;
  readonly setPages: (pages: readonly string[]) => boolean;
}

const props = withDefaults(
  defineProps<{
    readonly pages?: readonly string[] | undefined;
    readonly defaultPages?: readonly string[];
    readonly loop?: boolean;
    readonly usePageComponent?: boolean;
    readonly cancelReason?: CommandPagesChangeReason | undefined;
    readonly freezeControlled?: boolean;
    readonly customStatus?: boolean;
    readonly onReady?: ((controller: CommandPagesController) => void) | undefined;
  }>(),
  {
    pages: undefined,
    defaultPages: () => [],
    loop: true,
    usePageComponent: false,
    cancelReason: undefined,
    freezeControlled: false,
    customStatus: false,
    onReady: undefined,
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

function stripPage(item: PaletteCommand): PaletteCommand {
  const { page: _page, ...rest } = item;
  return rest;
}

const composedRoot = computed(() => commandsForPage(null, query.value));
const composedVisible = computed<readonly PaletteCommand[]>(() =>
  currentPage.value === null ? composedRoot.value.map(stripPage) : visible.value,
);

const grouped = computed(() => {
  const map = new Map<string, { item: PaletteCommand; index: number }[]>();
  visible.value.forEach((item, index) => {
    const bucket = map.get(item.group) ?? [];
    bucket.push({ item, index });
    map.set(item.group, bucket);
  });
  return [...map].map(([name, entries]) => ({ name, entries }));
});

const groupedComposedRoot = computed(() => {
  const map = new Map<string, { item: PaletteCommand; index: number }[]>();
  composedRoot.value.forEach((item, index) => {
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

const commandRef = useTemplateRef<{
  push: (page: string) => boolean;
  pop: () => boolean;
  setPages: (pages: readonly string[]) => boolean;
}>("command");

const controller: CommandPagesController = {
  push: (page: string) => commandRef.value?.push(page) ?? false,
  pop: () => commandRef.value?.pop() ?? false,
  setPages: (pages: readonly string[]) => commandRef.value?.setPages(pages) ?? false,
};

onMounted(() => {
  props.onReady?.(controller);
});

defineExpose(controller);
</script>

<template>
  <JokiCommand
    ref="command"
    :items="usePageComponent ? composedVisible : visible"
    :loop="loop"
    :pages="pages"
    :default-pages="defaultPages"
    @update:pages="onUpdatePages"
    @pages-change="onPagesChange"
    @select="onSelect"
    v-slot="{ page, pages: stack }"
  >
    <div data-testid="active-page">{{ page ?? "root" }}</div>
    <div data-testid="page-stack">{{ stack.join("/") }}</div>
    <JokiCommandInput v-model="query" aria-label="Search commands" />
    <JokiCommandStatus v-if="customStatus" v-slot="{ count, page: statusPage, pages: statusPages }">
      {{ statusPage === null ? `Root (${count})` : `${statusPages.join(" > ")} (${count})` }}
    </JokiCommandStatus>
    <JokiCommandStatus v-else />
    <JokiCommandList aria-label="Commands">
      <template v-if="usePageComponent">
        <JokiCommandPage>
          <JokiCommandGroup v-for="section in groupedComposedRoot" :key="section.name">
            <JokiCommandGroupLabel>{{ section.name }}</JokiCommandGroupLabel>
            <JokiCommandItem
              v-for="entry in section.entries"
              :key="entry.item.id"
              :index="entry.index"
              :page="entry.item.page"
            >
              {{ entry.item.label }}
            </JokiCommandItem>
          </JokiCommandGroup>
        </JokiCommandPage>
        <JokiCommandPage value="theme">
          <JokiCommandItem
            v-for="(item, index) in visible"
            :key="item.id"
            :index="index"
            :page="item.page"
          >
            {{ item.label }}
          </JokiCommandItem>
        </JokiCommandPage>
        <JokiCommandPage value="accent">
          <JokiCommandItem v-for="(item, index) in visible" :key="item.id" :index="index">
            {{ item.label }}
          </JokiCommandItem>
        </JokiCommandPage>
      </template>
      <template v-else>
        <JokiCommandGroup v-for="section in grouped" :key="section.name">
          <JokiCommandGroupLabel>{{ section.name }}</JokiCommandGroupLabel>
          <JokiCommandItem v-for="entry in section.entries" :key="entry.item.id" :index="entry.index">
            {{ entry.item.label }}
          </JokiCommandItem>
        </JokiCommandGroup>
      </template>
    </JokiCommandList>
    <JokiCommandEmpty>No results</JokiCommandEmpty>
  </JokiCommand>
</template>
