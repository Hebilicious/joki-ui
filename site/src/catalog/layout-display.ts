import { attribute, checked, expanded, orientation, state, stepState } from "./style-hooks.ts";
import type { ComponentDoc } from "./types.ts";

export const layoutDisplayCatalog: readonly ComponentDoc[] = [
  {
    slug: "accordion",
    name: "Accordion",
    category: "layout-display",
    pattern: "Accordion",
    summary: "Single or multi-item expandable sections built on native <details> grouping so server-rendered panels work before hydration.",
    parts: ["JokiAccordion", "JokiAccordionItem", "JokiAccordionTrigger", "JokiAccordionPanel"],
    anatomy: `<JokiAccordion v-model="open">
  <JokiAccordionItem value="vapor">
    <JokiAccordionTrigger>Why Vue Vapor?</JokiAccordionTrigger>
    <JokiAccordionPanel>Compiles directly to DOM operations without a virtual DOM.</JokiAccordionPanel>
  </JokiAccordionItem>
</JokiAccordion>`,
    props: [
      { name: "v-model", part: "JokiAccordion", type: "string[]", default: "[]", description: "Open item values." },
      { name: "multiple", part: "JokiAccordion", type: "boolean", default: "false", description: "Allows more than one item open at once." },
      { name: "collapsible", part: "JokiAccordion", type: "boolean", default: "true", description: "Allows closing the sole open item in single mode." },
      { name: "disabled", part: "JokiAccordion", type: "boolean", default: "false", description: "Disables all triggers in the accordion." },
    ],
    dataAttrs: [expanded, "data-disabled"],
    cssVars: ["--joki-collapsible-panel-height"],
    keyboard: [{ key: "Enter / Space", action: "Toggles the focused accordion trigger." }],
  },
  {
    slug: "collapsible",
    name: "Collapsible",
    category: "layout-display",
    pattern: "Disclosure",
    summary: "Progressive disclosure built on native <details>/<summary> with pre-hydration toggling, find-in-page opening, and --joki-collapsible-panel-height measurement.",
    parts: ["JokiCollapsible", "JokiCollapsibleTrigger", "JokiCollapsiblePanel"],
    anatomy: `<JokiCollapsible v-model:open="open">
  <JokiCollapsibleTrigger>Release notes</JokiCollapsibleTrigger>
  <JokiCollapsiblePanel>Details revealed on click.</JokiCollapsiblePanel>
</JokiCollapsible>`,
    props: [
      { name: "v-model:open", part: "JokiCollapsible", type: "boolean", default: "false", description: "Controlled open state synchronized with native <details open>." },
      { name: "disabled", part: "JokiCollapsible", type: "boolean", default: "false", description: "Ignores clicks on trigger while keeping it focusable." },
    ],
    dataAttrs: [expanded, "data-disabled"],
    cssVars: ["--joki-collapsible-panel-height"],
    keyboard: [{ key: "Enter / Space", action: "Opens or closes the disclosure panel." }],
  },
  {
    slug: "carousel",
    name: "Carousel",
    category: "layout-display",
    pattern: "Carousel",
    summary: "Scroll-snap WAI-ARIA carousel with seamless CSS-order looping, pointer drag, roving indicators, reduced-motion-safe autoplay, and external controller.",
    parts: [
      "JokiCarousel",
      "JokiCarouselViewport",
      "JokiCarouselContent",
      "JokiCarouselItem",
      "JokiCarouselPrevious",
      "JokiCarouselNext",
      "JokiCarouselIndicatorGroup",
      "JokiCarouselIndicator",
      "JokiCarouselPlayToggle",
    ],
    helpers: ["createCarouselController"],
    anatomy: `<JokiCarousel aria-label="Highlights" loop>
  <JokiCarouselViewport>
    <JokiCarouselContent>
      <JokiCarouselItem v-for="s in slides" :key="s">{{ s }}</JokiCarouselItem>
    </JokiCarouselContent>
  </JokiCarouselViewport>
  <JokiCarouselPrevious>Prev</JokiCarouselPrevious>
  <JokiCarouselNext>Next</JokiCarouselNext>
  <JokiCarouselIndicatorGroup aria-label="Slides">
    <JokiCarouselIndicator v-for="(_, i) in slides" :key="i">{{ i + 1 }}</JokiCarouselIndicator>
  </JokiCarouselIndicatorGroup>
</JokiCarousel>`,
    props: [
      { name: "v-model:page / defaultPage", part: "JokiCarousel", type: "number", default: "1", description: "1-indexed active page." },
      { name: "v-model:playing / interval", part: "JokiCarousel", type: "boolean / number", default: "false / 5000", description: "Autoplay state and ms interval (pauses on hover/focus/hidden)." },
      { name: "loop / slidesPerPage / align", part: "JokiCarousel", type: 'boolean / number | "auto" / "start" | "center" | "end"', default: 'false / 1 / "start"', description: "CSS-order looping and snap alignment." },
      { name: "orientation / drag / dragFree", part: "JokiCarousel", type: '"horizontal" | "vertical" / boolean', default: '"horizontal" / true / false', description: "Scroll axis and pointer drag physics." },
    ],
    dataAttrs: [
      state("Tracks automatic playback.", "idle", "playing", "paused"),
      state("Marks the current slides and indicators.", "active", "inactive"),
      "data-no-drag",
    ],
    cssVars: ["--joki-carousel-display", "--joki-carousel-progress", "--joki-carousel-interval", "--joki-carousel-item-progress"],
    keyboard: [
      { key: "Arrow keys (indicators)", action: "Moves roving indicator tab and switches slide." },
      { key: "Tab", action: "Reaches only currently visible slides (offscreen slides are inert)." },
    ],
  },
  {
    slug: "resizable",
    name: "Resizable",
    category: "layout-display",
    pattern: "Window splitter",
    summary: "WAI-ARIA split-pane layout with keyboard stepping, collapsible panels, RTL support, Escape drag cancellation, and autoSaveId persistence.",
    parts: ["JokiResizable", "JokiResizablePanel", "JokiResizableHandle"],
    helpers: ["createResizableController"],
    anatomy: `<JokiResizable orientation="horizontal">
  <JokiResizablePanel id="nav" :default-size="35" :min-size="20" collapsible>Sidebar</JokiResizablePanel>
  <JokiResizableHandle aria-label="Resize sidebar" />
  <JokiResizablePanel id="main" :min-size="30">Main</JokiResizablePanel>
</JokiResizable>`,
    props: [
      { name: "v-model:layout / defaultLayout", part: "JokiResizable", type: "number[]", description: "Panel sizes in percentages." },
      { name: "orientation / step / largeStep", part: "JokiResizable", type: '"horizontal" | "vertical" / number', default: '"horizontal" / 1 / 10', description: "Flex axis and keyboard resize steps." },
      { name: "autoSaveId", part: "JokiResizable", type: "string", description: "Persists committed panel sizes to storage." },
      { name: "defaultSize / minSize / maxSize / collapsible", part: "JokiResizablePanel", type: "number | string / boolean", description: "Percent or px/rem bounds and collapsible flag." },
    ],
    dataAttrs: [
      state("Indicates whether a panel has collapsed.", "expanded", "collapsed"),
      state("Tracks interaction with a resize handle.", "idle", "hovering", "dragging"),
      orientation, "data-disabled",
    ],
    cssVars: ["--joki-resizable-panel-size"],
    keyboard: [
      { key: "Arrow keys / Shift+Arrow", action: "Resizes neighbouring panels by step or largeStep." },
      { key: "Home / End", action: "Jumps panel to minSize or maxSize." },
      { key: "Enter", action: "Toggles collapse on collapsible panel." },
      { key: "Escape (while dragging)", action: "Cancels active pointer drag and restores size." },
    ],
  },
  {
    slug: "scroll-area",
    name: "Scroll Area",
    category: "layout-display",
    pattern: "Scrollable region",
    summary: "Native scroller with custom overlay scrollbars, draggable thumbs, RTL support, stick-to-end streaming, and overflow edge CSS variables.",
    parts: [
      "JokiScrollArea",
      "JokiScrollAreaViewport",
      "JokiScrollAreaContent",
      "JokiScrollAreaScrollbar",
      "JokiScrollAreaThumb",
      "JokiScrollAreaCorner",
      "JokiScrollAreaScrollToEnd",
    ],
    anatomy: `<JokiScrollArea type="hover">
  <JokiScrollAreaViewport aria-label="Log">
    <JokiScrollAreaContent>…</JokiScrollAreaContent>
  </JokiScrollAreaViewport>
  <JokiScrollAreaScrollbar orientation="vertical">
    <JokiScrollAreaThumb />
  </JokiScrollAreaScrollbar>
</JokiScrollArea>`,
    props: [
      { name: "type", part: "JokiScrollArea", type: '"auto" | "always" | "scroll" | "hover"', default: '"hover"', description: "Controls when custom scrollbars become visible." },
      { name: "scrollHideDelay", part: "JokiScrollArea", type: "number", default: "600", description: "Hide delay in ms after hover or scroll ends." },
      { name: "stickToEnd", part: "JokiScrollArea", type: "boolean", default: "false", description: "Auto-follows growing content until user scrolls away." },
    ],
    dataAttrs: [
      state("Style the part when it appears or disappears.", "visible", "hidden"),
      "data-overflow-x", "data-overflow-y", "data-at-start", "data-at-end", "data-scrolling", "data-dragging",
    ],
    cssVars: [
      "--joki-scroll-area-thumb-width",
      "--joki-scroll-area-thumb-height",
      "--joki-scroll-area-thumb-offset",
      "--joki-scroll-area-progress-y",
      "--joki-scroll-area-overflow-y-start",
      "--joki-scroll-area-overflow-y-end",
    ],
    keyboard: [{ key: "Arrow / PageUp / PageDown", action: "Scrolls viewport natively when focused (gets tabindex='0' when overflowing)." }],
  },
  {
    slug: "segmented-control",
    name: "Segmented Control",
    category: "layout-display",
    pattern: "Radio group",
    summary: "Radio-group button bar with a smoothly measured moving indicator (--joki-segmented-control-indicator-*) and form integration.",
    parts: ["JokiSegmentedControl", "JokiSegmentedControlItem", "JokiSegmentedControlIndicator"],
    anatomy: `<JokiSegmentedControl v-model="view" aria-label="View">
  <JokiSegmentedControlIndicator />
  <JokiSegmentedControlItem value="list">List</JokiSegmentedControlItem>
  <JokiSegmentedControlItem value="grid">Grid</JokiSegmentedControlItem>
</JokiSegmentedControl>`,
    props: [
      { name: "v-model / defaultValue", part: "JokiSegmentedControl", type: "string | null", description: "Selected segment value." },
      { name: "orientation / loop", part: "JokiSegmentedControl", type: '"horizontal" | "vertical" / boolean', default: '"horizontal" / true', description: "Arrow navigation axis and wrap." },
      { name: "followHover", part: "JokiSegmentedControlIndicator", type: "boolean", default: "false", description: "Tracks hovered item in addition to checked item." },
    ],
    dataAttrs: [
      checked,
      state("Controls the segment indicator.", "visible", "hidden"),
      attribute("data-activation-direction", "Direction the indicator travelled between segments.", "none", "up", "down", "left", "right"),
      orientation,
    ],
    cssVars: ["--joki-segmented-control-indicator-left", "--joki-segmented-control-indicator-top", "--joki-segmented-control-indicator-width", "--joki-segmented-control-indicator-height"],
    keyboard: [{ key: "Arrow keys", action: "Moves focus and switches selected segment (RTL-aware)." }],
  },
  {
    slug: "avatar",
    name: "Avatar",
    category: "layout-display",
    pattern: "Avatar",
    summary: "User image with synchronous cache resolution, smooth src transitions, and configurable delayed fallback.",
    parts: ["JokiAvatar", "JokiAvatarImage", "JokiAvatarFallback"],
    anatomy: `<JokiAvatar>
  <JokiAvatarImage src="/avatar.png" alt="Ada Lovelace" />
  <JokiAvatarFallback :delay="250">AL</JokiAvatarFallback>
</JokiAvatar>`,
    props: [
      { name: "@loading-status-change", part: "JokiAvatar", type: "(status, details) => void", description: "Emits idle, loading, loaded, or error." },
      { name: "delay", part: "JokiAvatarFallback", type: "number", default: "0", description: "Milliseconds to wait before showing fallback so cached images never flash." },
    ],
    dataAttrs: [state("Tracks the image request and its outcome.", "idle", "loading", "loaded", "error")],
    keyboard: [],
  },
  {
    slug: "progress",
    name: "Progress",
    category: "layout-display",
    pattern: "Progressbar",
    summary: "Determinate or indeterminate WAI-ARIA progressbar publishing --joki-progress-percent and Intl-formatted aria-valuetext.",
    parts: ["JokiProgress", "JokiProgressTrack", "JokiProgressIndicator", "JokiProgressLabel", "JokiProgressValue"],
    anatomy: `<JokiProgress :value="64">
  <JokiProgressLabel>Uploading</JokiProgressLabel>
  <JokiProgressValue />
  <JokiProgressTrack><JokiProgressIndicator /></JokiProgressTrack>
</JokiProgress>`,
    props: [
      { name: "value", part: "JokiProgress", type: "number | null", default: "null", description: "Value between min and max; null renders indeterminate state." },
      { name: "min / max", part: "JokiProgress", type: "number", default: "0 / 100", description: "Progress bounds." },
      { name: "format / locale", part: "JokiProgress", type: "GaugeFormat / string", default: "{ style: 'percent' }", description: "Formats aria-valuetext and JokiProgressValue." },
    ],
    dataAttrs: [state("Style unknown, in-progress and completed work.", "indeterminate", "progressing", "complete")],
    cssVars: ["--joki-progress-percent"],
    keyboard: [],
  },
  {
    slug: "meter",
    name: "Meter",
    category: "layout-display",
    pattern: "Meter",
    summary: "Scalar gauge (role='meter') with clamped ARIA values, Intl formatting, and --joki-meter-percent.",
    parts: ["JokiMeter", "JokiMeterTrack", "JokiMeterIndicator", "JokiMeterLabel", "JokiMeterValue"],
    anatomy: `<JokiMeter :value="72" :min="0" :max="100">
  <JokiMeterLabel>Storage used</JokiMeterLabel>
  <JokiMeterValue />
  <JokiMeterTrack><JokiMeterIndicator /></JokiMeterTrack>
</JokiMeter>`,
    props: [
      { name: "value", part: "JokiMeter", type: "number", description: "Scalar reading clamped between min and max." },
      { name: "min / max", part: "JokiMeter", type: "number", default: "0 / 100", description: "Gauge bounds." },
      { name: "format / locale", part: "JokiMeter", type: "GaugeFormat / string", default: "{ style: 'percent' }", description: "Formats value text." },
    ],
    dataAttrs: [],
    cssVars: ["--joki-meter-percent"],
    keyboard: [],
  },
  {
    slug: "separator",
    name: "Separator",
    category: "layout-display",
    pattern: "Separator",
    summary: "Non-focusable horizontal or vertical WAI-ARIA divider with optional decorative role='none' mode.",
    parts: ["JokiSeparator"],
    anatomy: `<JokiSeparator orientation="horizontal" />
<JokiSeparator orientation="vertical" decorative />`,
    props: [
      { name: "orientation", part: "JokiSeparator", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "Reflected in aria-orientation and data-orientation." },
      { name: "decorative", part: "JokiSeparator", type: "boolean", default: "false", description: "Sets role='none' to hide purely visual dividers from assistive tech." },
      { name: "as", part: "JokiSeparator", type: "string", default: '"div"', description: "Element tag (supports void 'hr')." },
    ],
    dataAttrs: [orientation],
    keyboard: [],
  },
  {
    slug: "timeline",
    name: "Timeline",
    category: "layout-display",
    pattern: "List / feed",
    summary: "Chronological event list or WAI-ARIA feed with single roving tab stop, status markers, and PageUp/PageDown article jumps.",
    parts: [
      "JokiTimeline",
      "JokiTimelineItem",
      "JokiTimelineMarker",
      "JokiTimelineConnector",
      "JokiTimelineTime",
      "JokiTimelineTitle",
      "JokiTimelineDescription",
    ],
    anatomy: `<JokiTimeline aria-label="Deployment">
  <JokiTimelineItem value="build" status="complete">
    <JokiTimelineMarker />
    <JokiTimelineConnector />
    <JokiTimelineTitle>Built bundle</JokiTimelineTitle>
    <JokiTimelineTime datetime="2026-12-30">10:02</JokiTimelineTime>
    <JokiTimelineDescription>7.0 kB gzipped</JokiTimelineDescription>
  </JokiTimelineItem>
</JokiTimeline>`,
    props: [
      { name: "orientation", part: "JokiTimeline", type: '"vertical" | "horizontal"', default: '"vertical"', description: "Arrow navigation axis." },
      { name: "loop", part: "JokiTimeline", type: "boolean", default: "true", description: "Wraps roving focus across items." },
      { name: "feed", part: "JokiTimeline", type: "boolean", default: "false", description: "Switches to WAI-ARIA role='feed' and role='article'." },
      { name: "status", part: "JokiTimelineItem", type: '"complete" | "current" | "upcoming"', description: "Sets data-state and aria-current='step' on current." },
    ],
    dataAttrs: [stepState, orientation, "data-first", "data-last"],
    cssVars: ["--joki-timeline-count", "--joki-timeline-index"],
    keyboard: [
      { key: "Arrow keys / Home / End", action: "Moves roving focus between timeline events." },
      { key: "PageDown / PageUp (feed)", action: "Jumps between articles even from interactive controls inside." },
    ],
  },
];
