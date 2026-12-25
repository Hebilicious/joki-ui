import type { InjectionKey } from "vue";

export type MenubarOrientation = "horizontal" | "vertical";

export type MenubarOpenFocus = "first" | "last" | "popup";

export interface MenubarMember {
  readonly trigger: () => HTMLElement | null;
  readonly panel: () => HTMLElement | null;
  readonly isOpen: () => boolean;
  readonly disabled: () => boolean;
  readonly open: (focus: MenubarOpenFocus) => void;
  readonly close: (focus: boolean) => void;
}

export interface MenubarFamily {
  readonly orientation: () => MenubarOrientation;
  readonly disabled: () => boolean;
  readonly openKey: () => string | null;
  readonly isTabStop: (key: string) => boolean;
  readonly onTrigger: (target: Node) => boolean;
  readonly register: (key: string, member: MenubarMember) => () => void;
  readonly onMenuOpenChange: (key: string, open: boolean) => void;
  readonly handleTriggerFocus: (key: string) => void;
  readonly handleTriggerBlur: (key: string) => void;
  readonly handleTriggerClick: (key: string) => void;
  readonly handleTriggerKeydown: (key: string, event: KeyboardEvent) => void;
  readonly handleTriggerPointerenter: (key: string, event: PointerEvent) => void;
  readonly handleTriggerPointermove: (key: string, event: PointerEvent) => void;
  readonly handleTriggerPointerleave: (key: string, event: PointerEvent) => void;
  readonly handleMenuEnter: () => void;
  readonly handleMenuArrow: (key: string, by: 1 | -1) => boolean;
}

export const MENUBAR: InjectionKey<MenubarFamily> = Symbol("joki-menubar");
