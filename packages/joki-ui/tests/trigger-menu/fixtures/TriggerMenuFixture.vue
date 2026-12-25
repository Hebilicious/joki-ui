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
  type TriggerMenuSelectDetails,
} from "../../../src/index.js";
import { COMMANDS, ISSUES, PEOPLE, type DemoItem } from "./demo-data.js";

const props = withDefaults(
  defineProps<{
    readonly as?: "textarea" | "input";
    readonly controlled?: boolean;
    readonly initialValue?: string;
    readonly showEmpty?: boolean;
    readonly useListWrapper?: boolean;
    readonly loop?: boolean;
    readonly autoHighlight?: boolean;
    readonly issueLoader?: TriggerItemsLoader<DemoItem> | undefined;
    readonly customInsert?: ((item: DemoItem) => string) | undefined;
    readonly onSelectHook?: ((item: DemoItem, details: TriggerMenuSelectDetails<DemoItem>) => void) | undefined;
  }>(),
  {
    as: "textarea",
    controlled: false,
    initialValue: "",
    showEmpty: false,
    useListWrapper: false,
    loop: true,
    autoHighlight: true,
    issueLoader: undefined,
    customInsert: undefined,
    onSelectHook: undefined,
  },
);

const text = ref(props.initialValue);
const openLog = ref("");
const lastSelect = ref("");

const triggers = computed<readonly TriggerDefinition<DemoItem>[]>(() => [
  {
    char: "@",
    items: PEOPLE,
    ...(props.customInsert ? { insert: (item) => props.customInsert!(item) } : {}),
  },
  {
    char: "/",
    boundary: "start",
    items: COMMANDS,
  },
  props.issueLoader !== undefined
    ? { char: "#", items: props.issueLoader }
    : { char: "#", items: ISSUES },
]);

function handleOpenChange(open: boolean, details: TriggerMenuOpenChangeDetails): void {
  openLog.value = `${open}:${details.reason}`;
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
      :loop="props.loop"
      :auto-highlight="props.autoHighlight"
      @open-change="handleOpenChange"
      @select="handleSelect"
    >
      <template #default="{ items, loading }">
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
          <div v-if="loading" data-testid="loading-indicator">Loading...</div>
          <JokiTriggerMenuEmpty v-if="props.showEmpty">No matches</JokiTriggerMenuEmpty>
        </JokiTriggerMenuContent>

        <JokiTriggerMenuStatus data-testid="live-status" />
      </template>
    </JokiTriggerMenu>

    <button type="button">After</button>
    <output aria-label="Open">{{ openLog }}</output>
    <output aria-label="Selected">{{ lastSelect }}</output>
    <output data-testid="model-value">{{ text }}</output>
  </div>
</template>
