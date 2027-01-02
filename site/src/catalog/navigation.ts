import { align, attribute, expanded, orientation, resolvedSide, side, state, stepState } from "./style-hooks.ts";
import type { ComponentDoc } from "./types.ts";

export const navigationCatalog: readonly ComponentDoc[] = [
  {
    slug: "navigation-menu",
    name: "Navigation Menu",
    category: "navigation",
    pattern: "Disclosure navigation",
    summary: "Site navigation dropdowns with hover intent, diagonal safe corridor, shared animated viewport, sliding indicator, and nested menus.",
    parts: [
      "JokiNavigationMenu",
      "JokiNavigationMenuList",
      "JokiNavigationMenuItem",
      "JokiNavigationMenuTrigger",
      "JokiNavigationMenuContent",
      "JokiNavigationMenuLink",
      "JokiNavigationMenuViewport",
      "JokiNavigationMenuIndicator",
    ],
    anatomy: `<JokiNavigationMenu aria-label="Main">
  <JokiNavigationMenuList>
    <JokiNavigationMenuItem value="primitives">
      <JokiNavigationMenuTrigger>Primitives</JokiNavigationMenuTrigger>
      <JokiNavigationMenuContent>
        <JokiNavigationMenuLink href="/components/dialog/">Dialog</JokiNavigationMenuLink>
      </JokiNavigationMenuContent>
    </JokiNavigationMenuItem>
  </JokiNavigationMenuList>
  <JokiNavigationMenuIndicator />
  <JokiNavigationMenuViewport />
</JokiNavigationMenu>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiNavigationMenu", type: "string | null", default: "null", description: "Active open item value." },
      { name: "openDelay / closeDelay", part: "JokiNavigationMenu", type: "number", default: "50 / 50", description: "Hover open and close delays in milliseconds." },
      { name: "openOnHover / closeOnSelect", part: "JokiNavigationMenu", type: "boolean", default: "true", description: "Hover activation and auto-close on link click." },
      { name: "orientation", part: "JokiNavigationMenu", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "Arrow axis and default panel side." },
      { name: "placement", part: "JokiNavigationMenu", type: "PlacementOptions", default: "auto", description: "Default anchor placement for standalone content and viewport panels." },
    ],
    dataAttrs: [
      expanded,
      side,
      resolvedSide,
      align,
      attribute("data-motion", "Choose the entrance or exit direction when changing panels.", "from-start", "from-end", "to-start", "to-end"),
      state("Indicator visibility over the active or hovered item.", "visible", "hidden"),
      "data-current", "data-nested",
    ],
    cssVars: [
      "--joki-navigation-menu-viewport-width",
      "--joki-navigation-menu-viewport-height",
      "--joki-navigation-menu-active-item-left",
      "--joki-navigation-menu-active-item-width",
      "--joki-navigation-menu-active-item-top",
      "--joki-navigation-menu-active-item-height",
    ],
    keyboard: [
      { key: "Arrow keys", action: "Moves between top-level items (non-wrapping, RTL-aware)." },
      { key: "Tab", action: "Flows naturally from trigger into open panel links." },
      { key: "Escape", action: "Closes the open panel and returns focus to its trigger." },
    ],
  },
  {
    slug: "tabs",
    name: "Tabs",
    category: "navigation",
    pattern: "Tabs",
    summary: "WAI-ARIA tabs with horizontal/vertical orientation, automatic or manual activation, hidden='until-found', pre-hydration adoption, and synced choice.",
    parts: ["JokiTabs", "JokiTabsList", "JokiTabsTab", "JokiTabsPanel"],
    helpers: ["useSyncedChoice"],
    anatomy: `<JokiTabs v-model="tab">
  <JokiTabsList aria-label="Package manager">
    <JokiTabsTab value="pnpm">pnpm</JokiTabsTab>
    <JokiTabsTab value="npm">npm</JokiTabsTab>
  </JokiTabsList>
  <JokiTabsPanel value="pnpm">pnpm add joki-ui</JokiTabsPanel>
  <JokiTabsPanel value="npm">npm i joki-ui</JokiTabsPanel>
</JokiTabs>`,
    props: [
      { name: "v-model", part: "JokiTabs", type: "string", description: "Selected tab value; defaults to first enabled tab." },
      { name: "orientation", part: "JokiTabs", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "Arrow navigation axis." },
      { name: "activation", part: "JokiTabs", type: '"automatic" | "manual"', default: '"automatic"', description: "Selects on arrow focus or waits for Enter/Space." },
      { name: "hiddenUntilFound", part: "JokiTabs", type: "boolean", default: "false", description: "Hides inactive panels with hidden='until-found' for find-in-page." },
      { name: "loop", part: "JokiTabs", type: "boolean", default: "true", description: "Wraps arrow keys at boundaries." },
    ],
    dataAttrs: [
      state("Match a tab and its panel to the active selection.", "active", "inactive"),
      orientation,
      attribute("data-value", "Target an individual tab by its value.", "string"),
      "data-disabled",
    ],
    keyboard: [
      { key: "Arrow keys / Home / End", action: "Moves between enabled tabs (RTL-aware)." },
      { key: "Enter / Space", action: "Activates focused tab in manual mode." },
      { key: "Tab", action: "Moves from active tab into its panel." },
    ],
    notes: ["Pair with joki-ui/early selectTabsOnInput for instant tab switching before hydration, and useSyncedChoice() to sync tab groups across pages."],
  },
  {
    slug: "pagination",
    name: "Pagination",
    category: "navigation",
    pattern: "Navigation landmark",
    summary: "Named <nav> pagination with constant-length ellipsis ranges, first/prev/next/last step controls, and button or link rendering.",
    parts: [
      "JokiPagination",
      "JokiPaginationList",
      "JokiPaginationItem",
      "JokiPaginationLink",
      "JokiPaginationPrevious",
      "JokiPaginationNext",
      "JokiPaginationFirst",
      "JokiPaginationLast",
      "JokiPaginationEllipsis",
    ],
    helpers: ["paginationRange"],
    anatomy: `<JokiPagination v-model:page="page" :total="95" :page-size="10" aria-label="Pages">
  <JokiPaginationList v-slot="{ items }">
    <JokiPaginationItem><JokiPaginationPrevious>Prev</JokiPaginationPrevious></JokiPaginationItem>
    <JokiPaginationItem v-for="item in items" :key="item">
      <JokiPaginationLink v-if="typeof item === 'number'" :page="item" />
      <JokiPaginationEllipsis v-else />
    </JokiPaginationItem>
    <JokiPaginationItem><JokiPaginationNext>Next</JokiPaginationNext></JokiPaginationItem>
  </JokiPaginationList>
</JokiPagination>`,
    props: [
      { name: "v-model:page / defaultPage", part: "JokiPagination", type: "number", default: "1", description: "1-indexed current page." },
      { name: "pageCount / total / pageSize", part: "JokiPagination", type: "number", default: "pageSize=10", description: "Total pages directly or derived from total / pageSize." },
      { name: "siblingCount / boundaryCount", part: "JokiPagination", type: "number", default: "1 / 1", description: "Controls visible page buttons and ellipsis slots." },
      { name: "getHref", part: "JokiPagination", type: "(page: number) => string", description: "Renders semantic <a> links instead of buttons." },
    ],
    dataAttrs: ["data-current", "data-disabled"],
    keyboard: [{ key: "Tab / Enter / Space", action: "Moves through active page controls and activates them." }],
  },
  {
    slug: "stepper",
    name: "Stepper",
    category: "navigation",
    pattern: "Multi-step flow",
    summary: "Ordered multi-step workflow with linear or free progression, roving arrow navigation across steps, panels, and previous/next controls.",
    parts: [
      "JokiStepper",
      "JokiStepperList",
      "JokiStepperItem",
      "JokiStepperTrigger",
      "JokiStepperIndicator",
      "JokiStepperSeparator",
      "JokiStepperTitle",
      "JokiStepperDescription",
      "JokiStepperPanel",
      "JokiStepperPrevious",
      "JokiStepperNext",
    ],
    anatomy: `<JokiStepper v-model="step" aria-label="Setup">
  <JokiStepperList>
    <JokiStepperItem value="one">
      <JokiStepperTrigger><JokiStepperIndicator>1</JokiStepperIndicator></JokiStepperTrigger>
      <JokiStepperTitle>Install</JokiStepperTitle>
      <JokiStepperSeparator />
    </JokiStepperItem>
    <JokiStepperItem value="two">
      <JokiStepperTrigger><JokiStepperIndicator>2</JokiStepperIndicator></JokiStepperTrigger>
      <JokiStepperTitle>Configure</JokiStepperTitle>
    </JokiStepperItem>
  </JokiStepperList>
  <JokiStepperPanel value="one">Step 1 content</JokiStepperPanel>
  <JokiStepperPanel value="two">Step 2 content</JokiStepperPanel>
  <JokiStepperPrevious>Back</JokiStepperPrevious>
  <JokiStepperNext>Next</JokiStepperNext>
</JokiStepper>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiStepper", type: "string | null", description: "Current step value." },
      { name: "linear", part: "JokiStepper", type: "boolean", default: "true", description: "Restricts forward jumps to the next or completed steps." },
      { name: "orientation / loop", part: "JokiStepper", type: '"horizontal" | "vertical" / boolean', default: '"horizontal" / true', description: "Roving arrow axis and wrap behavior." },
      { name: "keepMounted", part: "JokiStepperPanel", type: "boolean", default: "false", description: "Keeps inactive step panels mounted with hidden." },
    ],
    dataAttrs: [stepState, orientation, "data-disabled"],
    keyboard: [
      { key: "Arrow keys / Home / End", action: "Moves focus across all step triggers (including upcoming ones for discoverability)." },
      { key: "Enter / Space", action: "Activates reachable step trigger." },
    ],
  },
  {
    slug: "toolbar",
    name: "Toolbar",
    category: "navigation",
    pattern: "Toolbar",
    summary: "Composite toolbar sharing a single tab stop across buttons, links, inputs, toggles, toggle groups, and menu triggers.",
    parts: ["JokiToolbar", "JokiToolbarButton", "JokiToolbarLink", "JokiToolbarInput", "JokiToolbarGroup", "JokiToolbarSeparator"],
    anatomy: `<JokiToolbar aria-label="Formatting">
  <JokiToggleGroup v-model="formats" multiple aria-label="Style">
    <JokiToggle value="bold">B</JokiToggle>
    <JokiToggle value="italic">I</JokiToggle>
  </JokiToggleGroup>
  <JokiToolbarSeparator />
  <JokiToolbarButton @click="undo">Undo</JokiToolbarButton>
  <JokiToolbarLink href="#docs">Help</JokiToolbarLink>
</JokiToolbar>`,
    props: [
      { name: "orientation", part: "JokiToolbar", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "Roving arrow axis (RTL-aware)." },
      { name: "loop", part: "JokiToolbar", type: "boolean", default: "true", description: "Wraps roving focus across toolbar ends." },
      { name: "disabled", part: "JokiToolbar", type: "boolean", default: "false", description: "Disables all controls while keeping one focusable tab stop." },
    ],
    dataAttrs: [orientation, "data-disabled"],
    keyboard: [
      { key: "Arrow keys / Home / End", action: "Moves focus across toolbar items with one tab stop." },
      { key: "Tab", action: "Enters last focused item or leaves the toolbar." },
    ],
  },
  {
    slug: "button",
    name: "Button",
    category: "navigation",
    pattern: "Button",
    summary: "Button primitive with focusableWhenDisabled for tooltip hosting, non-button element semantics, and async pending announcements.",
    parts: ["JokiButton"],
    anatomy: `<JokiButton :disabled="locked" focusable-when-disabled @click="save">
  Save changes
</JokiButton>`,
    props: [
      { name: "type", part: "JokiButton", type: '"button" | "submit" | "reset"', default: '"button"', description: "Native button type." },
      { name: "disabled", part: "JokiButton", type: "boolean", default: "false", description: "Disables activation; follows <fieldset disabled>." },
      { name: "focusableWhenDisabled", part: "JokiButton", type: "boolean", default: "false", description: "Uses aria-disabled so disabled buttons stay focusable and host JokiTooltip." },
      { name: "pendingAnnouncement", part: "JokiButton", type: "string", default: '"Loading"', description: "Polite live-region text announced when @click returns a Promise lasting >1s." },
    ],
    dataAttrs: ["data-disabled", "data-pending"],
    keyboard: [{ key: "Enter / Space", action: "Activates the button (including non-button 'as' elements)." }],
  },
  {
    slug: "toggle",
    name: "Toggle & Toggle Group",
    category: "navigation",
    pattern: "Toggle button",
    summary: "Standalone pressed-state toggle buttons and single or multi-select roving-focus toggle groups that compose natively inside JokiToolbar.",
    parts: ["JokiToggle", "JokiToggleGroup"],
    anatomy: `<JokiToggleGroup v-model="align" aria-label="Alignment">
  <JokiToggle value="left">Left</JokiToggle>
  <JokiToggle value="center">Center</JokiToggle>
  <JokiToggle value="right">Right</JokiToggle>
</JokiToggleGroup>`,
    props: [
      { name: "v-model:pressed / defaultPressed", part: "JokiToggle", type: "boolean", default: "false", description: "Pressed state when standalone." },
      { name: "v-model / defaultValue", part: "JokiToggleGroup", type: "string[]", default: "[]", description: "Pressed toggle values in document order." },
      { name: "multiple / deselectable", part: "JokiToggleGroup", type: "boolean", default: "false / true", description: "Allows multiple pressed items or unpressing the sole active item." },
      { name: "orientation / loop", part: "JokiToggleGroup", type: '"horizontal" | "vertical" / boolean', default: '"horizontal" / true', description: "Roving arrow navigation." },
    ],
    dataAttrs: [state("Indicates whether the toggle is pressed.", "on", "off"), orientation, "data-disabled"],
    keyboard: [
      { key: "Arrow keys / Home / End", action: "Moves roving focus in JokiToggleGroup without toggling." },
      { key: "Space / Enter", action: "Toggles the focused button." },
    ],
  },
];
