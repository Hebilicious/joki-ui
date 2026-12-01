import type { InjectionKey, Ref, ShallowRef } from "vue";
import type { PartElements } from "../shared/context.js";

export interface DialogFamily {
  readonly elements: PartElements;
  readonly open: Ref<boolean>;
  readonly dismissible: () => boolean;
  readonly titleId: string;
  readonly descriptionId: string;
  /** Whether a Title and a Description are rendered, so the content names only the ids that exist. */
  readonly hasTitle: ShallowRef<boolean>;
  readonly hasDescription: ShallowRef<boolean>;
}

export const DIALOG: InjectionKey<DialogFamily> = Symbol("joki-dialog");
