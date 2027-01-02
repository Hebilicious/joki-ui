export interface Attribute {
  readonly name: string;
  readonly description: string;
  readonly values: readonly string[];
}

export const attribute = (name: string, description: string, ...values: string[]): Attribute => ({
  name,
  description,
  values,
});

export const state = (description: string, ...values: string[]) => attribute("data-state", description, ...values);

export const expanded = state("Style the trigger and its content as the surface opens or closes.", "open", "closed");
export const checked = state("Distinguish the selected control or option from the rest.", "checked", "unchecked");
export const orientation = attribute("data-orientation", "Match the layout to the interaction axis.", "horizontal", "vertical");
export const side = attribute("data-side", "Requested placement side (use data-resolved-side for the flipped side under script placement).", "top", "right", "bottom", "left");
export const resolvedSide = attribute("data-resolved-side", "Resolved side after viewport collision flips under script placement.", "top", "right", "bottom", "left");
export const align = attribute("data-align", "Requested logical alignment along the anchor cross axis.", "start", "center", "end");
export const status = attribute("data-status", "Distinguish loading and error feedback from the idle list.", "idle", "loading", "error");
export const segmentState = state("Indicates how much of the input has been entered.", "empty", "partial", "filled");
export const stepState = state("Mark completed steps, the current step and steps still ahead.", "complete", "current", "upcoming");

export const flags = {
  "data-at-bound": "The stepper has reached its minimum or maximum.",
  "data-at-end": "The viewport has reached the end of its content.",
  "data-at-start": "The viewport is at the start of its content.",
  "data-caps-lock": "Caps Lock is on while the password field has focus.",
  "data-current": "Marks the link to the current page.",
  "data-disabled": "The control or item is disabled.",
  "data-drag-accept": "The drop zone can accept the dragged files.",
  "data-drag-reject": "The drop zone cannot accept the dragged files.",
  "data-dragging": "A drag is in progress.",
  "data-drawer-no-drag": "Set on a child to keep presses there from dragging the drawer.",
  "data-error": "The item’s asynchronous action failed.",
  "data-fake-caret": "Draw a caret in the active slot.",
  "data-filled": "The field or slot contains a value.",
  "data-first": "Marks the first event in the timeline.",
  "data-focused": "The associated field has focus.",
  "data-highlighted": "Marks the active item during pointer or keyboard navigation.",
  "data-instant": "The tooltip opened without waiting for the hover delay.",
  "data-invalid": "The value failed validation.",
  "data-last": "Marks the final event in the timeline.",
  "data-masked": "The slot hides its character.",
  "data-nested": "The menu is nested inside another navigation menu.",
  "data-outside": "The date belongs to an adjacent month.",
  "data-overflow-x": "Content extends beyond the viewport horizontally.",
  "data-overflow-y": "Content extends beyond the viewport vertically.",
  "data-pending": "The action is still in progress.",
  "data-preview": "The day is in the range being previewed.",
  "data-range-end": "Marks the last day of the range.",
  "data-range-middle": "Marks days between the range boundaries.",
  "data-range-start": "Marks the first day of the range.",
  "data-readonly": "The value can be read but cannot be edited.",
  "data-required": "The form requires a value.",
  "data-scrolling": "The viewport is scrolling.",
  "data-today": "Marks today on the calendar.",
  "data-unavailable": "The day is unavailable for selection.",
  "data-unresolved": "The token has no resolved reference.",
  "data-unsupported": "The browser lacks the EyeDropper API.",
  "data-valid": "The field passed validation.",
  "data-visible": "The active item indicator is visible.",
};

export const properties = {
  "--joki-anchor-width": ["length", "Match the width of the panel to its trigger."],
  "--joki-available-height": ["length", "Limit the panel height to the available space."],
  "--joki-transform-origin": ["position", "Scale the panel from the edge facing its anchor."],
  "--joki-drawer-progress": ["0–1", "Track the fraction of the drawer dragged toward dismissal."],
  "--joki-toast-count": ["integer", "Number of active notifications in the region."],
  "--joki-toast-index": ["integer", "Position of this toast in the stack."],
  "--joki-toast-swipe-x": ["px", "Horizontal displacement during a swipe."],
  "--joki-toast-swipe-y": ["px", "Vertical displacement during a swipe."],
  "--joki-otp-input-length": ["integer", "Number of available code slots."],
  "--joki-otp-input-index": ["integer", "Position of the current slot."],
  "--joki-otp-input-badge-space": ["length", "Reserve room for a password manager badge. Defaults to 40px."],
  "--joki-slider-range-start": ["%", "Offset of the filled range from the start of the track."],
  "--joki-slider-range-size": ["%", "Length of the filled range along the track."],
  "--joki-slider-thumb-position": ["%", "Place each thumb at its current value."],
  "--joki-rating-fill": ["0–1", "Fraction of this rating item to fill."],
  "--joki-color-picker-color": ["color", "Paint a preview of the current color or swatch."],
  "--joki-color-picker-area-background": ["background", "Paint the two-dimensional color plane."],
  "--joki-color-picker-area-x": ["%", "Horizontal thumb position from the inline start of the plane."],
  "--joki-color-picker-area-y": ["%", "Vertical thumb position from the top of the plane."],
  "--joki-color-picker-slider-background": ["gradient", "Show the available range of the channel."],
  "--joki-color-picker-slider-thumb-position": ["%", "Position the thumb at the current channel value."],
  "--joki-navigation-menu-viewport-width": ["px", "Animate the viewport to the active panel’s width."],
  "--joki-navigation-menu-viewport-height": ["px", "Animate the viewport to the active panel’s height."],
  "--joki-navigation-menu-active-item-left": ["px", "Left offset of the active navigation item."],
  "--joki-navigation-menu-active-item-top": ["px", "Top offset of the active navigation item."],
  "--joki-navigation-menu-active-item-width": ["px", "Width of the active navigation item."],
  "--joki-navigation-menu-active-item-height": ["px", "Height of the active navigation item."],
  "--joki-collapsible-panel-height": ["px", "Measured content height for expansion and collapse animations."],
  "--joki-carousel-display": ["display", "Set the layout of the slides. Defaults to flex."],
  "--joki-carousel-progress": ["0–1", "Scroll progress through the carousel."],
  "--joki-carousel-interval": ["ms", "Time between automatic page changes."],
  "--joki-carousel-item-progress": ["−1 to 1", "Slide displacement relative to the current page."],
  "--joki-resizable-panel-size": ["%", "Share of the layout occupied by this panel."],
  "--joki-scroll-area-thumb-width": ["px", "Width of the horizontal scrollbar thumb."],
  "--joki-scroll-area-thumb-height": ["px", "Height of the vertical scrollbar thumb."],
  "--joki-scroll-area-thumb-offset": ["px", "Move the thumb along its track."],
  "--joki-scroll-area-progress-y": ["0–1", "Vertical scroll progress through the content."],
  "--joki-scroll-area-overflow-y-start": ["px", "Amount of content above the viewport."],
  "--joki-scroll-area-overflow-y-end": ["px", "Amount of content below the viewport."],
  "--joki-segmented-control-indicator-left": ["px", "Left offset of the active segment."],
  "--joki-segmented-control-indicator-top": ["px", "Top offset of the active segment."],
  "--joki-segmented-control-indicator-width": ["px", "Match the indicator width to the active segment."],
  "--joki-segmented-control-indicator-height": ["px", "Match the indicator height to the active segment."],
  "--joki-progress-percent": ["%", "Set the length of the determinate progress indicator."],
  "--joki-meter-percent": ["%", "Show the value relative to the meter bounds."],
  "--joki-timeline-count": ["integer", "Number of registered timeline events."],
  "--joki-timeline-index": ["integer", "Zero-based position of this timeline event."],
} satisfies Record<string, [value: string, description: string]>;
