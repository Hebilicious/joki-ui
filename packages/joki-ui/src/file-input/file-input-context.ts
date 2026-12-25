import type { InjectionKey } from "vue";
import type { FileRejection } from "./file-rules.js";

export type FileInputValueChangeReason = "picker" | "drop" | "paste" | "remove-press" | "reset" | "imperative";

export interface FileInputChange {
  readonly reason: FileInputValueChangeReason;
  readonly added: File[];
  readonly removed: File[];
  readonly rejected: FileRejection[];
}

export interface FileInputValueChangeDetails extends FileInputChange {
  readonly event?: Event | undefined;
  readonly canceled: boolean;
  cancel(): void;
}

export interface FileInputRejectDetails {
  readonly reason: FileInputValueChangeReason;
  readonly event?: Event | undefined;
}

export interface FileInputChangeOptions {
  readonly reason?: FileInputValueChangeReason | undefined;
  readonly event?: Event | undefined;
}

export type FileInputDropzoneTarget = "element" | "document";

export type FileInputPasteTarget = "document" | string | Element | null | (() => Element | null | undefined);

export interface FileInputDropzoneState {
  readonly dragging: boolean;
  readonly dragAccept: boolean;
  readonly dragReject: boolean;
  readonly disabled: boolean;
}

export interface FileInputContext {
  readonly value: () => readonly File[];
  readonly disabled: () => boolean;
  readonly required: () => boolean;
  readonly dragging: () => boolean;
  readonly formAttrs: () => {
    readonly "data-disabled": "" | undefined;
    readonly "data-required": "" | undefined;
  };
  readonly open: () => boolean;
  readonly focus: () => void;
  readonly registerTrigger: (el: HTMLElement | null) => void;
  readonly registerItem: (el: HTMLElement, file: () => File) => () => void;
  readonly isActiveItem: (file: File) => boolean;
  readonly setActiveItem: (file: File) => void;
  readonly itemKeydown: (event: KeyboardEvent, el: HTMLElement, file: File) => void;
  readonly removeItem: (file: File, event?: MouseEvent | KeyboardEvent) => boolean;
  readonly dropzoneState: (key: string) => FileInputDropzoneState;
  readonly bindDropzone: (
    el: HTMLElement,
    key: string,
    props: () => {
      readonly target: FileInputDropzoneTarget;
      readonly pasteTarget: FileInputPasteTarget | undefined;
    },
  ) => () => void;
}

export interface FileInputItemContext {
  readonly file: () => File;
}

export const FILE_INPUT: InjectionKey<FileInputContext> = Symbol("joki-file-input");
export const FILE_INPUT_ITEM: InjectionKey<FileInputItemContext> = Symbol("joki-file-input-item");
