import type { InjectionKey } from "vue";

interface Accordion {
  readonly name: string | undefined;
  readonly disabled: boolean;
  readonly locked: boolean;
  isOpen(value: string): boolean;
  setOpen(value: string, open: boolean): void;
}

export const ACCORDION: InjectionKey<Accordion> = Symbol("joki-accordion");
export const ACCORDION_ITEM: InjectionKey<true> = Symbol("joki-accordion-item");
