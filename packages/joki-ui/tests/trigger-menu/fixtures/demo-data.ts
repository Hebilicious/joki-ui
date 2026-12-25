import type { JokiTriggerMenuItemData } from "../../../src/index.js";

export interface DemoItem extends JokiTriggerMenuItemData {
  readonly value: string;
  readonly label: string;
  readonly keywords?: readonly string[];
  readonly disabled?: boolean;
}

export const PEOPLE: readonly DemoItem[] = [
  { value: "alice", label: "Alice Smith", keywords: ["eng"] },
  { value: "bob", label: "Bob Jones", keywords: ["design"] },
  { value: "carol", label: "Carol White" },
  { value: "dan", label: "Dan Brown", disabled: true },
  { value: "jose", label: "José García" },
  { value: "yamada", label: "山田太郎" },
];

export const COMMANDS: readonly DemoItem[] = [
  { value: "model", label: "model" },
  { value: "search", label: "search" },
];

export const ISSUES: readonly DemoItem[] = [
  { value: "DEM-12", label: "DEM-12", keywords: ["login", "auth"] },
  { value: "DEM-14", label: "DEM-14", keywords: ["design"] },
  { value: "design", label: "design" },
  { value: "engineering", label: "engineering" },
];
