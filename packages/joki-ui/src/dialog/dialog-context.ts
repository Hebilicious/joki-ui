import { shallowRef, type InjectionKey, type Ref, type ShallowRef } from "vue";
import { partElements, type PartElements } from "../shared/context.js";

export interface DialogFamily {
  readonly elements: PartElements;
  readonly open: Ref<boolean>;
  readonly dismissible: () => boolean;
  readonly closeOnOutsidePress: () => boolean;
  readonly preferredFocus: (stops: readonly HTMLElement[]) => HTMLElement | undefined;
  readonly closeElements: Set<HTMLElement>;
  readonly titleId: string;
  readonly descriptionId: string;
  readonly hasTitle: ShallowRef<boolean>;
  readonly hasDescription: ShallowRef<boolean>;
}

export interface DialogFamilyOptions {
  readonly open: Ref<boolean>;
  readonly dismissible: () => boolean;
  readonly closeOnOutsidePress?: () => boolean;
  readonly preferredFocus?: (stops: readonly HTMLElement[]) => HTMLElement | undefined;
  readonly closeElements?: Set<HTMLElement>;
}

const NO_PREFERRED_FOCUS = () => undefined;

export function createDialogFamily(options: DialogFamilyOptions): DialogFamily {
  const elements = partElements();
  return {
    elements,
    open: options.open,
    dismissible: options.dismissible,
    closeOnOutsidePress: options.closeOnOutsidePress ?? options.dismissible,
    preferredFocus: options.preferredFocus ?? NO_PREFERRED_FOCUS,
    closeElements: options.closeElements ?? new Set(),
    titleId: `${elements.panelId}-title`,
    descriptionId: `${elements.panelId}-description`,
    hasTitle: shallowRef(false),
    hasDescription: shallowRef(false),
  };
}

export const DIALOG: InjectionKey<DialogFamily> = Symbol("joki-dialog");
