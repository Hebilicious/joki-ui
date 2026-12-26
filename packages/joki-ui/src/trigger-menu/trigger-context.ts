import type { InjectionKey } from "vue";
import type { PartElements } from "../shared/context.js";
import type { TokenInsert } from "../shared/text-editor.js";
import type { TextField } from "./caret.js";
import type { TriggerFilter, TriggerMatch, TriggerRule } from "./trigger-match.js";
import type {
  JokiTriggerMenuItemData,
  TriggerItemsLoader,
  TriggerMenuAsyncStatus,
  TriggerMenuOpenChangeReason,
  TriggerMenuQueryChangeReason,
} from "./trigger-menu-machine.js";

export type { JokiTriggerMenuItemData };

export interface TriggerDefinitionBase<Item extends JokiTriggerMenuItemData = JokiTriggerMenuItemData>
  extends TriggerRule {
  /** Token kind inserted when attached to a token-capable editor. Defaults to `"mention"`. */
  readonly type?: string | undefined;
  /** Formats the replacement text or token. Defaults to a token for token-capable editors, else `${match.trigger}${item.label} `. */
  readonly insert?: ((item: Item, details: { readonly match: TriggerMatch }) => string | TokenInsert) | undefined;
}

export interface StaticTriggerDefinition<Item extends JokiTriggerMenuItemData = JokiTriggerMenuItemData>
  extends TriggerDefinitionBase<Item> {
  readonly items: readonly Item[];
  /** How typing filters `items`. Defaults to `"contains"`. */
  readonly filter?: TriggerFilter<Item>;
}

export interface AsyncTriggerDefinition<Item extends JokiTriggerMenuItemData = JokiTriggerMenuItemData>
  extends TriggerDefinitionBase<Item> {
  readonly items: TriggerItemsLoader<Item>;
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
  /** Replaces the matched range with custom text or a token instead of the default insertion. */
  readonly insert: (content: string | TokenInsert) => void;
  /** Skips the default insertion. */
  readonly preventDefault: () => void;
  readonly defaultPrevented: boolean;
}

export interface TriggerMenuFamily {
  readonly elements: PartElements;
  readonly isOpen: () => boolean;
  readonly isMounted: () => boolean;
  readonly isEmpty: () => boolean;
  readonly isLoading: () => boolean;
  readonly status: () => TriggerMenuAsyncStatus;
  readonly trigger: () => string | null;
  readonly query: () => string;
  readonly count: () => number;
  registerField(element: TextField | null): void;
  registerList(): () => void;
  registerEmpty(): () => void;
  syncExternalValue(value: string): void;
  dismiss(reason?: TriggerMenuOpenChangeReason): void;
  inputBindings(kind: "input" | "textarea"): Record<string, unknown>;
  contentBindings(): Record<string, unknown>;
  listBindings(): Record<string, unknown>;
  itemBindings(index: number): Record<string, unknown>;
}

export const TRIGGER_MENU: InjectionKey<TriggerMenuFamily> = Symbol("joki-trigger-menu");
