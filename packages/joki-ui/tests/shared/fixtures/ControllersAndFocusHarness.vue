<script setup lang="ts">
import { useTemplateRef } from "vue";
import {
  JokiAccordion,
  JokiAccordionItem,
  JokiAccordionPanel,
  JokiAccordionTrigger,
  JokiCommand,
  JokiCommandInput,
  JokiCommandItem,
  JokiCommandList,
  JokiFileInput,
  JokiFileInputTrigger,
  JokiListbox,
  JokiListboxOption,
  JokiPagination,
  JokiPaginationLink,
  JokiPaginationList,
  JokiPasswordInput,
  JokiPasswordInputControl,
  JokiPasswordInputToggle,
  JokiScrollArea,
  JokiScrollAreaContent,
  JokiScrollAreaViewport,
  JokiSelect,
  JokiSelectContent,
  JokiSelectList,
  JokiSelectOption,
  JokiSelectTrigger,
  JokiStepper,
  JokiStepperItem,
  JokiStepperList,
  JokiStepperTrigger,
  JokiTabs,
  JokiTabsList,
  JokiTabsPanel,
  JokiTabsTab,
  JokiTree,
  type FileInputController,
  type ListboxController,
  type PaginationController,
  type PasswordInputController,
  type ScrollAreaController,
  type StepperController,
} from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly stepperController?: StepperController | undefined;
    readonly paginationController?: PaginationController | undefined;
    readonly scrollAreaController?: ScrollAreaController | undefined;
    readonly passwordController?: PasswordInputController | undefined;
    readonly fileController?: FileInputController | undefined;
    readonly listboxController?: ListboxController | undefined;
    readonly accordionDisabled?: boolean | undefined;
    readonly accordionFirstDisabled?: boolean | undefined;
    readonly accordionSecondDisabled?: boolean | undefined;
  }>(),
  {
    stepperController: undefined,
    paginationController: undefined,
    scrollAreaController: undefined,
    passwordController: undefined,
    fileController: undefined,
    listboxController: undefined,
    accordionDisabled: false,
    accordionFirstDisabled: false,
    accordionSecondDisabled: false,
  },
);

const selectRef = useTemplateRef("selectRef");
const tabsRef = useTemplateRef("tabsRef");
const accordionRef = useTemplateRef("accordionRef");
const treeRef = useTemplateRef("treeRef");
const commandRef = useTemplateRef("commandRef");

const selectItems = [
  { value: "alpha", label: "Alpha" },
  { value: "beta", label: "Beta" },
] as const;

const treeItems = [
  { value: "src", label: "src" },
  { value: "docs", label: "docs" },
] as const;

const commandItems = [
  { label: "Open File" },
  { label: "Save File" },
] as const;
</script>

<template>
  <div>
    <JokiStepper default-value="a" :linear="false" :controller="props.stepperController">
      <JokiStepperList>
        <JokiStepperItem value="a">
          <JokiStepperTrigger data-testid="stepper-trigger-a">Step A</JokiStepperTrigger>
        </JokiStepperItem>
        <JokiStepperItem value="b">
          <JokiStepperTrigger data-testid="stepper-trigger-b">Step B</JokiStepperTrigger>
        </JokiStepperItem>
        <JokiStepperItem value="c">
          <JokiStepperTrigger data-testid="stepper-trigger-c">Step C</JokiStepperTrigger>
        </JokiStepperItem>
      </JokiStepperList>
    </JokiStepper>

    <JokiPagination :default-page="1" :page-count="5" :controller="props.paginationController">
      <JokiPaginationList>
        <JokiPaginationLink :page="1">1</JokiPaginationLink>
        <JokiPaginationLink :page="5">5</JokiPaginationLink>
      </JokiPaginationList>
    </JokiPagination>

    <JokiScrollArea :controller="props.scrollAreaController" style="width: 120px; height: 80px">
      <JokiScrollAreaViewport data-testid="scroll-viewport" style="width: 120px; height: 80px; overflow: auto">
        <JokiScrollAreaContent style="height: 400px">Scrollable content</JokiScrollAreaContent>
      </JokiScrollAreaViewport>
    </JokiScrollArea>

    <JokiPasswordInput default-value="init" :controller="props.passwordController">
      <JokiPasswordInputControl data-testid="password-control" />
      <JokiPasswordInputToggle>Toggle</JokiPasswordInputToggle>
    </JokiPasswordInput>

    <JokiFileInput multiple :controller="props.fileController">
      <JokiFileInputTrigger data-testid="file-trigger">Upload</JokiFileInputTrigger>
    </JokiFileInput>

    <JokiListbox :multiple="true" :controller="props.listboxController">
      <JokiListboxOption value="one" data-testid="listbox-opt-one">One</JokiListboxOption>
      <JokiListboxOption value="two" data-testid="listbox-opt-two">Two</JokiListboxOption>
    </JokiListbox>

    <JokiSelect ref="selectRef" :items="selectItems">
      <JokiSelectTrigger data-testid="select-trigger">Pick</JokiSelectTrigger>
      <JokiSelectContent>
        <JokiSelectList>
          <JokiSelectOption v-for="(item, index) in selectItems" :key="item.value" :index="index">
            {{ item.label }}
          </JokiSelectOption>
        </JokiSelectList>
      </JokiSelectContent>
    </JokiSelect>

    <JokiTabs ref="tabsRef" default-value="two">
      <JokiTabsList>
        <JokiTabsTab value="one" data-testid="tab-one">One</JokiTabsTab>
        <JokiTabsTab value="two" data-testid="tab-two">Two</JokiTabsTab>
      </JokiTabsList>
      <JokiTabsPanel value="one">Panel One</JokiTabsPanel>
      <JokiTabsPanel value="two">Panel Two</JokiTabsPanel>
    </JokiTabs>

    <JokiAccordion ref="accordionRef" :disabled="props.accordionDisabled">
      <JokiAccordionItem value="first" :disabled="props.accordionFirstDisabled">
        <JokiAccordionTrigger data-testid="acc-trigger-first">First</JokiAccordionTrigger>
        <JokiAccordionPanel>
          <details open>
            <summary data-testid="nested-summary">Nested summary</summary>
            Nested body
          </details>
        </JokiAccordionPanel>
      </JokiAccordionItem>
      <JokiAccordionItem value="second" :disabled="props.accordionSecondDisabled">
        <JokiAccordionTrigger data-testid="acc-trigger-second">Second</JokiAccordionTrigger>
        <JokiAccordionPanel>Second Panel</JokiAccordionPanel>
      </JokiAccordionItem>
    </JokiAccordion>

    <JokiTree ref="treeRef" :items="treeItems" default-value="docs" />

    <JokiCommand ref="commandRef" :items="commandItems">
      <JokiCommandInput data-testid="command-input" />
      <JokiCommandList>
        <JokiCommandItem v-for="(item, index) in commandItems" :key="item.label" :index="index">
          {{ item.label }}
        </JokiCommandItem>
      </JokiCommandList>
    </JokiCommand>

    <button type="button" data-testid="focus-select" @click="selectRef?.focus()">Focus Select</button>
    <button type="button" data-testid="focus-tabs" @click="tabsRef?.focus()">Focus Tabs</button>
    <button type="button" data-testid="focus-accordion" @click="accordionRef?.focus()">Focus Accordion</button>
    <button type="button" data-testid="focus-tree" @click="treeRef?.focus()">Focus Tree</button>
    <button type="button" data-testid="focus-command" @click="commandRef?.focus()">Focus Command</button>
  </div>
</template>
