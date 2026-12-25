import type { InjectionKey } from "vue";
import type { PartElements } from "../shared/context.js";
import type { TextField } from "./caret.js";
import type { TriggerFilter, TriggerMatch, TriggerRule } from "./trigger-match.js";
import type {
  TriggerItemsLoader,
  TriggerMenuAsyncStatus,
  TriggerMenuItemLike,
  TriggerMenuOpenChangeReason,
  TriggerMenuQueryChangeReason,
} from "./trigger-menu-machine.js";

export interface JokiTriggerMenuItemData extends TriggerMenuItemLike {
  readonly value: string;
  readonly label: string;
  readonly keywords?: readonly string[];
  readonly disabled?: boolean;
}

export interface TriggerDefinitionBase<Item extends JokiTriggerMenuItemData = JokiTriggerMenuItemData>
  extends TriggerRule {
  /** Formats the replacement text. Defaults to `${match.trigger}${item.label} `. */
  readonly insert?: (item: Item, details: { readonly match: TriggerMatch }) => string;
}

export interface StaticTriggerDefinition<Item extends JokiTriggerMenuItemData = JokiTriggerMenuItemData>
  extends TriggerDefinitionBase<Item> {
  readonly items: readonly Item[];
  /** How typing filters `items`. Defaults to `"contains"`. */
  readonly filter?: TriggerFilter<Item>;
  readonly debounce?: never;
}

export interface AsyncTriggerDefinition<Item extends JokiTriggerMenuItemData = JokiTriggerMenuItemData>
  extends TriggerDefinitionBase<Item> {
  readonly items: TriggerItemsLoader<Item>;
  /** Milliseconds to debounce loader calls. Defaults to `0`. */
  readonly debounce?: number;
  readonly filter?: never;
}

export type TriggerDefinition<Item extends JokiTriggerMenuItemData = JokiTriggerMenuItemData> =
  | StaticTriggerDefinition<Item>
  | AsyncTriggerDefinition<Item>;

export interface TriggerMenuOpenChangeDetails {
  readonly reason: TriggerMenuOpenChangeReason;
  readonly trigger: string | null;
}

export interface TriggerMenuQueryChangeDetails {
  readonly reason: TriggerMenuQueryChangeReason;
  readonly trigger: string;
}

export interface TriggerMenuSelectDetails<Item extends JokiTriggerMenuItemData = JokiTriggerMenuItemData> {
  readonly trigger: string;
  readonly match: TriggerMatch;
  readonly item: Item;
  readonly event?: Event | undefined;
  /** Replaces the matched range with custom text instead of the default insertion. */
  readonly insert: (content: string) => void;
  /** Skips the default insertion. */
  readonly preventDefault: () => void;
  readonly defaultPrevented: boolean;
}

export interface TriggerMenuFamily {
  readonly elements: PartElements;
  readonly isOpen: () => boolean;
  readonly isMounted: () => boolean;
  readonly isSettling: () => boolean;
  readonly isEmpty: () => boolean;
  readonly isLoading: () => boolean;
  readonly status: () => TriggerMenuAsyncStatus;
  readonly trigger: () => string | null;
  readonly query: () => string;
  readonly count: () => number;
  readonly match: () => TriggerMatch | null;
  readonly listed: () => boolean;
  readonly panelId: string;
  readonly listId: string;
  registerField(element: TextField | null): void;
  registerList(): () => void;
  registerEmpty(): () => void;
  syncExternalValue(value: string): void;
  close(reason?: TriggerMenuOpenChangeReason): void;
  dismiss(reason?: TriggerMenuOpenChangeReason): void;
  inputBindings(kind: "input" | "textarea"): Record<string, unknown>;
  contentBindings(): Record<string, unknown>;
  listBindings(): Record<string, unknown>;
  itemBindings(index: number): Record<string, unknown>;
}

export const TRIGGER_MENU: InjectionKey<TriggerMenuFamily> = Symbol("joki-trigger-menu");
