<script setup lang="ts">
import { shallowRef } from "vue";
import JokiAccordion from "../../../src/accordion/JokiAccordion.vue";
import JokiAccordionItem from "../../../src/accordion/JokiAccordionItem.vue";
import JokiCollapsiblePanel from "../../../src/collapsible/JokiCollapsiblePanel.vue";
import JokiCollapsibleTrigger from "../../../src/collapsible/JokiCollapsibleTrigger.vue";
import JokiCombobox from "../../../src/combobox/JokiCombobox.vue";
import JokiComboboxClear from "../../../src/combobox/JokiComboboxClear.vue";
import JokiComboboxContent from "../../../src/combobox/JokiComboboxContent.vue";
import JokiComboboxInput from "../../../src/combobox/JokiComboboxInput.vue";
import JokiComboboxList from "../../../src/combobox/JokiComboboxList.vue";
import JokiComboboxOption from "../../../src/combobox/JokiComboboxOption.vue";
import JokiDialog from "../../../src/dialog/JokiDialog.vue";
import JokiDialogClose from "../../../src/dialog/JokiDialogClose.vue";
import JokiDialogContent from "../../../src/dialog/JokiDialogContent.vue";
import JokiDialogTitle from "../../../src/dialog/JokiDialogTitle.vue";
import JokiDialogTrigger from "../../../src/dialog/JokiDialogTrigger.vue";
import JokiPopover from "../../../src/popover/JokiPopover.vue";
import JokiPopoverContent from "../../../src/popover/JokiPopoverContent.vue";
import JokiPopoverTrigger from "../../../src/popover/JokiPopoverTrigger.vue";
import JokiSelect from "../../../src/select/JokiSelect.vue";
import JokiSelectContent from "../../../src/select/JokiSelectContent.vue";
import JokiSelectList from "../../../src/select/JokiSelectList.vue";
import JokiSelectOption from "../../../src/select/JokiSelectOption.vue";
import JokiSelectTrigger from "../../../src/select/JokiSelectTrigger.vue";
import JokiTabs from "../../../src/tabs/JokiTabs.vue";
import JokiTabsList from "../../../src/tabs/JokiTabsList.vue";
import JokiTabsPanel from "../../../src/tabs/JokiTabsPanel.vue";
import JokiTabsTab from "../../../src/tabs/JokiTabsTab.vue";
import JokiToolbar from "../../../src/toolbar/JokiToolbar.vue";
import JokiToolbarInput from "../../../src/toolbar/JokiToolbarInput.vue";
import JokiTree from "../../../src/tree/JokiTree.vue";
import type { JokiTreeItemData } from "../../../src/tree/tree-context.js";

const props = withDefaults(
  defineProps<{
    readonly family: "dialog" | "popover" | "tabs" | "select" | "combobox" | "accordion" | "tree" | "toolbar-input";
    readonly mode: "uncontrolled" | "accepted" | "declined";
    readonly initialOpen?: boolean;
    readonly initialValue?: string | null | undefined;
    readonly initialList?: readonly string[] | undefined;
    readonly defaultValueProp?: string | null | undefined;
    readonly controlledProp?: string | null | undefined;
  }>(),
  {
    initialOpen: false,
    initialValue: undefined,
    initialList: undefined,
    defaultValueProp: undefined,
    controlledProp: undefined,
  },
);

const emit = defineEmits<{ proposal: [value: unknown] }>();

const openState = shallowRef<boolean>(props.initialOpen);
const stringState = shallowRef<string>(props.initialValue ?? "one");
const nullableState = shallowRef<string | null>(props.initialValue ?? null);
const listState = shallowRef<readonly string[]>(props.initialList ?? []);
const expandedState = shallowRef<readonly string[]>(props.initialList ?? []);

const OPTIONS = [
  { value: "alpha", label: "Alpha" },
  { value: "beta", label: "Beta" },
] as const;

const TREE_ITEMS: readonly JokiTreeItemData[] = [
  {
    value: "docs",
    label: "Docs",
    children: [{ value: "intro", label: "Intro" }],
  },
  { value: "about", label: "About" },
];

const openListeners = {
  "onUpdate:open": (next: boolean) => {
    emit("proposal", next);
    if (props.mode === "accepted") openState.value = next;
  },
};

const stringListeners = {
  "onUpdate:modelValue": (next: string) => {
    emit("proposal", next);
    if (props.mode === "accepted") stringState.value = next;
  },
};

const nullableListeners = {
  "onUpdate:modelValue": (next: string | null) => {
    emit("proposal", next);
    if (props.mode === "accepted") nullableState.value = next;
  },
};

const listListeners = {
  "onUpdate:modelValue": (next: string[]) => {
    emit("proposal", next);
    if (props.mode === "accepted") listState.value = next;
  },
};

const treeListeners = {
  "onUpdate:modelValue": (next: string | string[] | null) => {
    emit("proposal", next);
    if (props.mode === "accepted" && (typeof next === "string" || next === null)) nullableState.value = next;
  },
  "onUpdate:expanded": (next: string[]) => {
    emit("proposal", next);
    if (props.mode === "accepted") expandedState.value = next;
  },
};
</script>

<template>
  <div>
    <JokiDialog
      v-if="props.family === 'dialog'"
      :open="props.mode === 'uncontrolled' ? undefined : openState"
      :default-open="props.initialOpen"
      v-bind="openListeners"
    >
      <JokiDialogTrigger>Open dialog</JokiDialogTrigger>
      <JokiDialogContent has-title>
        <JokiDialogTitle>Dialog title</JokiDialogTitle>
        <JokiDialogClose>Close dialog</JokiDialogClose>
      </JokiDialogContent>
    </JokiDialog>

    <JokiPopover
      v-else-if="props.family === 'popover'"
      :open="props.mode === 'uncontrolled' ? undefined : openState"
      :default-open="props.initialOpen"
      v-bind="openListeners"
    >
      <JokiPopoverTrigger>Toggle popover</JokiPopoverTrigger>
      <JokiPopoverContent aria-label="Popover panel">Popover body</JokiPopoverContent>
    </JokiPopover>

    <JokiTabs
      v-else-if="props.family === 'tabs'"
      :model-value="props.mode === 'uncontrolled' ? undefined : stringState"
      :default-value="props.initialValue ?? undefined"
      v-bind="stringListeners"
    >
      <JokiTabsList aria-label="Tabs">
        <JokiTabsTab value="one">One</JokiTabsTab>
        <JokiTabsTab value="two">Two</JokiTabsTab>
      </JokiTabsList>
      <JokiTabsPanel value="one">Panel one</JokiTabsPanel>
      <JokiTabsPanel value="two">Panel two</JokiTabsPanel>
    </JokiTabs>

    <JokiSelect
      v-else-if="props.family === 'select'"
      :options="OPTIONS"
      :model-value="props.mode === 'uncontrolled' ? undefined : nullableState"
      :default-value="props.initialValue"
      v-bind="nullableListeners"
    >
      <template #default="{ value }">
        <JokiSelectTrigger>{{ value ?? "Choose" }}</JokiSelectTrigger>
        <JokiSelectContent>
          <JokiSelectList aria-label="Options">
            <JokiSelectOption v-for="(opt, idx) in OPTIONS" :key="opt.value" :index="idx">
              {{ opt.label }}
            </JokiSelectOption>
          </JokiSelectList>
        </JokiSelectContent>
      </template>
    </JokiSelect>

    <form v-else-if="props.family === 'combobox'">
      <JokiCombobox
        :options="OPTIONS"
        :model-value="props.mode === 'uncontrolled' ? props.controlledProp : nullableState"
        :default-value="props.defaultValueProp !== undefined ? props.defaultValueProp : props.initialValue"
        name="combo"
        v-bind="nullableListeners"
      >
        <JokiComboboxInput aria-label="Combo" />
        <JokiComboboxClear aria-label="Clear combo">×</JokiComboboxClear>
        <JokiComboboxContent>
          <JokiComboboxList aria-label="Combo list">
            <JokiComboboxOption v-for="(opt, idx) in OPTIONS" :key="opt.value" :index="idx">
              {{ opt.label }}
            </JokiComboboxOption>
          </JokiComboboxList>
        </JokiComboboxContent>
      </JokiCombobox>
      <button type="reset">Reset form</button>
    </form>

    <JokiAccordion
      v-else-if="props.family === 'accordion'"
      :model-value="props.mode === 'uncontrolled' ? undefined : listState"
      :default-value="props.initialList"
      v-bind="listListeners"
    >
      <JokiAccordionItem value="first">
        <JokiCollapsibleTrigger>First section</JokiCollapsibleTrigger>
        <JokiCollapsiblePanel>First body</JokiCollapsiblePanel>
      </JokiAccordionItem>
      <JokiAccordionItem value="second">
        <JokiCollapsibleTrigger>Second section</JokiCollapsibleTrigger>
        <JokiCollapsiblePanel>Second body</JokiCollapsiblePanel>
      </JokiAccordionItem>
    </JokiAccordion>

    <JokiTree
      v-else-if="props.family === 'tree'"
      :items="TREE_ITEMS"
      :model-value="props.mode === 'uncontrolled' ? undefined : nullableState"
      :default-value="props.initialValue"
      :expanded="props.mode === 'uncontrolled' ? undefined : expandedState"
      :default-expanded="props.initialList"
      v-bind="treeListeners"
    />

    <form v-else-if="props.family === 'toolbar-input'">
      <JokiToolbar aria-label="Toolbar">
        <JokiToolbarInput
          aria-label="Filter"
          :model-value="props.mode === 'uncontrolled' ? undefined : stringState"
          :default-value="props.defaultValueProp ?? props.initialValue ?? undefined"
          v-bind="stringListeners"
        />
      </JokiToolbar>
      <button type="reset">Reset toolbar</button>
    </form>
  </div>
</template>
