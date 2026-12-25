import { shallowRef, type InjectionKey, type Ref, type ShallowRef } from "vue";
import { partElements, type PartElements } from "../shared/context.js";

export interface DialogFamily {
  readonly elements: PartElements;
  readonly open: Ref<boolean>;
  readonly dismissible: () => boolean;
  readonly titleId: string;
  readonly descriptionId: string;
  readonly hasTitle: ShallowRef<boolean>;
  readonly hasDescription: ShallowRef<boolean>;
}

export interface DialogFamilyOptions {
  readonly open: Ref<boolean>;
  readonly dismissible: () => boolean;
}

export function createDialogFamily(options: DialogFamilyOptions): DialogFamily {
  const elements = partElements();
  return {
    elements,
    open: options.open,
    dismissible: options.dismissible,
    titleId: `${elements.panelId}-title`,
    descriptionId: `${elements.panelId}-description`,
    hasTitle: shallowRef(false),
    hasDescription: shallowRef(false),
  };
}

export const DIALOG: InjectionKey<DialogFamily> = Symbol("joki-dialog");
