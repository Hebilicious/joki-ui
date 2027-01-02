<script setup lang="ts">
import { computed, ref } from "vue";
import {
  JokiTriggerMenu,
  JokiTriggerMenuContent,
  JokiTriggerMenuEmpty,
  JokiTriggerMenuInput,
  JokiTriggerMenuItem,
  JokiTriggerMenuList,
  JokiTriggerMenuStatus,
  type TriggerDefinition,
  type TriggerItemsLoader,
  type TriggerMenuOpenChangeDetails,
  type TriggerMenuQueryChangeDetails,
  type TriggerMenuSelectDetails,
} from "../../../src/index.js";
import { COMMANDS, ISSUES, PEOPLE, type DemoItem } from "./demo-data.js";

const props = withDefaults(
  defineProps<{
    readonly as?: "textarea" | "input";
    readonly controlled?: boolean;
    readonly controlledOpen?: boolean | undefined;
    readonly initialValue?: string;
    readonly showEmpty?: boolean;
    readonly useListWrapper?: boolean;
    readonly issueLoader?: TriggerItemsLoader<DemoItem> | undefined;
    readonly peopleItems?: readonly DemoItem[] | undefined;
    readonly onSelectHook?: ((item: DemoItem, details: TriggerMenuSelectDetails<DemoItem>) => void) | undefined;
    readonly onOpenChangeHook?: ((open: boolean, details: TriggerMenuOpenChangeDetails) => void) | undefined;
    readonly onUpdateOpenHook?: ((open: boolean) => void) | undefined;
  }>(),
  {
    as: "textarea",
    controlled: false,
    controlledOpen: undefined,
    initialValue: "",
    showEmpty: false,
    useListWrapper: false,
    issueLoader: undefined,
    peopleItems: undefined,
    onSelectHook: undefined,
    onOpenChangeHook: undefined,
    onUpdateOpenHook: undefined,
  },
);

const text = ref(props.initialValue);
const openLog = ref("");
const queryLog = ref("");
const lastSelect = ref("");

const triggers = computed<readonly TriggerDefinition<DemoItem>[]>(() => [
  { char: "@", items: props.peopleItems ?? PEOPLE },
  { char: "/", boundary: "start", items: COMMANDS },
  props.issueLoader !== undefined ? { char: "#", items: props.issueLoader } : { char: "#", items: ISSUES },
]);

function handleOpenChange(open: boolean, details: TriggerMenuOpenChangeDetails): void {
  openLog.value = `${open}:${details.reason}`;
  props.onOpenChangeHook?.(open, details);
}

function handleUpdateOpen(open: boolean): void {
  props.onUpdateOpenHook?.(open);
}

function handleQueryChange(query: string, details: TriggerMenuQueryChangeDetails): void {
  queryLog.value = `${query}:${details.reason}`;
}

function handleSelect(item: DemoItem, details: TriggerMenuSelectDetails<DemoItem>): void {
  lastSelect.value = `${details.trigger}:${item.value}`;
  props.onSelectHook?.(item, details);
}
</script>

<template>
  <div style="padding: 24px">
    <JokiTriggerMenu
      :triggers="triggers"
      :open="props.controlledOpen"
      @update:open="handleUpdateOpen"
      @open-change="handleOpenChange"
      @query-change="handleQueryChange"
      @select="handleSelect"
    >
      <template #default="{ items, status }">
        <JokiTriggerMenuInput
          v-if="props.controlled"
          v-model="text"
          :as="props.as"
          aria-label="Message"
          style="width: 320px; font: 14px/20px monospace; padding: 8px"
        />
        <JokiTriggerMenuInput
          v-else
          :as="props.as"
          :default-value="props.initialValue"
          aria-label="Message"
          style="width: 320px; font: 14px/20px monospace; padding: 8px"
        />

        <JokiTriggerMenuContent
          style="background: white; border: 1px solid #ccc; min-width: 160px; max-height: 200px; overflow: auto"
        >
          <template v-if="props.useListWrapper">
            <JokiTriggerMenuList>
              <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
                {{ item.label }}
              </JokiTriggerMenuItem>
            </JokiTriggerMenuList>
          </template>
          <template v-else>
            <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
              {{ item.label }}
            </JokiTriggerMenuItem>
          </template>
          <JokiTriggerMenuEmpty v-if="props.showEmpty">No matches</JokiTriggerMenuEmpty>
        </JokiTriggerMenuContent>

        <JokiTriggerMenuStatus />
        <output data-testid="async-status">{{ status }}</output>
      </template>
    </JokiTriggerMenu>

    <button type="button">After</button>
    <output aria-label="Open">{{ openLog }}</output>
    <output aria-label="Query">{{ queryLog }}</output>
    <output aria-label="Selected">{{ lastSelect }}</output>
    <output data-testid="model-value">{{ text }}</output>
  </div>
</template>
