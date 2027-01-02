<script setup lang="ts">
import { onMounted, shallowRef } from "vue";
import {
  createToaster,
  type AutocompleteItemData,
  type CommandItemData,
  type SelectItemData,
  type TreeItemData,
  type TriggerDefinition,
} from "joki-ui";
import { fromText } from "joki-ui/token";

const hydrated = shallowRef(false);
onMounted(() => {
  hydrated.value = true;
});

const autocompleteItems: readonly AutocompleteItemData[] = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
];
const selectOptions: readonly SelectItemData<string>[] = [
  { value: "0.2", label: "0.2 (next)" },
  { value: "0.1", label: "0.1" },
];
const commandItems: readonly CommandItemData[] = [
  { value: "open", label: "Open file" },
  { value: "save", label: "Save file" },
];
const treeItems: readonly TreeItemData[] = [
  { value: "src", label: "Source", children: [{ value: "index", label: "index.ts" }] },
  { value: "readme", label: "README.md" },
];
const triggers: readonly TriggerDefinition[] = [
  {
    char: "@",
    items: [
      { value: "ada", label: "Ada" },
      { value: "grace", label: "Grace" },
    ],
  },
];

const selectedVersion = shallowRef<string | null>("0.1");
const comboboxValue = shallowRef<string | null>(null);
const activeTab = shallowRef("one");
const switchChecked = shallowRef(false);
const checkboxChecked = shallowRef(false);
const radioValue = shallowRef("a");
const ratingValue = shallowRef(3);
const sliderValue = shallowRef(40);
const segmentedValue = shallowRef("day");
const stepperValue = shallowRef("step-1");
const listboxValue = shallowRef("item-1");
const togglePressed = shallowRef(false);
const toggleGroupValue = shallowRef("left");
const numberValue = shallowRef<number | null>(5);
const otpValue = shallowRef("");
const passwordValue = shallowRef("");
const textValue = shallowRef("");
const textareaValue = shallowRef("");
const colorValue = shallowRef("#3b82f6");
const calendarValue = shallowRef<string | null>("2026-10-16");
const datePickerValue = shallowRef<string | null>("2026-10-16");
const dateInputValue = shallowRef<string | null>("2026-10-16");
const timeInputValue = shallowRef<string | null>("09:30");
const tokenValue = fromText("Hello [@Ada](user:ada)");
const initialFiles = [new File(["hello"], "notes.txt", { type: "text/plain" })];
const showcaseToaster = createToaster();
showcaseToaster({
  id: "saved",
  title: "Saved",
  description: "All changes stored",
  duration: Number.POSITIVE_INFINITY,
  action: { label: "Undo", onAction: () => {} },
});
</script>

<template>
  <main :data-hydrated="hydrated ? 'true' : undefined">
    <h1>joki-ui Nuxt showcase</h1>

    <JokiAccordion>
      <JokiAccordionItem value="a1">
        <JokiAccordionTrigger>Accordion 1</JokiAccordionTrigger>
        <JokiAccordionPanel>Accordion body</JokiAccordionPanel>
      </JokiAccordionItem>
    </JokiAccordion>

    <JokiAlertDialog>
      <JokiAlertDialogTrigger>Alert</JokiAlertDialogTrigger>
      <JokiAlertDialogContent has-title has-description>
        <JokiAlertDialogTitle>Confirm action</JokiAlertDialogTitle>
        <JokiAlertDialogDescription>Are you sure?</JokiAlertDialogDescription>
        <JokiAlertDialogClose>Cancel</JokiAlertDialogClose>
      </JokiAlertDialogContent>
    </JokiAlertDialog>

    <JokiAutocomplete :items="autocompleteItems">
      <JokiAutocompleteInput aria-label="Fruit" />
      <JokiAutocompleteTrigger aria-label="Toggle fruits" />
      <JokiAutocompleteClear>Clear</JokiAutocompleteClear>
      <JokiAutocompleteContent>
        <JokiAutocompleteList aria-label="Fruits">
          <JokiAutocompleteGroup>
            <JokiAutocompleteGroupLabel>Fruits</JokiAutocompleteGroupLabel>
            <JokiAutocompleteItem v-for="(item, index) in autocompleteItems" :key="item.value" :index="index">
              {{ item.label }}
            </JokiAutocompleteItem>
          </JokiAutocompleteGroup>
          <JokiAutocompleteEmpty>No fruits</JokiAutocompleteEmpty>
        </JokiAutocompleteList>
      </JokiAutocompleteContent>
      <JokiAutocompleteStatus />
    </JokiAutocomplete>

    <JokiAvatar>
      <JokiAvatarImage src="" alt="Ada" />
      <JokiAvatarFallback>AL</JokiAvatarFallback>
    </JokiAvatar>

    <JokiButton>Action button</JokiButton>

    <JokiCalendar v-model="calendarValue" default-month="2026-10" today="2026-10-16" locale="en-US">
      <JokiCalendarPrevious />
      <JokiCalendarHeading />
      <JokiCalendarMonthSelect />
      <JokiCalendarYearSelect />
      <JokiCalendarNext />
      <JokiCalendarGrid>
        <JokiCalendarWeekdays v-slot="{ index }">
          <JokiCalendarWeekday :index="index" />
        </JokiCalendarWeekdays>
        <JokiCalendarWeeks v-slot="{ cell }">
          <JokiCalendarDay :value="cell.date" />
        </JokiCalendarWeeks>
      </JokiCalendarGrid>
    </JokiCalendar>

    <JokiCarousel aria-label="Slides">
      <JokiCarouselPlayToggle aria-label="Play slides">Play</JokiCarouselPlayToggle>
      <JokiCarouselViewport>
        <JokiCarouselContent>
          <JokiCarouselItem>Slide 1</JokiCarouselItem>
          <JokiCarouselItem>Slide 2</JokiCarouselItem>
        </JokiCarouselContent>
      </JokiCarouselViewport>
      <JokiCarouselPrevious aria-label="Previous slide">Prev</JokiCarouselPrevious>
      <JokiCarouselNext aria-label="Next slide">Next</JokiCarouselNext>
      <JokiCarouselIndicatorGroup aria-label="Choose slide">
        <JokiCarouselIndicator aria-label="Slide 1">1</JokiCarouselIndicator>
        <JokiCarouselIndicator aria-label="Slide 2">2</JokiCarouselIndicator>
      </JokiCarouselIndicatorGroup>
    </JokiCarousel>

    <JokiCheckboxGroup>
      <JokiCheckbox v-model="checkboxChecked" aria-label="Accept terms">
        <JokiCheckboxIndicator />
      </JokiCheckbox>
    </JokiCheckboxGroup>

    <JokiCollapsible>
      <JokiCollapsibleTrigger>Collapsible trigger</JokiCollapsibleTrigger>
      <JokiCollapsiblePanel>Collapsible panel</JokiCollapsiblePanel>
    </JokiCollapsible>

    <JokiColorPicker v-model="colorValue">
      <JokiColorPickerArea aria-label="Color area">
        <JokiColorPickerAreaCanvas />
        <JokiColorPickerAreaThumb />
      </JokiColorPickerArea>
      <JokiColorPickerSlider channel="h" aria-label="Hue">
        <JokiColorPickerSliderThumb />
      </JokiColorPickerSlider>
      <JokiColorPickerInput aria-label="Hex color" />
      <JokiColorPickerChannelInput channel="h" aria-label="Hue input" />
      <JokiColorPickerSwatch />
      <JokiColorPickerEyeDropper>Pick</JokiColorPickerEyeDropper>
      <JokiColorPickerSwatches aria-label="Swatches">
        <JokiColorPickerSwatchItem value="#3b82f6">Blue</JokiColorPickerSwatchItem>
      </JokiColorPickerSwatches>
    </JokiColorPicker>

    <JokiCombobox v-model="comboboxValue" :items="selectOptions">
      <JokiComboboxInput aria-label="Version search" />
      <JokiComboboxTrigger aria-label="Toggle versions" />
      <JokiComboboxClear>Clear</JokiComboboxClear>
      <JokiComboboxContent>
        <JokiComboboxList aria-label="Versions">
          <JokiComboboxGroup>
            <JokiComboboxGroupLabel>Releases</JokiComboboxGroupLabel>
            <JokiComboboxOption v-for="(opt, index) in selectOptions" :key="opt.value" :index="index">
              {{ opt.label }}
            </JokiComboboxOption>
          </JokiComboboxGroup>
          <JokiComboboxEmpty>Empty</JokiComboboxEmpty>
        </JokiComboboxList>
      </JokiComboboxContent>
      <JokiComboboxStatus />
    </JokiCombobox>

    <JokiCommand :items="commandItems">
      <JokiCommandInput aria-label="Command" />
      <JokiCommandList aria-label="Commands">
        <JokiCommandPage>
          <JokiCommandGroup>
            <JokiCommandGroupLabel>File</JokiCommandGroupLabel>
            <JokiCommandItem v-for="(item, index) in commandItems" :key="item.value" :index="index">
              {{ item.label }}
            </JokiCommandItem>
          </JokiCommandGroup>
        </JokiCommandPage>
        <JokiCommandEmpty>No commands</JokiCommandEmpty>
      </JokiCommandList>
      <JokiCommandStatus />
    </JokiCommand>

    <JokiDateInput v-model="dateInputValue" locale="en-US" aria-label="Event date">
      <template #default="{ segments }">
        <JokiDateInputSegment v-for="segment in segments" :key="segment.key" :segment="segment" />
      </template>
    </JokiDateInput>

    <JokiDatePicker v-model="datePickerValue" today="2026-10-16" locale="en-US">
      <JokiDatePickerInput aria-label="Due date" />
      <JokiDatePickerTrigger />
      <JokiDatePickerHint />
      <JokiDatePickerClear>Clear</JokiDatePickerClear>
      <JokiDatePickerPreset value="2026-10-16">Today</JokiDatePickerPreset>
      <JokiDatePickerContent />
    </JokiDatePicker>

    <JokiDialog>
      <JokiDialogTrigger data-testid="dialog-trigger">Open Dialog</JokiDialogTrigger>
      <JokiDialogContent data-testid="dialog-content" has-title has-description>
        <JokiDialogTitle>Dialog heading</JokiDialogTitle>
        <JokiDialogDescription>Dialog details</JokiDialogDescription>
        <JokiDialogClose>Close</JokiDialogClose>
      </JokiDialogContent>
    </JokiDialog>

    <JokiDrawer>
      <JokiDrawerTrigger>Open Drawer</JokiDrawerTrigger>
      <JokiDrawerContent has-title has-description>
        <JokiDrawerTitle>Drawer title</JokiDrawerTitle>
        <JokiDrawerDescription>Drawer details</JokiDrawerDescription>
        <JokiDrawerClose>Close</JokiDrawerClose>
      </JokiDrawerContent>
    </JokiDrawer>

    <JokiFieldSet>
      <JokiFieldLegend>Profile</JokiFieldLegend>
      <JokiField name="username">
        <JokiFieldLabel>Username</JokiFieldLabel>
        <JokiFieldControl>
          <JokiInputGroup>
            <JokiInput v-model="textValue" />
            <JokiInputClear>Clear</JokiInputClear>
          </JokiInputGroup>
        </JokiFieldControl>
        <JokiFieldDescription>Your handle</JokiFieldDescription>
        <JokiFieldError />
      </JokiField>
    </JokiFieldSet>

    <JokiFileInput :default-value="initialFiles">
      <JokiFileInputDropzone>Drop files</JokiFileInputDropzone>
      <JokiFileInputTrigger>Browse</JokiFileInputTrigger>
      <JokiFileInputList v-slot="{ value: files }">
        <JokiFileInputItem v-for="file in files" :key="file.name" :file="file">
          {{ file.name }}
          <JokiFileInputItemRemove>Remove</JokiFileInputItemRemove>
        </JokiFileInputItem>
      </JokiFileInputList>
    </JokiFileInput>

    <JokiHoverCard>
      <JokiHoverCardTrigger>Hover me</JokiHoverCardTrigger>
      <JokiHoverCardContent>Preview details</JokiHoverCardContent>
    </JokiHoverCard>

    <JokiLabel for="plain-input">Plain label</JokiLabel>
    <input id="plain-input" type="text" />

    <JokiListbox v-model="listboxValue" aria-label="Items">
      <JokiListboxGroup>
        <JokiListboxGroupLabel>Options</JokiListboxGroupLabel>
        <JokiListboxOption value="item-1">
          Item 1
          <JokiListboxOptionIndicator />
        </JokiListboxOption>
      </JokiListboxGroup>
    </JokiListbox>

    <JokiMenubar aria-label="Main menu">
      <JokiMenu>
        <JokiMenuTrigger>File</JokiMenuTrigger>
        <JokiMenuContent aria-label="File">
          <JokiMenuItem>New</JokiMenuItem>
          <JokiMenuCheckboxItem>Autosave</JokiMenuCheckboxItem>
          <JokiMenuRadioGroup model-value="light">
            <JokiMenuRadioItem value="light">Light</JokiMenuRadioItem>
          </JokiMenuRadioGroup>
        </JokiMenuContent>
      </JokiMenu>
    </JokiMenubar>

    <JokiMeter :value="60" :min="0" :max="100">
      <JokiMeterLabel>Storage</JokiMeterLabel>
      <JokiMeterTrack>
        <JokiMeterIndicator />
      </JokiMeterTrack>
      <JokiMeterValue />
    </JokiMeter>

    <JokiNavigationMenu aria-label="Site nav">
      <JokiNavigationMenuList>
        <JokiNavigationMenuItem value="docs">
          <JokiNavigationMenuTrigger>Docs</JokiNavigationMenuTrigger>
          <JokiNavigationMenuContent>
            <JokiNavigationMenuLink href="#guide">Guide</JokiNavigationMenuLink>
          </JokiNavigationMenuContent>
        </JokiNavigationMenuItem>
      </JokiNavigationMenuList>
      <JokiNavigationMenuIndicator />
      <JokiNavigationMenuViewport />
    </JokiNavigationMenu>

    <JokiNumberInput v-model="numberValue">
      <JokiNumberInputDecrement>-</JokiNumberInputDecrement>
      <JokiNumberInputControl aria-label="Quantity" />
      <JokiNumberInputIncrement>+</JokiNumberInputIncrement>
    </JokiNumberInput>

    <JokiOtpInput v-model="otpValue" :length="4" aria-label="Verification code">
      <JokiOtpInputGroup>
        <JokiOtpInputSlot :index="0" />
        <JokiOtpInputSlot :index="1" />
        <JokiOtpInputSeparator>-</JokiOtpInputSeparator>
        <JokiOtpInputSlot :index="2" />
        <JokiOtpInputSlot :index="3" />
      </JokiOtpInputGroup>
    </JokiOtpInput>

    <JokiPagination :total-pages="10" :default-page="1" aria-label="Pages">
      <JokiPaginationList>
        <JokiPaginationItem><JokiPaginationFirst>First</JokiPaginationFirst></JokiPaginationItem>
        <JokiPaginationItem><JokiPaginationPrevious>Prev</JokiPaginationPrevious></JokiPaginationItem>
        <JokiPaginationItem><JokiPaginationLink :page="1">1</JokiPaginationLink></JokiPaginationItem>
        <JokiPaginationItem><JokiPaginationEllipsis>...</JokiPaginationEllipsis></JokiPaginationItem>
        <JokiPaginationItem><JokiPaginationNext>Next</JokiPaginationNext></JokiPaginationItem>
        <JokiPaginationItem><JokiPaginationLast>Last</JokiPaginationLast></JokiPaginationItem>
      </JokiPaginationList>
    </JokiPagination>

    <JokiPasswordInput v-model="passwordValue">
      <JokiPasswordInputControl aria-label="Password" />
      <JokiPasswordInputToggle>Show</JokiPasswordInputToggle>
    </JokiPasswordInput>

    <JokiPopover>
      <JokiPopoverTrigger data-testid="popover-trigger">Open Popover</JokiPopoverTrigger>
      <JokiPopoverContent data-testid="popover-content" aria-label="Popover details">
        Popover content
      </JokiPopoverContent>
    </JokiPopover>

    <JokiProgress :value="50" :max="100">
      <JokiProgressLabel>Upload</JokiProgressLabel>
      <JokiProgressTrack>
        <JokiProgressIndicator />
      </JokiProgressTrack>
      <JokiProgressValue />
    </JokiProgress>

    <JokiRadioGroup v-model="radioValue" aria-label="Choices">
      <JokiRadio value="a">
        <JokiRadioIndicator />
        Choice A
      </JokiRadio>
      <JokiRadio value="b">
        <JokiRadioIndicator />
        Choice B
      </JokiRadio>
    </JokiRadioGroup>

    <JokiRating v-model="ratingValue" :count="5" aria-label="Rating">
      <JokiRatingItem v-for="index in 5" :key="index" :index="index - 1">*</JokiRatingItem>
    </JokiRating>

    <JokiResizable>
      <JokiResizablePanel>Left pane</JokiResizablePanel>
      <JokiResizableHandle aria-label="Resize" />
      <JokiResizablePanel>Right pane</JokiResizablePanel>
    </JokiResizable>

    <JokiScrollArea>
      <JokiScrollAreaViewport>
        <JokiScrollAreaContent>Scrollable body</JokiScrollAreaContent>
      </JokiScrollAreaViewport>
      <JokiScrollAreaScrollbar orientation="vertical">
        <JokiScrollAreaThumb />
      </JokiScrollAreaScrollbar>
      <JokiScrollAreaCorner />
      <JokiScrollAreaScrollToEnd>Bottom</JokiScrollAreaScrollToEnd>
    </JokiScrollArea>

    <JokiSegmentedControl v-model="segmentedValue" aria-label="View">
      <JokiSegmentedControlIndicator />
      <JokiSegmentedControlItem value="day">Day</JokiSegmentedControlItem>
      <JokiSegmentedControlItem value="week">Week</JokiSegmentedControlItem>
    </JokiSegmentedControl>

    <JokiSelect v-model="selectedVersion" :items="selectOptions">
      <JokiSelectTrigger aria-label="Version">{{ selectedVersion }}</JokiSelectTrigger>
      <JokiSelectContent>
        <JokiSelectSearch aria-label="Filter versions" />
        <JokiSelectList aria-label="Version">
          <JokiSelectOption v-for="(opt, index) in selectOptions" :key="opt.value" :index="index">
            {{ opt.label }}
          </JokiSelectOption>
        </JokiSelectList>
      </JokiSelectContent>
    </JokiSelect>

    <JokiSeparator />

    <JokiSlider v-model="sliderValue" :min="0" :max="100" aria-label="Volume">
      <JokiSliderControl>
        <JokiSliderTrack>
          <JokiSliderRange />
        </JokiSliderTrack>
        <JokiSliderThumb />
      </JokiSliderControl>
      <JokiSliderValue />
    </JokiSlider>

    <JokiStepper v-model="stepperValue">
      <JokiStepperList aria-label="Steps">
        <JokiStepperItem value="step-1">
          <JokiStepperTrigger>
            <JokiStepperIndicator>1</JokiStepperIndicator>
            <JokiStepperTitle>Start</JokiStepperTitle>
            <JokiStepperDescription>Begin setup</JokiStepperDescription>
          </JokiStepperTrigger>
          <JokiStepperSeparator />
        </JokiStepperItem>
      </JokiStepperList>
      <JokiStepperPanel value="step-1">Step 1 content</JokiStepperPanel>
      <JokiStepperPrevious>Previous</JokiStepperPrevious>
      <JokiStepperNext>Next</JokiStepperNext>
    </JokiStepper>

    <JokiSwitch v-model="switchChecked" data-testid="switch-control" aria-label="Notifications">
      <JokiSwitchThumb />
    </JokiSwitch>

    <JokiTabs v-model="activeTab">
      <JokiTabsList aria-label="Demo tabs">
        <JokiTabsTab value="one" data-testid="tab-one">One</JokiTabsTab>
        <JokiTabsTab value="two" data-testid="tab-two">Two</JokiTabsTab>
      </JokiTabsList>
      <JokiTabsPanel value="one" data-testid="panel-one">Panel one</JokiTabsPanel>
      <JokiTabsPanel value="two" data-testid="panel-two">Panel two</JokiTabsPanel>
    </JokiTabs>

    <JokiTextarea v-model="textareaValue" aria-label="Notes" />

    <JokiTimeInput v-model="timeInputValue" locale="en-US" aria-label="Meeting time">
      <template #default="{ segments }">
        <JokiTimeInputSegment v-for="segment in segments" :key="segment.key" :segment="segment" />
      </template>
    </JokiTimeInput>

    <JokiTimeline aria-label="Activity">
      <JokiTimelineItem>
        <JokiTimelineMarker />
        <JokiTimelineConnector />
        <JokiTimelineTime>09:00</JokiTimelineTime>
        <JokiTimelineTitle>Created</JokiTimelineTitle>
        <JokiTimelineDescription>Initial commit</JokiTimelineDescription>
      </JokiTimelineItem>
    </JokiTimeline>

    <JokiToastRegion :toaster="showcaseToaster" aria-label="Notifications">
      <template #default="{ toast: item }">
        <JokiToast>
          <JokiToastTitle v-if="item.title !== undefined" />
          <JokiToastDescription v-if="item.description !== undefined" />
          <JokiToastAction v-if="item.action !== undefined" />
          <JokiToastClose>Dismiss</JokiToastClose>
        </JokiToast>
      </template>
    </JokiToastRegion>

    <JokiToggle v-model:pressed="togglePressed">Bold</JokiToggle>
    <JokiToggleGroup v-model="toggleGroupValue" aria-label="Align">
      <JokiToggle value="left">Left</JokiToggle>
      <JokiToggle value="right">Right</JokiToggle>
    </JokiToggleGroup>

    <JokiTokenInput :default-value="tokenValue" name="prompt">
      <JokiTokenInputEditor aria-label="Token prompt" />
      <template #token="{ token }">
        <JokiTokenInputToken>
          {{ token.label }}
          <JokiTokenInputTokenRemove>x</JokiTokenInputTokenRemove>
        </JokiTokenInputToken>
      </template>
    </JokiTokenInput>

    <JokiToolbar aria-label="Formatting">
      <JokiToolbarGroup>
        <JokiToolbarButton>Cut</JokiToolbarButton>
        <JokiToolbarLink href="#help">Help</JokiToolbarLink>
        <JokiToolbarInput aria-label="Find" />
      </JokiToolbarGroup>
      <JokiToolbarSeparator />
    </JokiToolbar>

    <JokiTooltip>
      <JokiTooltipTrigger>Info</JokiTooltipTrigger>
      <JokiTooltipContent>Helpful tip</JokiTooltipContent>
    </JokiTooltip>

    <JokiTree aria-label="Files" :items="treeItems" />

    <JokiTriggerMenu :triggers="triggers">
      <template #default="{ items }">
        <JokiTriggerMenuInput aria-label="Mention" default-value="Hi" />
        <JokiTriggerMenuContent>
          <JokiTriggerMenuList aria-label="Suggestions">
            <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
              {{ item.label }}
            </JokiTriggerMenuItem>
            <JokiTriggerMenuEmpty>No matches</JokiTriggerMenuEmpty>
          </JokiTriggerMenuList>
        </JokiTriggerMenuContent>
        <JokiTriggerMenuStatus />
      </template>
    </JokiTriggerMenu>
  </main>
</template>
