import { guides } from "../nav.ts";
import { datetimeColorCatalog } from "./datetime-color.ts";
import { formsCatalog } from "./forms.ts";
import { layoutDisplayCatalog } from "./layout-display.ts";
import { navigationCatalog } from "./navigation.ts";
import { overlaysCatalog } from "./overlays.ts";
import { selectionCatalog } from "./selection.ts";
import type { ComponentCategoryMeta, ComponentDoc, NavItem } from "./types.ts";

export type { ComponentCategoryId, ComponentCategoryMeta, ComponentDoc, KeyRow, NavItem, PropRow } from "./types.ts";

export const categoryMeta: readonly ComponentCategoryMeta[] = [
  {
    id: "overlays",
    label: "Overlays & Popups",
    shortLabel: "Overlays",
    description: "Native top-layer dialogs, drawers, popovers, menus, tooltips, and toasts.",
  },
  {
    id: "selection",
    label: "Selection & Search",
    shortLabel: "Selection",
    description: "Selects, comboboxes, autocompletes, command palettes, listboxes, trigger menus, and trees.",
  },
  {
    id: "forms",
    label: "Forms & Inputs",
    shortLabel: "Forms",
    description: "Constraint-validated fields, inputs, OTP, file upload, token editors, checkboxes, radios, switches, sliders, and ratings.",
  },
  {
    id: "datetime-color",
    label: "Date, Time & Color",
    shortLabel: "Date & Color",
    description: "Zero-dep ISO 8601 calendars, segmented date/time inputs, date pickers, and gamut-aware color pickers.",
  },
  {
    id: "navigation",
    label: "Navigation & Actions",
    shortLabel: "Navigation",
    description: "Navigation menus, tabs, pagination, steppers, toolbars, buttons, and toggle groups.",
  },
  {
    id: "layout-display",
    label: "Disclosure, Layout & Display",
    shortLabel: "Layout & Display",
    description: "Accordions, collapsibles, carousels, split panes, scroll areas, segmented controls, avatars, gauges, separators, and timelines.",
  },
];

export const componentCatalog: readonly ComponentDoc[] = [
  ...overlaysCatalog,
  ...selectionCatalog,
  ...formsCatalog,
  ...datetimeColorCatalog,
  ...navigationCatalog,
  ...layoutDisplayCatalog,
];

export const componentBySlug = new Map<string, ComponentDoc>(
  componentCatalog.map((component) => [component.slug, component]),
);

export const categoryGroups = categoryMeta.map((meta) => ({
  meta,
  items: componentCatalog.filter((item) => item.category === meta.id),
}));

export const allNavItems: readonly NavItem[] = [
  ...guides,
  { path: "/components/", title: "All Components", group: "Components" },
  ...componentCatalog.map((item) => ({
    path: `/components/${item.slug}/`,
    title: item.name,
    group: categoryMeta.find((c) => c.id === item.category)?.shortLabel ?? "Components",
  })),
];
