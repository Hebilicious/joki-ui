import type { Attribute, flags, properties } from "./style-hooks.ts";

export type ComponentCategoryId =
  | "overlays"
  | "selection"
  | "forms"
  | "datetime-color"
  | "navigation"
  | "layout-display";

export interface ComponentCategoryMeta {
  readonly id: ComponentCategoryId;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
}

export interface PropRow {
  readonly name: string;
  readonly part: string;
  readonly type: string;
  readonly default?: string;
  readonly description: string;
}

export interface KeyRow {
  readonly key: string;
  readonly action: string;
}

export interface ComponentDoc {
  readonly slug: string;
  readonly name: string;
  readonly category: ComponentCategoryId;
  readonly pattern: string;
  readonly summary: string;
  readonly parts: readonly string[];
  readonly helpers?: readonly string[];
  readonly anatomy: string;
  readonly props: readonly PropRow[];
  readonly dataAttrs: readonly (Attribute | keyof typeof flags)[];
  readonly cssVars?: readonly (keyof typeof properties)[];
  readonly keyboard: readonly KeyRow[];
  readonly notes?: readonly string[];
}

export interface NavItem {
  readonly path: string;
  readonly title: string;
  readonly group: string;
}
