<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import {
  createScrollAreaController,
  JokiButton,
  JokiCalendar,
  JokiCalendarDay,
  JokiCalendarGrid,
  JokiCalendarWeekday,
  JokiCalendarWeekdays,
  JokiCalendarWeeks,
  JokiCarousel,
  JokiCarouselContent,
  JokiCarouselIndicator,
  JokiCarouselIndicatorGroup,
  JokiCarouselItem,
  JokiCarouselViewport,
  JokiCheckbox,
  JokiColorPicker,
  JokiColorPickerEyeDropper,
  JokiField,
  JokiFieldControl,
  JokiFieldDescription,
  JokiFieldLabel,
  JokiPagination,
  JokiPaginationItem,
  JokiPaginationLink,
  JokiPaginationList,
  JokiPopover,
  JokiPopoverContent,
  JokiPopoverTrigger,
  JokiScrollArea,
  JokiScrollAreaScrollbar,
  JokiScrollAreaThumb,
  JokiScrollAreaViewport,
  JokiSelect,
  JokiSelectContent,
  JokiSelectList,
  JokiSelectOption,
  JokiSelectTrigger,
  JokiSwitch,
  JokiToggle,
  JokiToolbar,
  JokiToolbarButton,
  JokiToolbarLink,
  JokiTooltip,
  JokiTooltipContent,
  JokiTooltipTrigger,
} from "../../../src/index.js";
import DivComponentStub from "./DivComponentStub.vue";
import RouterLinkStub from "./RouterLinkStub.vue";

const SELECT_ITEMS: readonly { readonly value: string; readonly label: string }[] = [
  { value: "alpha", label: "Alpha" },
  { value: "beta", label: "Beta" },
];

const popoverOpen = ref(false);
const switchChecked = ref(false);
const checkboxChecked = ref<boolean | "indeterminate">(false);
const togglePressed = ref(false);
const selectedValue = ref<string | null>(null);
const calendarValue = ref<string | null>(null);
const carouselPage = ref(1);
const paginationPage = ref(1);
const divButtonClicks = ref(0);

const scrollController = createScrollAreaController();

const routerButtonRef = useTemplateRef<{ focus(): void }>("routerButton");
const divButtonRef = useTemplateRef<{ focus(): void }>("divButton");
const switchRef = useTemplateRef<{ focus(): void }>("switchControl");
const toggleRef = useTemplateRef<{ focus(): void }>("toggleControl");
const tooltipTriggerRef = useTemplateRef<{ focus(): void }>("tooltipTrigger");
const selectTriggerRef = useTemplateRef<{ focus(): void }>("selectTrigger");
const toolbarButtonRef = useTemplateRef<{ focus(): void }>("toolbarButton");
const paginationLinkRef = useTemplateRef<{ focus(): void }>("paginationLink");

const scrollAtEnd = ref(false);

function handleScrollToEnd(): void {
  scrollController.scrollToEnd({ behavior: "instant" });
  scrollAtEnd.value = scrollController.isAtEnd();
}

const focusActions = {
  routerButton: () => routerButtonRef.value?.focus(),
  divButton: () => divButtonRef.value?.focus(),
  switchControl: () => switchRef.value?.focus(),
  toggleControl: () => toggleRef.value?.focus(),
  tooltipTrigger: () => tooltipTriggerRef.value?.focus(),
  selectTrigger: () => selectTriggerRef.value?.focus(),
  toolbarButton: () => toolbarButtonRef.value?.focus(),
  paginationLink: () => paginationLinkRef.value?.focus(),
};
</script>

<template>
  <div>
    <JokiPopover v-model:open="popoverOpen">
      <JokiPopoverTrigger :as="DivComponentStub" data-testid="popover-trigger">Open</JokiPopoverTrigger>
      <JokiPopoverContent :as="DivComponentStub" aria-label="Custom panel" data-testid="popover-panel">
        Popover body
      </JokiPopoverContent>
    </JokiPopover>

    <JokiPopover>
      <JokiPopoverTrigger :as="RouterLinkStub" data-testid="popover-default-link-trigger" @click.prevent>
        Link trigger
      </JokiPopoverTrigger>
      <JokiPopoverContent aria-label="Link trigger panel">Panel</JokiPopoverContent>
    </JokiPopover>

    <form data-testid="custom-form">
      <JokiField :as="DivComponentStub">
        <JokiFieldLabel :as="DivComponentStub" data-testid="field-switch-label">Notifications</JokiFieldLabel>
        <JokiFieldDescription :as="DivComponentStub" data-testid="field-switch-desc">
          Email alerts
        </JokiFieldDescription>
        <JokiSwitch
          ref="switchControl"
          v-model="switchChecked"
          :as="DivComponentStub"
          name="notifications"
          data-testid="custom-switch"
        >
          Toggle
        </JokiSwitch>
      </JokiField>

      <JokiField :as="DivComponentStub">
        <JokiFieldLabel :as="DivComponentStub" data-testid="field-control-label">Alias</JokiFieldLabel>
        <JokiFieldControl :as="DivComponentStub" tabindex="0" data-testid="custom-field-control">
          Control
        </JokiFieldControl>
      </JokiField>

      <JokiCheckbox
        v-model="checkboxChecked"
        :as="DivComponentStub"
        name="terms"
        data-testid="custom-checkbox"
      >
        Accept
      </JokiCheckbox>

      <button type="reset" data-testid="form-reset">Reset</button>
    </form>

    <JokiToggle ref="toggleControl" v-model:pressed="togglePressed" :as="DivComponentStub" data-testid="custom-toggle">
      Bold
    </JokiToggle>

    <JokiScrollArea
      :as="DivComponentStub"
      :controller="scrollController"
      style="width: 160px; height: 80px"
      data-testid="custom-scroll-area"
    >
      <JokiScrollAreaViewport
        :as="DivComponentStub"
        style="width: 160px; height: 80px"
        data-testid="custom-scroll-viewport"
      >
        <div style="height: 400px">Tall content</div>
      </JokiScrollAreaViewport>
      <JokiScrollAreaScrollbar :as="DivComponentStub" orientation="vertical" data-testid="custom-scrollbar">
        <JokiScrollAreaThumb :as="DivComponentStub" data-testid="custom-scroll-thumb" />
      </JokiScrollAreaScrollbar>
    </JokiScrollArea>

    <JokiTooltip :open-delay="0" :close-delay="0">
      <JokiTooltipTrigger ref="tooltipTrigger" :as="DivComponentStub" tabindex="0" data-testid="custom-tooltip-trigger">
        Info
      </JokiTooltipTrigger>
      <JokiTooltipContent :as="DivComponentStub" data-testid="custom-tooltip-content">
        Tooltip details
      </JokiTooltipContent>
    </JokiTooltip>

    <JokiToolbar :as="DivComponentStub" aria-label="Formatting" data-testid="custom-toolbar">
      <JokiToolbarButton ref="toolbarButton" :as="DivComponentStub" data-testid="custom-toolbar-btn">
        Cut
      </JokiToolbarButton>
      <JokiToolbarLink :as="RouterLinkStub" to="/help" data-testid="custom-toolbar-link" @click.prevent>
        Help
      </JokiToolbarLink>
    </JokiToolbar>

    <JokiColorPicker :as="DivComponentStub" aria-label="Accent" default-value="#3b82f6" data-testid="custom-color-picker">
      <JokiColorPickerEyeDropper :as="DivComponentStub" data-testid="custom-eyedropper">
        Pick
      </JokiColorPickerEyeDropper>
    </JokiColorPicker>

    <JokiButton
      ref="routerButton"
      :as="RouterLinkStub"
      to="/docs"
      data-testid="router-link-button"
      @click.prevent
    >
      Docs
    </JokiButton>
    <JokiButton :as="RouterLinkStub" data-testid="router-default-link-button" @click.prevent>
      Default link
    </JokiButton>
    <JokiButton
      ref="divButton"
      :as="DivComponentStub"
      data-testid="div-stub-button"
      @click="divButtonClicks++"
    >
      Custom div action
    </JokiButton>

    <JokiPagination v-model:page="paginationPage" :as="DivComponentStub" :page-count="3">
      <JokiPaginationList>
        <JokiPaginationItem :as="DivComponentStub">
          <JokiPaginationLink
            ref="paginationLink"
            :as="RouterLinkStub"
            :page="2"
            to="/page/2"
            data-testid="custom-pagination-router-link"
            @click.prevent
          >
            2
          </JokiPaginationLink>
        </JokiPaginationItem>
        <JokiPaginationItem :as="DivComponentStub">
          <JokiPaginationLink :as="DivComponentStub" :page="3" data-testid="custom-pagination-div-link">
            3
          </JokiPaginationLink>
        </JokiPaginationItem>
      </JokiPaginationList>
    </JokiPagination>

    <JokiCarousel
      v-model:page="carouselPage"
      :as="DivComponentStub"
      aria-label="Gallery"
      data-testid="custom-carousel"
    >
      <JokiCarouselViewport :as="DivComponentStub" style="width: 240px; height: 80px">
        <JokiCarouselContent :as="DivComponentStub">
          <JokiCarouselItem :as="DivComponentStub" style="width: 240px; height: 80px">Slide 1</JokiCarouselItem>
          <JokiCarouselItem :as="DivComponentStub" style="width: 240px; height: 80px">Slide 2</JokiCarouselItem>
        </JokiCarouselContent>
      </JokiCarouselViewport>
      <JokiCarouselIndicatorGroup :as="DivComponentStub" aria-label="Slides">
        <JokiCarouselIndicator :as="DivComponentStub" aria-label="Slide 1" data-testid="carousel-ind-1">
          1
        </JokiCarouselIndicator>
        <JokiCarouselIndicator :as="DivComponentStub" aria-label="Slide 2" data-testid="carousel-ind-2">
          2
        </JokiCarouselIndicator>
      </JokiCarouselIndicatorGroup>
    </JokiCarousel>

    <JokiCalendar
      v-model="calendarValue"
      :as="DivComponentStub"
      default-month="2026-10"
      today="2026-10-16"
      data-testid="custom-calendar"
    >
      <JokiCalendarGrid :offset="0">
        <JokiCalendarWeekdays v-slot="{ index }">
          <JokiCalendarWeekday :index="index" />
        </JokiCalendarWeekdays>
        <JokiCalendarWeeks v-slot="{ cell }">
          <JokiCalendarDay
            :as="DivComponentStub"
            :value="cell.date"
            :data-testid="`cal-day-${cell.date}`"
          />
        </JokiCalendarWeeks>
      </JokiCalendarGrid>
    </JokiCalendar>

    <JokiField :as="DivComponentStub">
      <JokiFieldLabel :as="DivComponentStub" data-testid="select-field-label">Option</JokiFieldLabel>
      <JokiSelect v-model="selectedValue" :items="SELECT_ITEMS">
        <JokiSelectTrigger ref="selectTrigger" :as="DivComponentStub" data-testid="custom-select-trigger">
          Pick option
        </JokiSelectTrigger>
        <JokiSelectContent :as="DivComponentStub" data-testid="custom-select-content">
          <JokiSelectList aria-label="Custom select list">
            <JokiSelectOption :index="0" data-testid="custom-select-opt-0">Alpha</JokiSelectOption>
            <JokiSelectOption :index="1" data-testid="custom-select-opt-1">Beta</JokiSelectOption>
          </JokiSelectList>
        </JokiSelectContent>
      </JokiSelect>
    </JokiField>

    <button type="button" data-testid="btn-scroll-end" @click="handleScrollToEnd">Scroll end</button>
    <button type="button" data-testid="btn-focus-router" @click="focusActions.routerButton">Focus router</button>
    <button type="button" data-testid="btn-focus-div-btn" @click="focusActions.divButton">Focus div btn</button>
    <button type="button" data-testid="btn-focus-switch" @click="focusActions.switchControl">Focus switch</button>
    <button type="button" data-testid="btn-focus-toggle" @click="focusActions.toggleControl">Focus toggle</button>
    <button type="button" data-testid="btn-focus-tooltip" @click="focusActions.tooltipTrigger">Focus tooltip</button>
    <button type="button" data-testid="btn-focus-select" @click="focusActions.selectTrigger">Focus select</button>
    <button type="button" data-testid="btn-focus-toolbar" @click="focusActions.toolbarButton">Focus toolbar</button>
    <button type="button" data-testid="btn-focus-pagination" @click="focusActions.paginationLink">
      Focus pagination
    </button>

    <output data-testid="out-switch">{{ switchChecked }}</output>
    <output data-testid="out-checkbox">{{ checkboxChecked }}</output>
    <output data-testid="out-toggle">{{ togglePressed }}</output>
    <output data-testid="out-scroll-at-end">{{ scrollAtEnd }}</output>
    <output data-testid="out-div-button-clicks">{{ divButtonClicks }}</output>
    <output data-testid="out-pagination">{{ paginationPage }}</output>
    <output data-testid="out-carousel">{{ carouselPage }}</output>
    <output data-testid="out-calendar">{{ calendarValue ?? "" }}</output>
    <output data-testid="out-select">{{ selectedValue ?? "" }}</output>
  </div>
</template>
