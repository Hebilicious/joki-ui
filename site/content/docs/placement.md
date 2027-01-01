---
title: Placement
description: Position top-layer popups beside triggers or carets using script geometry or native CSS anchor positioning.
---

# Placement

Every anchored popup (`JokiPopover`, `JokiMenu`, `JokiSelect`, `JokiCombobox`, `JokiAutocomplete`, `JokiHoverCard`, `JokiTooltip`, `JokiDatePicker`, `JokiNavigationMenuContent`, `JokiNavigationMenuViewport`, `JokiTriggerMenu`) accepts a `placement` prop of type `PlacementOptions`.

## `PlacementOptions`

```ts
interface PlacementOptions {
  side?: "top" | "right" | "bottom" | "left"; // default: "bottom"
  align?: "start" | "center" | "end";         // default: "center"
  offset?: number;                            // px gap from anchor
  padding?: number;                           // px viewport edge margin
  strategy?: "script" | "css";                // default: "script"
}
```

A popup opens on `side` when it fits, flips to the opposite side when only the opposite side fits, aligns along the anchor by `align`, stays `offset` pixels away, and clamps inside `padding`.

## `script` vs `css` strategy

- **`strategy: "script"` (default)**: measures the anchor and panel on open, scroll, and resize, clamping strictly within the viewport padding and supporting virtual point anchors (such as context menus and caret rectangles in `JokiTriggerMenu`).
- **`strategy: "css"`**: delegates positioning to native CSS Anchor Positioning (`anchor-name`, `position-anchor`, `position-area`, `position-try-fallbacks`) with zero layout measurements and zero scroll listeners. Falls back automatically to `"script"` for virtual point anchors or browsers without CSS anchor positioning.

```vue
<JokiPopover :placement="{ side: 'bottom', align: 'start', offset: 8, padding: 12, strategy: 'css' }">
  <JokiPopoverTrigger>Options</JokiPopoverTrigger>
  <JokiPopoverContent class="panel">CSS anchor positioned.</JokiPopoverContent>
</JokiPopover>
```

## Published CSS variables

Both strategies publish three variables on the content panel:

- `--joki-anchor-width`: trigger width, useful for `min-width: var(--joki-anchor-width)` on selects and comboboxes.
- `--joki-available-height`: available vertical room on the resolved side for `max-height`.
- `--joki-transform-origin`: edge facing the anchor for scale/fade entrance animations.
