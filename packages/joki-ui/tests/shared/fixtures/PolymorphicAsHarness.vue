<script setup lang="ts">
import { ref } from "vue";
import DivComponentStub from "./DivComponentStub.vue";
import RouterLinkStub from "./RouterLinkStub.vue";
import JokiAlertDialog from "../../../src/alert-dialog/JokiAlertDialog.vue";
import JokiAlertDialogClose from "../../../src/alert-dialog/JokiAlertDialogClose.vue";
import JokiAlertDialogContent from "../../../src/alert-dialog/JokiAlertDialogContent.vue";
import JokiAlertDialogTitle from "../../../src/alert-dialog/JokiAlertDialogTitle.vue";
import JokiAlertDialogTrigger from "../../../src/alert-dialog/JokiAlertDialogTrigger.vue";
import JokiAutocomplete from "../../../src/autocomplete/JokiAutocomplete.vue";
import JokiAutocompleteClear from "../../../src/autocomplete/JokiAutocompleteClear.vue";
import JokiAutocompleteContent from "../../../src/autocomplete/JokiAutocompleteContent.vue";
import JokiAutocompleteInput from "../../../src/autocomplete/JokiAutocompleteInput.vue";
import JokiAutocompleteItem from "../../../src/autocomplete/JokiAutocompleteItem.vue";
import JokiAutocompleteList from "../../../src/autocomplete/JokiAutocompleteList.vue";
import JokiAutocompleteTrigger from "../../../src/autocomplete/JokiAutocompleteTrigger.vue";
import JokiButton from "../../../src/button/JokiButton.vue";
import JokiCalendar from "../../../src/calendar/JokiCalendar.vue";
import JokiCalendarNext from "../../../src/calendar/JokiCalendarNext.vue";
import JokiColorPicker from "../../../src/color-picker/JokiColorPicker.vue";
import JokiColorPickerSwatches from "../../../src/color-picker/JokiColorPickerSwatches.vue";
import JokiColorPickerSwatchItem from "../../../src/color-picker/JokiColorPickerSwatchItem.vue";
import JokiCombobox from "../../../src/combobox/JokiCombobox.vue";
import JokiComboboxClear from "../../../src/combobox/JokiComboboxClear.vue";
import JokiComboboxContent from "../../../src/combobox/JokiComboboxContent.vue";
import JokiComboboxInput from "../../../src/combobox/JokiComboboxInput.vue";
import JokiComboboxList from "../../../src/combobox/JokiComboboxList.vue";
import JokiComboboxOption from "../../../src/combobox/JokiComboboxOption.vue";
import JokiComboboxTrigger from "../../../src/combobox/JokiComboboxTrigger.vue";
import JokiCommand from "../../../src/command/JokiCommand.vue";
import JokiCommandInput from "../../../src/command/JokiCommandInput.vue";
import JokiCommandItem from "../../../src/command/JokiCommandItem.vue";
import JokiCommandList from "../../../src/command/JokiCommandList.vue";
import JokiDialog from "../../../src/dialog/JokiDialog.vue";
import JokiDialogClose from "../../../src/dialog/JokiDialogClose.vue";
import JokiDialogContent from "../../../src/dialog/JokiDialogContent.vue";
import JokiDialogTitle from "../../../src/dialog/JokiDialogTitle.vue";
import JokiDialogTrigger from "../../../src/dialog/JokiDialogTrigger.vue";
import JokiListbox from "../../../src/listbox/JokiListbox.vue";
import JokiListboxOption from "../../../src/listbox/JokiListboxOption.vue";
import JokiPagination from "../../../src/pagination/JokiPagination.vue";
import JokiPaginationItem from "../../../src/pagination/JokiPaginationItem.vue";
import JokiPaginationLink from "../../../src/pagination/JokiPaginationLink.vue";
import JokiPaginationList from "../../../src/pagination/JokiPaginationList.vue";
import JokiPopover from "../../../src/popover/JokiPopover.vue";
import JokiPopoverContent from "../../../src/popover/JokiPopoverContent.vue";
import JokiPopoverTrigger from "../../../src/popover/JokiPopoverTrigger.vue";
import JokiSelect from "../../../src/select/JokiSelect.vue";
import JokiSelectContent from "../../../src/select/JokiSelectContent.vue";
import JokiSelectList from "../../../src/select/JokiSelectList.vue";
import JokiSelectOption from "../../../src/select/JokiSelectOption.vue";
import JokiSelectTrigger from "../../../src/select/JokiSelectTrigger.vue";

const props = withDefaults(
  defineProps<{
    readonly disabled?: boolean | undefined;
  }>(),
  { disabled: false },
);

const ITEMS: readonly { readonly value: string; readonly label: string }[] = [
  { value: "alpha", label: "Alpha" },
  { value: "beta", label: "Beta" },
];

const dialogOpen = ref(false);
const alertOpen = ref(false);
const popoverOpen = ref(false);
const customDialogOpen = ref(false);
const autoValue = ref("Alpha");
const comboValue = ref<string | null>("alpha");
const buttonClicks = ref(0);
const page = ref(1);
</script>

<template>
  <div>
    <JokiDialog v-model:open="dialogOpen">
      <JokiDialogTrigger as="div" data-testid="dialog-div-trigger">Open div dialog</JokiDialogTrigger>
      <JokiDialogContent>
        <JokiDialogTitle>Div Dialog</JokiDialogTitle>
        <JokiDialogClose as="div" data-testid="dialog-div-close">Close div dialog</JokiDialogClose>
      </JokiDialogContent>
    </JokiDialog>

    <JokiAlertDialog v-model:open="alertOpen">
      <JokiAlertDialogTrigger as="div" data-testid="alert-div-trigger">Open div alert</JokiAlertDialogTrigger>
      <JokiAlertDialogContent>
        <JokiAlertDialogTitle>Div Alert</JokiAlertDialogTitle>
        <JokiAlertDialogClose as="div" data-testid="alert-div-close">Close div alert</JokiAlertDialogClose>
      </JokiAlertDialogContent>
    </JokiAlertDialog>

    <JokiPopover v-model:open="popoverOpen">
      <JokiPopoverTrigger as="div" data-testid="popover-div-trigger">Toggle div popover</JokiPopoverTrigger>
      <JokiPopoverContent aria-label="Div popover">Popover body</JokiPopoverContent>
    </JokiPopover>

    <JokiAutocomplete v-model="autoValue" :items="ITEMS" :disabled="props.disabled">
      <JokiAutocompleteInput aria-label="Auto input" />
      <JokiAutocompleteTrigger as="div" data-testid="auto-div-trigger">Toggle auto</JokiAutocompleteTrigger>
      <JokiAutocompleteClear as="div" data-testid="auto-div-clear">Clear auto</JokiAutocompleteClear>
      <JokiAutocompleteContent>
        <JokiAutocompleteList aria-label="Auto list">
          <JokiAutocompleteItem
            v-for="(item, index) in ITEMS"
            :key="item.value"
            :index="index"
            :data-testid="`auto-opt-${index}`"
          >
            {{ item.label }}
          </JokiAutocompleteItem>
        </JokiAutocompleteList>
      </JokiAutocompleteContent>
    </JokiAutocomplete>

    <JokiCombobox v-model="comboValue" :items="ITEMS" :disabled="props.disabled">
      <JokiComboboxInput aria-label="Combo input" />
      <JokiComboboxTrigger as="div" data-testid="combo-div-trigger">Toggle combo</JokiComboboxTrigger>
      <JokiComboboxClear as="div" data-testid="combo-div-clear">Clear combo</JokiComboboxClear>
      <JokiComboboxContent>
        <JokiComboboxList aria-label="Combo list">
          <JokiComboboxOption
            v-for="(item, index) in ITEMS"
            :key="item.value"
            :index="index"
            :data-testid="`combo-opt-${index}`"
          >
            {{ item.label }}
          </JokiComboboxOption>
        </JokiComboboxList>
      </JokiComboboxContent>
    </JokiCombobox>

    <JokiSelect :items="ITEMS">
      <JokiSelectTrigger data-testid="select-trigger">Pick</JokiSelectTrigger>
      <JokiSelectContent>
        <JokiSelectList aria-label="Select list">
          <JokiSelectOption :index="0" data-testid="select-opt-default">Alpha</JokiSelectOption>
          <JokiSelectOption :index="1" as="li" data-testid="select-opt-li">Beta</JokiSelectOption>
        </JokiSelectList>
      </JokiSelectContent>
    </JokiSelect>

    <JokiListbox aria-label="Plain listbox">
      <JokiListboxOption value="one" data-testid="listbox-opt-default">One</JokiListboxOption>
    </JokiListbox>

    <JokiCommand :items="ITEMS">
      <JokiCommandInput aria-label="Cmd input" />
      <JokiCommandList aria-label="Cmd list">
        <JokiCommandItem :index="0" data-testid="command-opt-default">Alpha</JokiCommandItem>
      </JokiCommandList>
    </JokiCommand>

    <JokiColorPicker aria-label="Swatch picker" default-value="#ef4444">
      <JokiColorPickerSwatches aria-label="Swatches">
        <JokiColorPickerSwatchItem
          value="#ef4444"
          data-testid="swatch-opt-default"
          style="width: 16px; height: 16px"
        />
      </JokiColorPickerSwatches>
    </JokiColorPicker>

    <JokiButton :as="RouterLinkStub" to="/pricing" data-testid="router-button" @click.prevent="buttonClicks++">
      Go pricing
    </JokiButton>
    <output data-testid="button-clicks">{{ buttonClicks }}</output>

    <JokiDialog v-model:open="customDialogOpen">
      <JokiDialogTrigger :as="DivComponentStub" data-testid="custom-dialog-trigger">Custom trigger</JokiDialogTrigger>
      <JokiDialogContent>
        <JokiDialogTitle>Custom Dialog</JokiDialogTitle>
      </JokiDialogContent>
    </JokiDialog>

    <JokiCalendar default-month="2026-10">
      <JokiCalendarNext :as="DivComponentStub" data-testid="custom-cal-next">Next</JokiCalendarNext>
    </JokiCalendar>

    <JokiPagination v-model:page="page" :as="DivComponentStub" :page-count="3" data-testid="custom-pagination">
      <JokiPaginationList>
        <JokiPaginationItem :as="DivComponentStub" data-testid="custom-pagination-item">
          <JokiPaginationLink :as="RouterLinkStub" :page="2" to="/page/2" data-testid="router-page-link">
            2
          </JokiPaginationLink>
        </JokiPaginationItem>
      </JokiPaginationList>
    </JokiPagination>

    <output data-testid="auto-value">{{ autoValue }}</output>
    <output data-testid="combo-value">{{ comboValue ?? "null" }}</output>
  </div>
</template>
