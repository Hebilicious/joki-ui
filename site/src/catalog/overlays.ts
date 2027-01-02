import { align, attribute, checked, expanded, orientation, resolvedSide, side, state } from "./style-hooks.ts";
import type { ComponentDoc } from "./types.ts";

export const overlaysCatalog: readonly ComponentDoc[] = [
  {
    slug: "dialog",
    name: "Dialog",
    category: "overlays",
    pattern: "Modal dialog",
    summary: "Modal window built on native <dialog> in the browser's top layer with focus trapping, scroll lock, nesting, and pre-hydration adoption.",
    parts: ["JokiDialog", "JokiDialogTrigger", "JokiDialogContent", "JokiDialogTitle", "JokiDialogDescription", "JokiDialogClose"],
    anatomy: `<JokiDialog v-model:open="open">
  <JokiDialogTrigger>Open</JokiDialogTrigger>
  <JokiDialogContent has-title has-description>
    <JokiDialogTitle>Title</JokiDialogTitle>
    <JokiDialogDescription>Description</JokiDialogDescription>
    <JokiDialogClose>Close</JokiDialogClose>
  </JokiDialogContent>
</JokiDialog>`,
    props: [
      { name: "v-model:open", part: "JokiDialog", type: "boolean", default: "false", description: "Controlled open state of the modal dialog." },
      { name: "dismissible", part: "JokiDialog", type: "boolean", default: "true", description: "Whether Escape and backdrop clicks close the dialog." },
      { name: "has-title", part: "JokiDialogContent", type: "boolean", default: "false", description: "Includes aria-labelledby in SSR HTML before hydration." },
      { name: "has-description", part: "JokiDialogContent", type: "boolean", default: "false", description: "Includes aria-describedby in SSR HTML before hydration." },
    ],
    dataAttrs: [expanded],
    keyboard: [
      { key: "Tab / Shift+Tab", action: "Cycles focus within the modal dialog." },
      { key: "Escape", action: "Closes the innermost open dialog when dismissible." },
    ],
    notes: [
      "Opens via native showModal(), placing the dialog in the top layer with automatic inert background.",
      "Adopts a dialog opened before hydration via joki-ui/early openDialogOnInput.",
    ],
  },
  {
    slug: "alert-dialog",
    name: "Alert Dialog",
    category: "overlays",
    pattern: "Alert dialog",
    summary: "Interrupting confirmation modal on native <dialog role='alertdialog'> that ignores backdrop clicks and focuses the safe close action first.",
    parts: ["JokiAlertDialog", "JokiAlertDialogTrigger", "JokiAlertDialogContent", "JokiAlertDialogTitle", "JokiAlertDialogDescription", "JokiAlertDialogClose"],
    anatomy: `<JokiAlertDialog v-model:open="open">
  <JokiAlertDialogTrigger>Delete</JokiAlertDialogTrigger>
  <JokiAlertDialogContent has-title has-description>
    <JokiAlertDialogTitle>Delete item?</JokiAlertDialogTitle>
    <JokiAlertDialogDescription>This cannot be undone.</JokiAlertDialogDescription>
    <JokiAlertDialogClose>Cancel</JokiAlertDialogClose>
  </JokiAlertDialogContent>
</JokiAlertDialog>`,
    props: [
      { name: "v-model:open", part: "JokiAlertDialog", type: "boolean", default: "false", description: "Controlled open state." },
      { name: "dismissible", part: "JokiAlertDialog", type: "boolean", default: "true", description: "Whether Escape closes the alert dialog; backdrop clicks never close it." },
      { name: "has-title / has-description", part: "JokiAlertDialogContent", type: "boolean", default: "false", description: "Emits aria-labelledby and aria-describedby during SSR." },
    ],
    dataAttrs: [expanded],
    keyboard: [
      { key: "Tab / Shift+Tab", action: "Traps focus inside the alert dialog." },
      { key: "Escape", action: "Closes when dismissible is true." },
    ],
    notes: ["Opening focuses [autofocus] first, else the first tabbable JokiAlertDialogClose (least destructive action)."],
  },
  {
    slug: "drawer",
    name: "Drawer",
    category: "overlays",
    pattern: "Modal dialog",
    summary: "Edge-anchored modal sheet on native <dialog> supporting swipe-to-dismiss physics, exit animations, and any viewport edge.",
    parts: ["JokiDrawer", "JokiDrawerTrigger", "JokiDrawerContent", "JokiDrawerTitle", "JokiDrawerDescription", "JokiDrawerClose"],
    anatomy: `<JokiDrawer v-model:open="open" side="right">
  <JokiDrawerTrigger>Open drawer</JokiDrawerTrigger>
  <JokiDrawerContent has-title>
    <JokiDrawerTitle>Settings</JokiDrawerTitle>
    <JokiDrawerDescription>Configure workspace defaults.</JokiDrawerDescription>
    <JokiDrawerClose>Done</JokiDrawerClose>
  </JokiDrawerContent>
</JokiDrawer>`,
    props: [
      { name: "v-model:open", part: "JokiDrawer", type: "boolean", default: "false", description: "Controlled open state." },
      { name: "side", part: "JokiDrawer", type: '"bottom" | "top" | "left" | "right"', default: '"bottom"', description: "Edge the drawer opens from and swipes toward." },
      { name: "dismissible", part: "JokiDrawer", type: "boolean", default: "true", description: "Allows Escape, backdrop click, and swipe dismissal." },
    ],
    dataAttrs: [expanded, side, "data-dragging", "data-drawer-no-drag"],
    cssVars: ["--joki-drawer-progress"],
    keyboard: [
      { key: "Escape", action: "Closes the drawer when dismissible." },
      { key: "Tab / Shift+Tab", action: "Wraps focus inside the drawer." },
    ],
  },
  {
    slug: "popover",
    name: "Popover",
    category: "overlays",
    pattern: "Dialog or region",
    summary: "Anchored floating panel promoted to the browser's top layer so overflow: hidden and z-index contexts cannot clip it.",
    parts: ["JokiPopover", "JokiPopoverTrigger", "JokiPopoverContent"],
    anatomy: `<JokiPopover v-model:open="open" :placement="{ side: 'bottom', offset: 6 }">
  <JokiPopoverTrigger>Details</JokiPopoverTrigger>
  <JokiPopoverContent aria-label="Details">Content</JokiPopoverContent>
</JokiPopover>`,
    props: [
      { name: "v-model:open", part: "JokiPopover", type: "boolean", default: "false", description: "Controlled open state." },
      { name: "placement", part: "JokiPopover", type: "PlacementOptions", default: "{}", description: "Side, align, offset, padding, and script or CSS anchor strategy." },
      { name: "role", part: "JokiPopover", type: '"dialog" | "region"', default: '"dialog"', description: "ARIA landmark role on the content panel." },
      { name: "focusOnOpen", part: "JokiPopover", type: "boolean", default: "true", description: "Controls whether focus moves into the panel on open." },
      { name: "triggerTogglesOpen", part: "JokiPopover", type: "boolean", default: "true", description: "Whether pressing the trigger toggles open automatically." },
    ],
    dataAttrs: [expanded, side, resolvedSide, align],
    cssVars: ["--joki-anchor-width", "--joki-available-height", "--joki-transform-origin"],
    keyboard: [
      { key: "Enter / Space", action: "Toggles the popover when trigger is focused." },
      { key: "Escape", action: "Closes the popover and restores focus to the trigger." },
    ],
  },
  {
    slug: "hover-card",
    name: "Hover Card",
    category: "overlays",
    pattern: "Hover card",
    summary: "Non-modal preview card in the top layer that opens after pointer hover or keyboard focus with a safe diagonal pointer corridor.",
    parts: ["JokiHoverCard", "JokiHoverCardTrigger", "JokiHoverCardContent"],
    anatomy: `<JokiHoverCard :open-delay="300" :close-delay="200">
  <JokiHoverCardTrigger href="#profile">@hebilicious</JokiHoverCardTrigger>
  <JokiHoverCardContent>Preview card content</JokiHoverCardContent>
</JokiHoverCard>`,
    props: [
      { name: "v-model:open", part: "JokiHoverCard", type: "boolean", default: "false", description: "Controlled open state." },
      { name: "openDelay / closeDelay", part: "JokiHoverCard", type: "number", default: "600 / 300", description: "Delays in milliseconds before opening and closing." },
      { name: "placement", part: "JokiHoverCard", type: "PlacementOptions", default: "{ side: 'bottom', align: 'center' }", description: "Floating position relative to trigger." },
      { name: "role", part: "JokiHoverCard", type: '"region" | "dialog"', default: '"region"', description: "Role on JokiHoverCardContent." },
      { name: "disabled", part: "JokiHoverCard", type: "boolean", default: "false", description: "Prevents opening while keeping the trigger link active." },
    ],
    dataAttrs: [expanded, side, resolvedSide, align],
    cssVars: ["--joki-anchor-width", "--joki-available-height", "--joki-transform-origin"],
    keyboard: [
      { key: "Tab", action: "Flows naturally from trigger into focusable controls inside the card." },
      { key: "Escape", action: "Dismisses the hover card (WCAG 1.4.13)." },
    ],
  },
  {
    slug: "tooltip",
    name: "Tooltip",
    category: "overlays",
    pattern: "Tooltip",
    summary: "Accessible hover and focus tooltip in the top layer coordinated across the page by a shared warm group.",
    parts: ["JokiTooltip", "JokiTooltipTrigger", "JokiTooltipContent"],
    helpers: ["createHoverWarmGroup", "defaultHoverWarmGroup"],
    anatomy: `<JokiTooltip>
  <JokiTooltipTrigger>Hover or focus</JokiTooltipTrigger>
  <JokiTooltipContent>Helpful label</JokiTooltipContent>
</JokiTooltip>`,
    props: [
      { name: "v-model:open", part: "JokiTooltip", type: "boolean", default: "false", description: "Controlled open state." },
      { name: "type", part: "JokiTooltip", type: '"label" | "description"', default: "auto", description: "Wires aria-labelledby for icon buttons or aria-describedby for descriptions." },
      { name: "openDelay / closeDelay", part: "JokiTooltip", type: "number", default: "600 / 0", description: "Hover delays in milliseconds." },
      { name: "warmGroup", part: "JokiTooltip", type: "HoverWarmGroup | null", default: "defaultHoverWarmGroup", description: "Instant switching between neighbouring tooltips within 400ms." },
      { name: "closeOnPress", part: "JokiTooltip", type: "boolean", default: "true", description: "Closes on press; set false for copy buttons showing 'Copied'." },
    ],
    dataAttrs: [expanded, "data-instant", side, resolvedSide, align],
    cssVars: ["--joki-anchor-width", "--joki-available-height", "--joki-transform-origin"],
    keyboard: [
      { key: "Tab / Shift+Tab", action: "Opens on trigger focus without moving focus." },
      { key: "Escape", action: "Closes the tooltip without dismissing an enclosing dialog." },
    ],
  },
  {
    slug: "menu",
    name: "Menu",
    category: "overlays",
    pattern: "Menu button",
    summary: "Action menu and context menu in the top layer with async pending actions, abort signals, checkbox items, and radio groups.",
    parts: ["JokiMenu", "JokiMenuTrigger", "JokiMenuContent", "JokiMenuItem", "JokiMenuCheckboxItem", "JokiMenuRadioGroup", "JokiMenuRadioItem"],
    anatomy: `<JokiMenu @action="runAction">
  <JokiMenuTrigger>Actions</JokiMenuTrigger>
  <JokiMenuContent aria-label="Actions">
    <JokiMenuItem value="rename">Rename</JokiMenuItem>
    <JokiMenuCheckboxItem v-model="pinned">Pinned</JokiMenuCheckboxItem>
    <JokiMenuRadioGroup v-model="sort">
      <JokiMenuRadioItem value="name">Sort by name</JokiMenuRadioItem>
      <JokiMenuRadioItem value="date">Sort by date</JokiMenuRadioItem>
    </JokiMenuRadioGroup>
  </JokiMenuContent>
</JokiMenu>`,
    props: [
      { name: "v-model:open", part: "JokiMenu", type: "boolean", default: "false", description: "Controlled open state." },
      { name: "placement / anchor", part: "JokiMenu", type: "PlacementOptions / PlacementAnchor", default: "trigger", description: "Anchor element or pointer coordinate for context menus." },
      { name: "@action", part: "JokiMenu", type: "(value, { signal }) => void | PromiseLike<unknown>", description: "Async action handler with automatic pending state and AbortSignal on close." },
      { name: "closeOnSelect", part: "JokiMenuItem", type: "boolean", default: "true (false on checkbox/radio)", description: "Controls whether activating the item closes the menu." },
    ],
    dataAttrs: [expanded, side, resolvedSide, align, checked, "data-highlighted", "data-pending", "data-error", "data-disabled"],
    cssVars: ["--joki-anchor-width", "--joki-available-height", "--joki-transform-origin"],
    keyboard: [
      { key: "ArrowDown / ArrowUp", action: "Moves between menu items." },
      { key: "Home / End", action: "Jumps to first or last enabled item." },
      { key: "A–Z", action: "Typeahead jumps to matching item." },
      { key: "Enter / Space", action: "Activates the highlighted item." },
      { key: "Escape / Tab", action: "Closes the menu and returns focus." },
    ],
  },
  {
    slug: "menubar",
    name: "Menubar",
    category: "overlays",
    pattern: "Menubar",
    summary: "Application-style horizontal or vertical menubar coordinating JokiMenu instances with roving focus and diagonal hover corridors.",
    parts: ["JokiMenubar"],
    anatomy: `<JokiMenubar aria-label="Application">
  <JokiMenu>
    <JokiMenuTrigger>File</JokiMenuTrigger>
    <JokiMenuContent><JokiMenuItem>New</JokiMenuItem></JokiMenuContent>
  </JokiMenu>
  <JokiMenu>
    <JokiMenuTrigger>Edit</JokiMenuTrigger>
    <JokiMenuContent><JokiMenuItem>Undo</JokiMenuItem></JokiMenuContent>
  </JokiMenu>
</JokiMenubar>`,
    props: [
      { name: "orientation", part: "JokiMenubar", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "Arrow navigation axis and default menu side." },
      { name: "loop", part: "JokiMenubar", type: "boolean", default: "true", description: "Wraps roving focus and open-menu switching across ends." },
      { name: "disabled", part: "JokiMenubar", type: "boolean", default: "false", description: "Disables all triggers while retaining a single tab stop." },
    ],
    dataAttrs: [orientation, "data-disabled"],
    keyboard: [
      { key: "ArrowLeft / ArrowRight", action: "Moves between triggers (swaps in RTL) and switches open menus." },
      { key: "ArrowDown / Enter / Space", action: "Opens the focused menu at its first item." },
      { key: "ArrowUp", action: "Opens the focused menu at its last item." },
      { key: "Escape", action: "Closes the open menu and returns focus to its trigger." },
    ],
  },
  {
    slug: "toast",
    name: "Toast",
    category: "overlays",
    pattern: "Region & live status",
    summary: "Imperative top-layer toast notifications with pause-on-hover/focus/blur timers, swipe-to-dismiss, F6 jump shortcut, and live announcements.",
    parts: ["JokiToastRegion", "JokiToast", "JokiToastTitle", "JokiToastDescription", "JokiToastAction", "JokiToastClose"],
    helpers: ["toast", "createToaster"],
    anatomy: `<JokiToastRegion v-slot="{ toast: item }">
  <JokiToast>
    <JokiToastTitle />
    <JokiToastDescription />
    <JokiToastAction v-if="item.action" />
    <JokiToastClose>Dismiss</JokiToastClose>
  </JokiToast>
</JokiToastRegion>`,
    props: [
      { name: "toaster", part: "JokiToastRegion", type: "Toaster", default: "toast", description: "Toaster queue to render; use createToaster() for isolated regions." },
      { name: "side / align", part: "JokiToastRegion", type: '"top" | "bottom" / "start" | "center" | "end"', default: '"bottom" / "end"', description: "Viewport edge and alignment (also defines swipe direction)." },
      { name: "maxVisible", part: "JokiToastRegion", type: "number", default: "3", description: "Maximum visible toasts; queued items wait paused." },
      { name: "shortcut", part: "JokiToastRegion", type: "string | null", default: '"F6"', description: "Shortcut to jump focus to the toast region and back." },
    ],
    dataAttrs: [
      state("Style a toast as it enters or leaves the stack.", "open", "closed"),
      attribute("data-type", "Choose a treatment for each notification type.", "default", "success", "error", "info", "warning", "loading"),
      attribute("data-swipe-direction", "Animate the toast out in the direction of dismissal.", "up", "down", "left", "right"),
    ],
    cssVars: ["--joki-toast-count", "--joki-toast-index", "--joki-toast-swipe-x", "--joki-toast-swipe-y"],
    keyboard: [
      { key: "F6", action: "Jumps focus to the newest active toast and toggles back." },
      { key: "Escape", action: "Dismisses the focused dismissible toast." },
    ],
  },
];
