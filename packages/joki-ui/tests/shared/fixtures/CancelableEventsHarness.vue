<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import {
  JokiAccordion,
  JokiAccordionItem,
  JokiAccordionPanel,
  JokiAccordionTrigger,
  JokiAlertDialog,
  JokiAlertDialogContent,
  JokiAlertDialogTitle,
  JokiAlertDialogTrigger,
  JokiAutocomplete,
  JokiAutocompleteContent,
  JokiAutocompleteInput,
  JokiAutocompleteItem,
  JokiAutocompleteList,
  JokiAutocompleteTrigger,
  JokiCheckbox,
  JokiCheckboxGroup,
  JokiCollapsible,
  JokiCollapsiblePanel,
  JokiCollapsibleTrigger,
  JokiCombobox,
  JokiComboboxContent,
  JokiComboboxInput,
  JokiComboboxList,
  JokiComboboxOption,
  JokiComboboxTrigger,
  JokiDialog,
  JokiDialogContent,
  JokiDialogTitle,
  JokiDialogTrigger,
  JokiDrawer,
  JokiDrawerContent,
  JokiDrawerTitle,
  JokiDrawerTrigger,
  JokiHoverCard,
  JokiHoverCardContent,
  JokiHoverCardTrigger,
  JokiMenu,
  JokiMenuContent,
  JokiMenuItem,
  JokiMenuTrigger,
  JokiPopover,
  JokiPopoverContent,
  JokiPopoverTrigger,
  JokiRadio,
  JokiRadioGroup,
  JokiSegmentedControl,
  JokiSegmentedControlItem,
  JokiSelect,
  JokiSelectContent,
  JokiSelectList,
  JokiSelectOption,
  JokiSelectTrigger,
  JokiSwitch,
  JokiTabs,
  JokiTabsList,
  JokiTabsPanel,
  JokiTabsTab,
  JokiTextarea,
  JokiToggle,
  JokiToggleGroup,
  JokiTooltip,
  JokiTooltipContent,
  JokiTooltipTrigger,
  JokiTree,
  type CancelableChangeDetails,
  type CheckedState,
  type TreeItemData,
} from "../../../src/index.js";
import DivComponentStub from "./DivComponentStub.vue";

const props = withDefaults(
  defineProps<{
    readonly cancel?: boolean | undefined;
    readonly cancelValue?: boolean | undefined;
    readonly cancelAutoClose?: boolean | undefined;
  }>(),
  { cancel: false, cancelValue: false, cancelAutoClose: false },
);

const log = ref<string[]>([]);

function handleBefore(name: string, next: unknown, details: CancelableChangeDetails): void {
  log.value.push(`${name}:before:${JSON.stringify(next)}`);
  if (
    props.cancel ||
    (props.cancelValue && name.endsWith("-val")) ||
    (props.cancelAutoClose && name === "auto-open" && next === false)
  ) {
    details.cancel();
  }
}

function handleAutoSubmit(value: string, details: { readonly event?: Event | undefined }): void {
  log.value.push(`auto:submit:${JSON.stringify(value)}`);
  details.event?.preventDefault();
}

function handleAutoFormSubmit(): void {
  log.value.push("auto:form-submit");
}

function handleUpdate(name: string, next: unknown): void {
  log.value.push(`${name}:update:${JSON.stringify(next)}`);
}

const ITEMS: readonly { readonly value: string; readonly label: string }[] = [
  { value: "alpha", label: "Alpha" },
  { value: "beta", label: "Beta" },
];

const TREE_ITEMS: readonly TreeItemData[] = [
  {
    value: "src",
    label: "src",
    children: [{ value: "index", label: "index.ts" }],
  },
];

const collapsibleTriggerRef = useTemplateRef("collapsibleTriggerRef");
const accordionTriggerRef = useTemplateRef("accordionTriggerRef");
const comboboxTriggerRef = useTemplateRef("comboboxTriggerRef");
const autocompleteTriggerRef = useTemplateRef("autocompleteTriggerRef");
</script>

<template>
  <div>
    <JokiDialog
      @open-change="(v, d) => handleBefore('dialog', v, d)"
      @update:open="(v) => handleUpdate('dialog', v)"
    >
      <JokiDialogTrigger data-testid="dialog-trigger">Dialog</JokiDialogTrigger>
      <JokiDialogContent>
        <JokiDialogTitle>Dialog title</JokiDialogTitle>
      </JokiDialogContent>
    </JokiDialog>

    <JokiAlertDialog
      @open-change="(v, d) => handleBefore('alert', v, d)"
      @update:open="(v) => handleUpdate('alert', v)"
    >
      <JokiAlertDialogTrigger data-testid="alert-trigger">Alert</JokiAlertDialogTrigger>
      <JokiAlertDialogContent>
        <JokiAlertDialogTitle>Alert title</JokiAlertDialogTitle>
      </JokiAlertDialogContent>
    </JokiAlertDialog>

    <JokiDrawer
      @open-change="(v, d) => handleBefore('drawer', v, d)"
      @update:open="(v) => handleUpdate('drawer', v)"
    >
      <JokiDrawerTrigger data-testid="drawer-trigger">Drawer</JokiDrawerTrigger>
      <JokiDrawerContent>
        <JokiDrawerTitle>Drawer title</JokiDrawerTitle>
      </JokiDrawerContent>
    </JokiDrawer>

    <JokiPopover
      @open-change="(v, d) => handleBefore('popover', v, d)"
      @update:open="(v) => handleUpdate('popover', v)"
    >
      <JokiPopoverTrigger data-testid="popover-trigger">Popover</JokiPopoverTrigger>
      <JokiPopoverContent aria-label="Popover panel">Body</JokiPopoverContent>
    </JokiPopover>

    <JokiMenu
      @open-change="(v, d) => handleBefore('menu', v, d)"
      @update:open="(v) => handleUpdate('menu', v)"
    >
      <JokiMenuTrigger data-testid="menu-trigger">Menu</JokiMenuTrigger>
      <JokiMenuContent aria-label="Menu panel">
        <JokiMenuItem>Item</JokiMenuItem>
      </JokiMenuContent>
    </JokiMenu>

    <JokiTooltip
      :open-delay="0"
      :focus-delay="0"
      @open-change="(v, d) => handleBefore('tooltip', v, d)"
      @update:open="(v) => handleUpdate('tooltip', v)"
    >
      <JokiTooltipTrigger data-testid="tooltip-trigger">Tip</JokiTooltipTrigger>
      <JokiTooltipContent>Tip body</JokiTooltipContent>
    </JokiTooltip>

    <JokiHoverCard
      :open-delay="0"
      @open-change="(v, d) => handleBefore('hovercard', v, d)"
      @update:open="(v) => handleUpdate('hovercard', v)"
    >
      <JokiHoverCardTrigger href="#card" data-testid="hovercard-trigger">Card</JokiHoverCardTrigger>
      <JokiHoverCardContent aria-label="Hover card panel">Card body</JokiHoverCardContent>
    </JokiHoverCard>

    <JokiSelect
      :items="ITEMS"
      @open-change="(v, d) => handleBefore('select-open', v, d)"
      @value-change="(v, d) => handleBefore('select-val', v, d)"
      @update:model-value="(v) => handleUpdate('select-val', v)"
    >
      <JokiSelectTrigger data-testid="select-trigger">Select</JokiSelectTrigger>
      <JokiSelectContent>
        <JokiSelectList aria-label="Select list">
          <JokiSelectOption v-for="(item, i) in ITEMS" :key="item.value" :index="i" :data-testid="`select-opt-${i}`">
            {{ item.label }}
          </JokiSelectOption>
        </JokiSelectList>
      </JokiSelectContent>
    </JokiSelect>

    <JokiCombobox
      :items="ITEMS"
      @open-change="(v, d) => handleBefore('combo-open', v, d)"
      @value-change="(v, d) => handleBefore('combo-val', v, d)"
      @update:model-value="(v) => handleUpdate('combo-val', v)"
    >
      <JokiComboboxInput aria-label="Combo input" data-testid="combo-input" />
      <JokiComboboxTrigger ref="comboboxTriggerRef" data-testid="combo-trigger">Toggle</JokiComboboxTrigger>
      <JokiComboboxContent>
        <JokiComboboxList aria-label="Combo list">
          <JokiComboboxOption v-for="(item, i) in ITEMS" :key="item.value" :index="i" :data-testid="`combo-opt-${i}`">
            {{ item.label }}
          </JokiComboboxOption>
        </JokiComboboxList>
      </JokiComboboxContent>
    </JokiCombobox>

    <form @submit.prevent="handleAutoFormSubmit">
      <JokiAutocomplete
        :items="ITEMS"
        @open-change="(v, d) => handleBefore('auto-open', v, d)"
        @submit="handleAutoSubmit"
      >
        <JokiAutocompleteInput aria-label="Auto input" data-testid="auto-input" />
        <JokiAutocompleteTrigger ref="autocompleteTriggerRef" :as="DivComponentStub" data-testid="auto-trigger">
          Toggle
        </JokiAutocompleteTrigger>
        <JokiAutocompleteContent>
          <JokiAutocompleteList aria-label="Auto list">
            <JokiAutocompleteItem v-for="(item, i) in ITEMS" :key="item.value" :index="i">
              {{ item.label }}
            </JokiAutocompleteItem>
          </JokiAutocompleteList>
        </JokiAutocompleteContent>
      </JokiAutocomplete>
    </form>

    <JokiTabs
      default-value="one"
      @value-change="(v, d) => handleBefore('tabs', v, d)"
      @update:model-value="(v) => handleUpdate('tabs', v)"
    >
      <JokiTabsList aria-label="Tabs">
        <JokiTabsTab value="one" data-testid="tab-one">One</JokiTabsTab>
        <JokiTabsTab value="two" data-testid="tab-two">Two</JokiTabsTab>
      </JokiTabsList>
      <JokiTabsPanel value="one">Panel 1</JokiTabsPanel>
      <JokiTabsPanel value="two">Panel 2</JokiTabsPanel>
    </JokiTabs>

    <JokiCollapsible
      @open-change="(v, d) => handleBefore('collapsible', v, d)"
      @update:open="(v) => handleUpdate('collapsible', v)"
    >
      <JokiCollapsibleTrigger ref="collapsibleTriggerRef" data-testid="collapsible-trigger">
        Collapsible
      </JokiCollapsibleTrigger>
      <JokiCollapsiblePanel>Details body</JokiCollapsiblePanel>
    </JokiCollapsible>

    <JokiAccordion
      @value-change="(v, d) => handleBefore('accordion', v, d)"
      @update:model-value="(v) => handleUpdate('accordion', v)"
    >
      <JokiAccordionItem value="a">
        <JokiAccordionTrigger ref="accordionTriggerRef" data-testid="accordion-trigger">
          Section A
        </JokiAccordionTrigger>
        <JokiAccordionPanel>Section A body</JokiAccordionPanel>
      </JokiAccordionItem>
    </JokiAccordion>

    <JokiCheckbox
      data-testid="checkbox"
      @value-change="(v: CheckedState, d) => handleBefore('checkbox', v, d)"
      @update:model-value="(v: CheckedState) => handleUpdate('checkbox', v)"
    >
      Accept
    </JokiCheckbox>

    <JokiCheckboxGroup
      aria-label="Choices"
      @value-change="(v, d) => handleBefore('checkbox-group', v, d)"
      @update:model-value="(v) => handleUpdate('checkbox-group', v)"
    >
      <JokiCheckbox value="a" data-testid="cbg-a">A</JokiCheckbox>
    </JokiCheckboxGroup>

    <JokiRadioGroup
      aria-label="Plan"
      @value-change="(v, d) => handleBefore('radio', v, d)"
      @update:model-value="(v) => handleUpdate('radio', v)"
    >
      <JokiRadio value="pro" data-testid="radio-pro">Pro</JokiRadio>
    </JokiRadioGroup>

    <JokiSwitch
      data-testid="switch"
      @value-change="(v, d) => handleBefore('switch', v, d)"
      @update:model-value="(v) => handleUpdate('switch', v)"
    >
      Wi-Fi
    </JokiSwitch>

    <JokiSegmentedControl
      aria-label="View"
      @value-change="(v, d) => handleBefore('segmented', v, d)"
      @update:model-value="(v) => handleUpdate('segmented', v)"
    >
      <JokiSegmentedControlItem value="grid" data-testid="seg-grid">Grid</JokiSegmentedControlItem>
    </JokiSegmentedControl>

    <JokiToggle
      data-testid="toggle"
      @pressed-change="(v, d) => handleBefore('toggle', v, d)"
      @update:pressed="(v) => handleUpdate('toggle', v)"
    >
      Bold
    </JokiToggle>

    <JokiToggleGroup
      aria-label="Format"
      @value-change="(v, d) => handleBefore('toggle-group', v, d)"
      @update:model-value="(v) => handleUpdate('toggle-group', v)"
    >
      <JokiToggle value="italic" data-testid="tg-italic">Italic</JokiToggle>
    </JokiToggleGroup>

    <JokiTextarea
      aria-label="Bio"
      default-value="hi"
      data-testid="textarea"
      @value-change="(v, d) => handleBefore('textarea', v, d)"
      @update:model-value="(v) => handleUpdate('textarea', v)"
    />

    <JokiTree
      aria-label="Files"
      :items="TREE_ITEMS"
      @value-change="(v, d) => handleBefore('tree-val', v, d)"
      @update:model-value="(v) => handleUpdate('tree-val', v)"
      @expanded-change="(v, d) => handleBefore('tree-exp', v, d)"
      @update:expanded="(v) => handleUpdate('tree-exp', v)"
    />

    <button type="button" data-testid="btn-focus-collapsible" @click="collapsibleTriggerRef?.focus()">Focus collapsible</button>
    <button type="button" data-testid="btn-focus-accordion" @click="accordionTriggerRef?.focus()">Focus accordion</button>
    <button type="button" data-testid="btn-focus-combobox" @click="comboboxTriggerRef?.focus()">Focus combobox</button>
    <button type="button" data-testid="btn-focus-autocomplete" @click="autocompleteTriggerRef?.focus()">Focus autocomplete</button>
    <button type="button" data-testid="btn-clear-log" @click="log = []">Clear log</button>
    <output data-testid="event-log">{{ JSON.stringify(log) }}</output>
  </div>
</template>
