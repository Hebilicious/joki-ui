<script setup lang="ts">
import JokiAlertDialog from "../../../src/alert-dialog/JokiAlertDialog.vue";
import JokiAlertDialogClose from "../../../src/alert-dialog/JokiAlertDialogClose.vue";
import JokiAlertDialogContent from "../../../src/alert-dialog/JokiAlertDialogContent.vue";
import JokiAlertDialogTrigger from "../../../src/alert-dialog/JokiAlertDialogTrigger.vue";
import JokiAutocomplete from "../../../src/autocomplete/JokiAutocomplete.vue";
import JokiAutocompleteContent from "../../../src/autocomplete/JokiAutocompleteContent.vue";
import JokiAutocompleteInput from "../../../src/autocomplete/JokiAutocompleteInput.vue";
import JokiAutocompleteItem from "../../../src/autocomplete/JokiAutocompleteItem.vue";
import JokiAutocompleteList from "../../../src/autocomplete/JokiAutocompleteList.vue";
import JokiAutocompleteTrigger from "../../../src/autocomplete/JokiAutocompleteTrigger.vue";
import JokiCombobox from "../../../src/combobox/JokiCombobox.vue";
import JokiComboboxContent from "../../../src/combobox/JokiComboboxContent.vue";
import JokiComboboxInput from "../../../src/combobox/JokiComboboxInput.vue";
import JokiComboboxList from "../../../src/combobox/JokiComboboxList.vue";
import JokiComboboxOption from "../../../src/combobox/JokiComboboxOption.vue";
import JokiComboboxTrigger from "../../../src/combobox/JokiComboboxTrigger.vue";
import JokiDatePicker from "../../../src/date-picker/JokiDatePicker.vue";
import JokiDatePickerContent from "../../../src/date-picker/JokiDatePickerContent.vue";
import JokiDatePickerTrigger from "../../../src/date-picker/JokiDatePickerTrigger.vue";
import JokiDialog from "../../../src/dialog/JokiDialog.vue";
import JokiDialogContent from "../../../src/dialog/JokiDialogContent.vue";
import JokiDialogTrigger from "../../../src/dialog/JokiDialogTrigger.vue";
import JokiHoverCard from "../../../src/hover-card/JokiHoverCard.vue";
import JokiHoverCardContent from "../../../src/hover-card/JokiHoverCardContent.vue";
import JokiHoverCardTrigger from "../../../src/hover-card/JokiHoverCardTrigger.vue";
import JokiMenu from "../../../src/menu/JokiMenu.vue";
import JokiMenuContent from "../../../src/menu/JokiMenuContent.vue";
import JokiMenuItem from "../../../src/menu/JokiMenuItem.vue";
import JokiMenuTrigger from "../../../src/menu/JokiMenuTrigger.vue";
import JokiPopover from "../../../src/popover/JokiPopover.vue";
import JokiPopoverContent from "../../../src/popover/JokiPopoverContent.vue";
import JokiPopoverTrigger from "../../../src/popover/JokiPopoverTrigger.vue";
import JokiSelect from "../../../src/select/JokiSelect.vue";
import JokiSelectContent from "../../../src/select/JokiSelectContent.vue";
import JokiSelectList from "../../../src/select/JokiSelectList.vue";
import JokiSelectOption from "../../../src/select/JokiSelectOption.vue";
import JokiSelectTrigger from "../../../src/select/JokiSelectTrigger.vue";
import JokiTriggerMenu from "../../../src/trigger-menu/JokiTriggerMenu.vue";
import JokiTriggerMenuContent from "../../../src/trigger-menu/JokiTriggerMenuContent.vue";
import JokiTriggerMenuInput from "../../../src/trigger-menu/JokiTriggerMenuInput.vue";
import JokiTriggerMenuItem from "../../../src/trigger-menu/JokiTriggerMenuItem.vue";

export type OverlayFamily =
  | "dialog"
  | "alert-dialog"
  | "popover"
  | "menu"
  | "select"
  | "combobox"
  | "autocomplete"
  | "hover-card"
  | "date-picker"
  | "trigger-menu";

const props = withDefaults(
  defineProps<{
    readonly family: OverlayFamily;
    readonly panelId?: string | undefined;
    readonly animated?: boolean;
    readonly strategy?: "script" | "css";
  }>(),
  { panelId: undefined, animated: false, strategy: "script" },
);

const items = [
  { value: "alpha", label: "Alpha" },
  { value: "beta", label: "Beta" },
] as const;

const triggers = [{ char: "@", items }] as const;
</script>

<template>
  <div :class="props.animated ? 'overlay-presence-animated' : ''">
    <JokiDialog v-if="props.family === 'dialog'">
      <JokiDialogTrigger>Open</JokiDialogTrigger>
      <JokiDialogContent :id="props.panelId" class="overlay-presence-panel" aria-label="Dialog">
        <button type="button">Inside</button>
      </JokiDialogContent>
    </JokiDialog>

    <JokiAlertDialog v-else-if="props.family === 'alert-dialog'">
      <JokiAlertDialogTrigger>Open</JokiAlertDialogTrigger>
      <JokiAlertDialogContent :id="props.panelId" class="overlay-presence-panel" aria-label="Alert">
        <JokiAlertDialogClose>Cancel</JokiAlertDialogClose>
      </JokiAlertDialogContent>
    </JokiAlertDialog>

    <JokiPopover
      v-else-if="props.family === 'popover'"
      :placement="{ side: 'bottom', align: 'start', offset: 6, strategy: props.strategy }"
    >
      <JokiPopoverTrigger>Open</JokiPopoverTrigger>
      <JokiPopoverContent :id="props.panelId" class="overlay-presence-panel" aria-label="Popover">
        <button type="button">Inside</button>
      </JokiPopoverContent>
    </JokiPopover>

    <JokiMenu v-else-if="props.family === 'menu'">
      <JokiMenuTrigger>Open</JokiMenuTrigger>
      <JokiMenuContent :id="props.panelId" class="overlay-presence-panel">
        <JokiMenuItem>Rename</JokiMenuItem>
      </JokiMenuContent>
    </JokiMenu>

    <JokiSelect v-else-if="props.family === 'select'" :items="items">
      <JokiSelectTrigger>Open</JokiSelectTrigger>
      <JokiSelectContent :id="props.panelId" class="overlay-presence-panel">
        <JokiSelectList>
          <JokiSelectOption v-for="(item, index) in items" :key="item.value" :index="index">
            {{ item.label }}
          </JokiSelectOption>
        </JokiSelectList>
      </JokiSelectContent>
    </JokiSelect>

    <JokiCombobox v-else-if="props.family === 'combobox'" :items="items">
      <JokiComboboxInput aria-label="Filter" />
      <JokiComboboxTrigger>Open</JokiComboboxTrigger>
      <JokiComboboxContent :id="props.panelId" class="overlay-presence-panel">
        <JokiComboboxList>
          <JokiComboboxOption v-for="(item, index) in items" :key="item.value" :index="index">
            {{ item.label }}
          </JokiComboboxOption>
        </JokiComboboxList>
      </JokiComboboxContent>
    </JokiCombobox>

    <JokiAutocomplete v-else-if="props.family === 'autocomplete'" :items="items">
      <JokiAutocompleteInput aria-label="Search" />
      <JokiAutocompleteTrigger>Open</JokiAutocompleteTrigger>
      <JokiAutocompleteContent :id="props.panelId" class="overlay-presence-panel">
        <JokiAutocompleteList>
          <JokiAutocompleteItem v-for="(item, index) in items" :key="item.value" :index="index">
            {{ item.label }}
          </JokiAutocompleteItem>
        </JokiAutocompleteList>
      </JokiAutocompleteContent>
    </JokiAutocomplete>

    <JokiHoverCard v-else-if="props.family === 'hover-card'" :open-delay="0" :close-delay="0" :default-open="true">
      <JokiHoverCardTrigger href="#preview">Open</JokiHoverCardTrigger>
      <JokiHoverCardContent :id="props.panelId" class="overlay-presence-panel" aria-label="Preview">
        <p>Card body</p>
      </JokiHoverCardContent>
    </JokiHoverCard>

    <JokiDatePicker v-else-if="props.family === 'date-picker'">
      <JokiDatePickerTrigger>Open</JokiDatePickerTrigger>
      <JokiDatePickerContent :id="props.panelId" class="overlay-presence-panel" />
    </JokiDatePicker>

    <JokiTriggerMenu v-else-if="props.family === 'trigger-menu'" :triggers="triggers">
      <JokiTriggerMenuInput aria-label="Editor" />
      <JokiTriggerMenuContent :id="props.panelId" class="overlay-presence-panel">
        <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
          {{ item.label }}
        </JokiTriggerMenuItem>
      </JokiTriggerMenuContent>
    </JokiTriggerMenu>
  </div>
</template>

<style>
@keyframes joki-overlay-presence-exit {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}

.overlay-presence-animated .overlay-presence-panel[data-state="closed"] {
  animation: joki-overlay-presence-exit 5000ms linear forwards;
}
</style>
