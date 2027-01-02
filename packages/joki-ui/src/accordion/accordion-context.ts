import type { InjectionKey } from "vue";
import type { CollapsibleFamily } from "../collapsible/collapsible-context.js";

export interface AccordionItemEntry {
  readonly trigger: () => HTMLElement | null;
  readonly disabled: () => boolean;
}

interface Accordion {
  readonly name: string | undefined;
  readonly disabled: boolean;
  readonly locked: boolean;
  isOpen(value: string): boolean;
  setOpen(value: string, open: boolean): void;
  registerItem(entry: AccordionItemEntry): () => void;
}

export const ACCORDION: InjectionKey<Accordion> = Symbol("joki-accordion");
export const ACCORDION_ITEM: InjectionKey<CollapsibleFamily> = Symbol("joki-accordion-item");
