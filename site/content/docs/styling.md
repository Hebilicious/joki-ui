---
title: Styling & Top Layer
description: Style joki-ui parts with data-state attributes, --joki-* CSS custom properties, exit animations, and RTL support.
---

# Styling & Top Layer

joki-ui ships zero CSS. Every part renders its own element and exposes deterministic `data-*` attributes and `--joki-*` CSS custom properties so you can style with plain CSS, CSS Modules, Tailwind, or CSSForge.

## State attributes (`data-state` and `data-*`)

joki-ui uses a consistent state vocabulary across all 53 families:

| Attribute | Values | Where |
| --- | --- | --- |
| `data-state` | `"open" \| "closed"` | Dialog, AlertDialog, Drawer, Popover, HoverCard, Tooltip, Menu, Select, Combobox, Autocomplete, NavigationMenu, Collapsible, Accordion, Toast |
| `data-state` | `"checked" \| "unchecked" \| "indeterminate"` | Checkbox, Switch, Radio, SegmentedControl, ListboxOption, MenuCheckboxItem, MenuRadioItem |
| `data-state` | `"active" \| "inactive"` | TabsTab, TabsPanel, CarouselItem, CarouselIndicator |
| `data-state` | `"on" \| "off"` | Toggle |
| `data-highlighted` | present | Focused/hovered option or item in Menu, Select, Combobox, Autocomplete, Command, Listbox, TriggerMenu, Rating |
| `data-disabled` | present | Disabled triggers, inputs, items, and fields |
| `data-side` | `"top" \| "right" \| "bottom" \| "left"` | Anchored popups and Drawer |
| `data-orientation` | `"horizontal" \| "vertical"` | Tabs, Toolbar, Menubar, NavigationMenu, Slider, Resizable, Stepper, Separator, Timeline |

## Top-layer popups

Modal surfaces (`JokiDialog`, `JokiAlertDialog`, `JokiDrawer`) use native `<dialog>` + `showModal()`. Non-modal popups (`JokiPopover`, `JokiHoverCard`, `JokiTooltip`, `JokiMenu`, `JokiSelect`, `JokiCombobox`, `JokiAutocomplete`, `JokiDatePicker`, `JokiNavigationMenu`, `JokiTriggerMenu`, `JokiToastRegion`) use `popover="manual"`.

Because every popup opens in the browser's top layer:

- Ancestor `overflow: hidden`, `transform`, `filter`, and `z-index` stacking contexts cannot clip them.
- Popups opened inside a `<dialog>` automatically stack above that dialog.
- Use `promoteToTopLayer(el)` and `leaveTopLayer(el)` when a custom element must stack above an open popup.

## Animations and exit presence

Components with exit transitions (`JokiDrawer`, `JokiHoverCard`, `JokiNavigationMenu`, `JokiToast`, `JokiCheckboxIndicator`) keep `data-state="closed"` mounted until CSS animations or transitions finish, and exit immediately under `prefers-reduced-motion: reduce`.

```css title="panel.css"
.panel[data-state="open"] {
  animation: panel-in 140ms cubic-bezier(0.16, 1, 0.3, 1);
  transform-origin: var(--joki-transform-origin);
}

@keyframes panel-in {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
```

## CSS custom properties

| Variable | Published by |
| --- | --- |
| `--joki-anchor-width`, `--joki-available-height`, `--joki-transform-origin` | All anchored popups |
| `--joki-panel-height` | `JokiCollapsible`, `JokiAccordion` |
| `--joki-indicator-{left,right,top,bottom,width,height}` | `JokiSegmentedControlIndicator` |
| `--joki-slider-range-start`, `--joki-slider-range-size`, `--joki-slider-thumb-position` | `JokiSlider` |
| `--joki-progress-percent` / `--joki-meter-percent` | `JokiProgress` / `JokiMeter` |
| `--joki-drawer-progress` | `JokiDrawerContent` |
| `--joki-toast-count`, `--joki-toast-index`, `--joki-toast-swipe-{x,y}` | `JokiToastRegion` / `JokiToast` |
| `--joki-resizable-panel-size` | `JokiResizablePanel` |
| `--joki-scroll-area-*` | `JokiScrollArea` |

## Right-to-left (RTL)

Every component reads computed `direction` (`dir="rtl"` on `<html>` or any ancestor) automatically: horizontal arrow keys, slider drag axes, calendar week direction, stepper/tabs roving focus, toast swipe edges, and drawer inline sides swap without extra props. Try the **RTL** toggle in the header of this site to test any demo live.
