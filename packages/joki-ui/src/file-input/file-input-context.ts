import { markRaw, shallowRef, toRaw, type InjectionKey, type ShallowRef } from "vue";
import type { FileRejection } from "./file-rules.js";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type FileInputValueChangeReason = "picker" | "drop" | "paste" | "remove-press" | "reset" | "imperative" | (string & {});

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

export interface FileInputPublicApi {
  readonly getValue: () => readonly File[];
  readonly setValue: (files: readonly File[]) => boolean;
  readonly addFiles: (files: readonly File[] | FileList) => boolean;
  readonly removeFile: (file: File) => boolean;
  readonly clear: () => boolean;
  readonly open: () => boolean;
  readonly focus: () => void;
  readonly isDragging: () => boolean;
}

export const FILE_INPUT: InjectionKey<FileInputContext> = Symbol("joki-file-input");
export const FILE_INPUT_ITEM: InjectionKey<FileInputItemContext> = Symbol("joki-file-input-item");

declare const FILE_INPUT_CONTROLLER_BRAND: unique symbol;

export interface FileInputController extends FileInputPublicApi {
  readonly [FILE_INPUT_CONTROLLER_BRAND]: true;
}

const fileInputControllers = new WeakMap<
  FileInputController,
  ShallowRef<FileInputPublicApi | null>
>();

export function attachFileInputController(
  controller: FileInputController,
  api: FileInputPublicApi,
): () => void {
  const slot = fileInputControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = api;
  return () => {
    if (slot.value === api) {
      slot.value = null;
    }
  };
}

export function createFileInputController(): FileInputController {
  const api = shallowRef<FileInputPublicApi | null>(null);
  const raw: FileInputPublicApi = {
    getValue: () => api.value?.getValue() ?? [],
    setValue: (files) => api.value?.setValue(files) ?? false,
    addFiles: (files) => api.value?.addFiles(files) ?? false,
    removeFile: (file) => api.value?.removeFile(file) ?? false,
    clear: () => api.value?.clear() ?? false,
    open: () => api.value?.open() ?? false,
    focus: () => api.value?.focus(),
    isDragging: () => api.value?.isDragging() ?? false,
  };
  const controller = markRaw(raw) as FileInputController;
  fileInputControllers.set(controller, api);
  return controller;
}
