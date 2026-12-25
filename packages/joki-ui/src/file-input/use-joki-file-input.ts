// File input composable: XState-backed drag/focus state, file validation and rejection reporting,
// dropzone/paste binding, roving list keyboard navigation, polite screen-reader announcements,
// JokiField wiring, and a hidden native `<input type="file">` for form submission and reset.
//
// The design follows ui-sdk's file-input component (https://github.com/vercel-labs/ui,
// packages/core/src/components/file-input/file-input.ts, file-input-api.ts and
// file-input-dropzone.ts, at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026
// Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for Vue Vapor.
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onScopeDispose,
  shallowRef,
  watch,
  type ComputedRef,
  type ShallowRef,
} from "vue";
import { createActor } from "xstate";
import type { FieldControlBinding } from "../field/field-context.js";
import { announce } from "../shared/announce.js";
import { HIDDEN_INPUT_STYLE, watchFieldsetDisabled, watchFormReset, type FormResetWatcher } from "../shared/form.js";
import { isRightToLeft, moveIndex, rovingStep } from "../shared/roving-focus.js";
import {
  carriesFiles,
  claimEvent,
  closestDropzone,
  createDragTracker,
  draggedTypes,
  droppedFiles,
  guardFileDrops,
  isClaimedEvent,
  isNativeFileInput,
  pastedFiles,
  registerDropzoneElement,
} from "./file-drop.js";
import type {
  FileInputChange,
  FileInputChangeOptions,
  FileInputContext,
  FileInputDropzoneState,
  FileInputDropzoneTarget,
  FileInputPasteTarget,
  FileInputRejectDetails,
  FileInputValueChangeDetails,
  FileInputValueChangeReason,
} from "./file-input-context.js";
import { fileInputMachine } from "./file-input-machine.js";
import {
  describeFileChange,
  dragStatus,
  fileKey,
  parseAccept,
  validateFiles,
  type DragStatus,
  type FileRejection,
  type FileRules,
} from "./file-rules.js";

export interface JokiFileInputOptions {
  readonly input: Readonly<ShallowRef<HTMLInputElement | null>>;
  readonly field: FieldControlBinding | null;
  readonly modelValue: () => readonly File[] | undefined;
  readonly defaultValue: () => readonly File[] | undefined;
  readonly accept: () => string | readonly string[] | undefined;
  readonly multiple: () => boolean;
  readonly directory: () => boolean;
  readonly maxFiles: () => number | undefined;
  readonly maxSize: () => number | undefined;
  readonly minSize: () => number | undefined;
  readonly validate: () => FileRules["validate"] | undefined;
  readonly capture: () => boolean | "user" | "environment" | undefined;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly required: () => boolean;
  readonly disabled: () => boolean;
  readonly announcement: () => ((change: FileInputChange) => string | null | undefined) | undefined;
  readonly onUpdateModelValue: (value: File[]) => void;
  readonly onValueChange: (value: File[], details: FileInputValueChangeDetails) => void;
  readonly onReject: (rejected: FileRejection[], details: FileInputRejectDetails) => void;
}

export interface JokiFileInputReturn {
  readonly context: FileInputContext;
  readonly value: ComputedRef<readonly File[]>;
  readonly disabled: ComputedRef<boolean>;
  readonly required: ComputedRef<boolean>;
  readonly dragging: ComputedRef<boolean>;
  readonly rootAttrs: ComputedRef<Record<string, unknown>>;
  readonly inputAttrs: ComputedRef<Record<string, unknown>>;
  readonly getValue: () => readonly File[];
  readonly setValue: (files: readonly File[], options?: FileInputChangeOptions) => boolean;
  readonly addFiles: (files: readonly File[] | FileList, options?: FileInputChangeOptions) => boolean;
  readonly removeFile: (file: File, options?: FileInputChangeOptions) => boolean;
  readonly clear: (options?: FileInputChangeOptions) => boolean;
  readonly open: () => boolean;
  readonly focus: () => void;
  readonly isDragging: () => boolean;
}

const NO_FILES: readonly File[] = [];
const NO_REJECTIONS: readonly FileRejection[] = [];

function sameFiles(a: readonly File[], b: readonly File[]): boolean {
  return a.length === b.length && a.every((file, index) => file === b[index]);
}

function setNativeInputFiles(input: HTMLInputElement, files: readonly File[]): void {
  const current = Array.from(input.files ?? []);
  if (sameFiles(current, files)) return;
  if (typeof DataTransfer !== "function") return;
  const transfer = new DataTransfer();
  for (const file of files) transfer.items.add(file);
  input.files = transfer.files;
}

function resolvePasteTarget(target: FileInputPasteTarget | undefined, doc: Document): "document" | Element | null | undefined {
  if (typeof target === "function") return target();
  if (typeof target === "string" && target !== "document") return doc.querySelector(target);
  return target;
}

function compareDocumentOrder(a: HTMLElement, b: HTMLElement): number {
  if (a === b) return 0;
  const pos = a.compareDocumentPosition(b);
  if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
  if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
  return 0;
}

export function useJokiFileInput(options: JokiFileInputOptions): JokiFileInputReturn {
  const initialValue = shallowRef<readonly File[]>([...(options.modelValue() ?? options.defaultValue() ?? NO_FILES)]);
  const localValue = shallowRef<readonly File[]>([...initialValue.value]);
  const activeItemKey = shallowRef<string | null>(null);
  let dropGeneration = 0;

  const ownOrFieldDisabled = () => options.disabled() || (options.field?.disabled() ?? false);
  const actor = createActor(fileInputMachine, { input: { disabled: ownOrFieldDisabled() } });
  actor.start();
  const snapshot = shallowRef(actor.getSnapshot());
  const subscription = actor.subscribe((next) => {
    snapshot.value = next;
  });
  onScopeDispose(() => {
    subscription.unsubscribe();
    actor.stop();
  });

  watch(
    ownOrFieldDisabled,
    (next) => {
      if (next) dropGeneration += 1;
      actor.send({ type: "SET_DISABLED", disabled: next });
    },
    { flush: "sync" },
  );

  watch(
    () => options.defaultValue(),
    (next) => {
      if (next !== undefined) initialValue.value = [...next];
    },
    { flush: "sync" },
  );

  const value = computed<readonly File[]>(() => options.modelValue() ?? localValue.value);
  const disabled = computed(() => snapshot.value.context.disabled || snapshot.value.context.formDisabled);
  const required = computed(() => options.required());
  const dragging = computed(() => snapshot.value.matches("dragging"));
  const effectiveMultiple = computed(() => options.multiple() || options.directory());
  const effectiveName = computed(() => {
    const own = options.name();
    if (own !== undefined) return own || undefined;
    const fromField = options.field?.name();
    return fromField || undefined;
  });
  const acceptString = computed(() => {
    const parsed = parseAccept(options.accept()).join(",");
    return parsed || undefined;
  });

  watch(
    value,
    (files) => {
      if (activeItemKey.value !== null && !files.some((entry) => fileKey(entry) === activeItemKey.value)) {
        activeItemKey.value = null;
      }
    },
    { flush: "sync" },
  );

  const formAttrs = computed(() => ({
    "data-disabled": disabled.value ? ("" as const) : undefined,
    "data-required": required.value ? ("" as const) : undefined,
  }));

  const rootAttrs = computed<Record<string, unknown>>(() => ({
    ...formAttrs.value,
    "data-dragging": dragging.value ? "" : undefined,
  }));

  const inputAttrs = computed<Record<string, unknown>>(() => {
    const capture = options.capture();
    return {
      type: "file",
      accept: acceptString.value,
      multiple: effectiveMultiple.value ? "" : undefined,
      webkitdirectory: options.directory() ? "" : undefined,
      capture: capture === true ? "" : capture === false ? undefined : capture,
      name: effectiveName.value,
      form: options.form(),
      required: required.value ? "" : undefined,
      disabled: disabled.value ? "" : undefined,
      "aria-hidden": "true",
      tabindex: -1,
      style: HIDDEN_INPUT_STYLE,
    };
  });

  let triggerEl: HTMLElement | null = null;
  const registeredItems = new Map<HTMLElement, () => File>();
  let resetWatcher: FormResetWatcher | undefined;
  let echoing = false;

  const keepsFiles = () => Boolean(effectiveName.value) || required.value;

  function writeInput(): void {
    const el = options.input.value;
    if (el === null) return;
    if (keepsFiles()) setNativeInputFiles(el, value.value);
    else el.value = "";
  }

  function echoChange(): void {
    const el = options.input.value;
    if (el === null) return;
    queueMicrotask(() => {
      if (!el.isConnected) return;
      echoing = true;
      try {
        el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      } finally {
        echoing = false;
      }
    });
  }

  function currentRules(): FileRules<File> {
    const maxFiles = options.maxFiles();
    const multiple = effectiveMultiple.value;
    const room = maxFiles !== undefined && multiple ? Math.max(0, maxFiles - value.value.length) : maxFiles;
    return {
      accept: options.accept(),
      multiple,
      maxFiles: room,
      maxSize: options.maxSize(),
      minSize: options.minSize(),
      validate: options.validate(),
    };
  }

  function commit(
    next: readonly File[],
    reason: FileInputValueChangeReason,
    event: Event | undefined,
    parts: {
      readonly added?: readonly File[];
      readonly removed?: readonly File[];
      readonly rejected?: readonly FileRejection[];
    } = {},
  ): boolean {
    const added = [...(parts.added ?? NO_FILES)];
    const removed = [...(parts.removed ?? NO_FILES)];
    const rejected = [...(parts.rejected ?? NO_REJECTIONS)];
    const nextArray = [...next];
    const differs = !sameFiles(value.value, nextArray);

    let canceled = false;
    if (differs) {
      const details: FileInputValueChangeDetails = {
        reason,
        added,
        removed,
        rejected,
        event,
        get canceled() {
          return canceled;
        },
        cancel() {
          canceled = true;
        },
      };
      options.onValueChange(nextArray, details);
      if (!canceled) {
        if (reason !== "reset") resetWatcher?.invalidate();
        if (options.modelValue() === undefined) localValue.value = nextArray;
        options.onUpdateModelValue(nextArray);
      }
    }

    if (rejected.length > 0) {
      options.onReject(rejected, { reason, event });
    }

    const changed = differs && !canceled;
    writeInput();
    if (differs && !changed) return false;

    if (changed) {
      options.field?.checkValidity();
      if (reason !== "picker" && reason !== "reset") echoChange();
    }

    const summary: FileInputChange = { reason, added, removed, rejected };
    const customAnnouncement = options.announcement();
    const message = customAnnouncement !== undefined ? customAnnouncement(summary) : describeFileChange(summary);
    if (message) announce(message, options.input.value?.ownerDocument);
    return changed;
  }

  function receive(files: readonly File[], reason: FileInputValueChangeReason, event?: Event): boolean {
    if (disabled.value) return false;
    const { accepted, rejected } = validateFiles(files, currentRules());
    if (!effectiveMultiple.value && accepted.length === 0) {
      return commit(value.value, reason, event, { rejected });
    }
    const current = effectiveMultiple.value ? value.value : NO_FILES;
    const added = accepted.filter((file) => !current.includes(file));
    const removed = effectiveMultiple.value ? NO_FILES : value.value.filter((file) => !added.includes(file));
    return commit([...current, ...added], reason, event, { added, removed, rejected });
  }

  function remove(file: File, reason: FileInputValueChangeReason = "imperative", event?: Event): boolean {
    if (disabled.value || !value.value.includes(file)) return false;
    return commit(
      value.value.filter((item) => item !== file),
      reason,
      event,
      { removed: [file] },
    );
  }

  function replace(files: readonly File[], reason: FileInputValueChangeReason, event?: Event): boolean {
    const current = value.value;
    return commit(files, reason, event, {
      added: files.filter((file) => !current.includes(file)),
      removed: current.filter((file) => !files.includes(file)),
    });
  }

  function orderedItems(): { readonly el: HTMLElement; readonly file: () => File }[] {
    return [...registeredItems.entries()]
      .filter(([el]) => el.isConnected)
      .sort(([a], [b]) => compareDocumentOrder(a, b))
      .map(([el, file]) => ({ el, file }));
  }

  function focus(): void {
    triggerEl?.focus();
  }

  function open(): boolean {
    if (disabled.value) return false;
    const el = options.input.value;
    if (el === null) return false;
    el.click();
    return true;
  }

  function removeItem(file: File, event?: MouseEvent | KeyboardEvent): boolean {
    const list = orderedItems();
    const index = list.findIndex((entry) => entry.file() === file);
    const currentEl = list[index]?.el;
    const hadFocus = currentEl !== undefined && currentEl.contains(currentEl.ownerDocument.activeElement);
    const neighbourFile = (list[index + 1] ?? list[index - 1])?.file();
    if (!remove(file, "remove-press", event)) return false;
    if (!hadFocus) return true;
    void nextTick(() => {
      if (value.value.includes(file)) return;
      const target =
        neighbourFile === undefined ? undefined : orderedItems().find((entry) => entry.file() === neighbourFile)?.el;
      if (target !== undefined) target.focus();
      else focus();
    });
    return true;
  }

  function itemKeydown(event: KeyboardEvent, el: HTMLElement, file: File): void {
    if (event.target !== el || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      removeItem(file, event);
      return;
    }
    const step = rovingStep(event.key, "both", isRightToLeft(el));
    if (step === undefined) return;
    const list = orderedItems().map((entry) => entry.el);
    const target = list[moveIndex(list.indexOf(el), step, list.length, false)];
    if (target === undefined) return;
    event.preventDefault();
    target.focus();
  }

  function isActiveItem(file: File): boolean {
    const key = fileKey(file);
    const active = activeItemKey.value;
    if (active !== null) return active === key;
    const first = value.value[0];
    return first !== undefined && fileKey(first) === key;
  }

  function setActiveItem(file: File): void {
    activeItemKey.value = fileKey(file);
  }

  function dropzoneState(key: string): FileInputDropzoneState {
    const status = snapshot.value.context.drags[key];
    return {
      dragging: status !== undefined,
      dragAccept: status === "accept",
      dragReject: status === "reject",
      disabled: disabled.value,
    };
  }

  function bindDropzone(
    el: HTMLElement,
    key: string,
    getProps: () => {
      readonly target: FileInputDropzoneTarget;
      readonly pasteTarget: FileInputPasteTarget | undefined;
    },
  ): () => void {
    const targetsDocument = () => getProps().target === "document";
    const doc = el.ownerDocument;
    const win = doc.defaultView ?? window;

    let zoneMounted = true;
    const take = (files: File[] | Promise<File[]>, event: DragEvent): void => {
      if (Array.isArray(files)) {
        receive(files, "drop", event);
        return;
      }
      const generation = dropGeneration;
      void files.then((resolved) => {
        if (!zoneMounted || generation !== dropGeneration) return;
        receive(resolved, "drop", event);
      });
    };

    const onPaste = (event: ClipboardEvent): void => {
      if (disabled.value || isClaimedEvent(event)) return;
      const files = pastedFiles(event);
      if (files.length === 0) return;
      claimEvent(event);
      event.preventDefault();
      receive(files, "paste", event);
    };

    const trackDrags = (target: HTMLElement | Window, active: () => boolean): (() => void)[] => {
      let status: DragStatus = "accept";
      const tracker = createDragTracker((over) => {
        actor.send({ type: "SET_DRAG", key, status: over && !disabled.value ? status : null });
      });
      const onDragEnter = (event: Event) => {
        const dragEvent = event as DragEvent;
        if (!active() || !carriesFiles(dragEvent)) return;
        status = dragStatus(draggedTypes(dragEvent.dataTransfer), currentRules());
        tracker.enter(dragEvent);
      };
      const onDragLeave = (event: Event) => {
        tracker.leave(event as DragEvent);
      };
      const onDragOver = (event: Event) => {
        const dragEvent = event as DragEvent;
        if (!active() || !carriesFiles(dragEvent) || isClaimedEvent(dragEvent) || isNativeFileInput(dragEvent.target)) {
          return;
        }
        claimEvent(dragEvent);
        dragEvent.preventDefault();
        if (dragEvent.dataTransfer !== null) {
          dragEvent.dataTransfer.dropEffect = disabled.value ? "none" : "copy";
        }
      };
      const onWindowDrop = () => {
        tracker.reset();
      };
      target.addEventListener("dragenter", onDragEnter);
      target.addEventListener("dragleave", onDragLeave);
      target.addEventListener("dragover", onDragOver);
      win.addEventListener("drop", onWindowDrop, true);
      return [
        () => target.removeEventListener("dragenter", onDragEnter),
        () => target.removeEventListener("dragleave", onDragLeave),
        () => target.removeEventListener("dragover", onDragOver),
        () => win.removeEventListener("drop", onWindowDrop, true),
      ];
    };

    const onElementDrop = (event: DragEvent) => {
      if (
        targetsDocument() ||
        event.dataTransfer === null ||
        !carriesFiles(event) ||
        closestDropzone(event.target) !== el
      ) {
        return;
      }
      claimEvent(event);
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!disabled.value) take(droppedFiles(event.dataTransfer), event);
    };

    const onDocumentDrop = (event: DragEvent) => {
      if (!targetsDocument() || event.dataTransfer === null || !carriesFiles(event)) return;
      if (isClaimedEvent(event) || isNativeFileInput(event.target)) return;
      claimEvent(event);
      event.preventDefault();
      if (!disabled.value) take(droppedFiles(event.dataTransfer), event);
    };

    const onDocumentPaste = (event: ClipboardEvent) => {
      const target = resolvePasteTarget(getProps().pasteTarget, doc);
      if (target === "document" || (target instanceof Node && event.target instanceof Node && target.contains(event.target))) {
        onPaste(event);
      }
    };

    let unregisterElementZone: (() => void) | undefined;
    const syncZoneRegistration = () => {
      unregisterElementZone?.();
      unregisterElementZone = targetsDocument() ? undefined : registerDropzoneElement(el);
    };
    syncZoneRegistration();
    const stopTargetWatch = watch(targetsDocument, syncZoneRegistration, { flush: "sync" });

    const releaseGuard = guardFileDrops();
    const elementTrackers = trackDrags(el, () => !targetsDocument());
    const documentTrackers = trackDrags(win, targetsDocument);

    el.addEventListener("drop", onElementDrop, true);
    win.addEventListener("drop", onDocumentDrop);
    el.addEventListener("paste", onPaste);
    doc.addEventListener("paste", onDocumentPaste, true);

    return () => {
      zoneMounted = false;
      stopTargetWatch();
      unregisterElementZone?.();
      releaseGuard();
      for (const cleanup of elementTrackers) cleanup();
      for (const cleanup of documentTrackers) cleanup();
      el.removeEventListener("drop", onElementDrop, true);
      win.removeEventListener("drop", onDocumentDrop);
      el.removeEventListener("paste", onPaste);
      doc.removeEventListener("paste", onDocumentPaste, true);
      actor.send({ type: "SET_DRAG", key, status: null });
    };
  }

  function handleReset(): void {
    dropGeneration += 1;
    if (options.modelValue() !== undefined && options.defaultValue() === undefined) {
      writeInput();
      return;
    }
    replace(initialValue.value, "reset");
  }

  watch(
    () => options.modelValue(),
    () => {
      resetWatcher?.override();
      writeInput();
      options.field?.checkValidity();
    },
    { flush: "sync" },
  );

  watch([effectiveName, required], writeInput, { flush: "sync" });

  let cleanupInput: (() => void) | undefined;

  onMounted(() => {
    const el = options.input.value;
    if (el === null) return;
    writeInput();

    const onChange = (event: Event) => {
      if (!echoing) receive(Array.from(el.files ?? []), "picker", event);
    };
    const onInputFocus = () => {
      focus();
    };
    el.addEventListener("change", onChange);
    el.addEventListener("focus", onInputFocus);

    const stopFieldset = watchFieldsetDisabled(el, (next) => {
      if (next) dropGeneration += 1;
      actor.send({ type: "SET_FORM_DISABLED", disabled: next });
    });
    resetWatcher = watchFormReset(el, () => el.form, handleReset, writeInput);

    cleanupInput = () => {
      el.removeEventListener("change", onChange);
      el.removeEventListener("focus", onInputFocus);
      stopFieldset();
      resetWatcher?.stop();
      resetWatcher = undefined;
    };
  });

  onBeforeUnmount(() => {
    dropGeneration += 1;
    cleanupInput?.();
    cleanupInput = undefined;
  });

  const context: FileInputContext = {
    value: () => value.value,
    disabled: () => disabled.value,
    required: () => required.value,
    dragging: () => dragging.value,
    formAttrs: () => formAttrs.value,
    open,
    focus,
    registerTrigger: (el) => {
      triggerEl = el;
    },
    registerItem: (el, file) => {
      registeredItems.set(el, file);
      return () => {
        registeredItems.delete(el);
      };
    },
    isActiveItem,
    setActiveItem,
    itemKeydown,
    removeItem,
    dropzoneState,
    bindDropzone,
  };

  return {
    context,
    value,
    disabled,
    required,
    dragging,
    rootAttrs,
    inputAttrs,
    getValue: () => value.value,
    setValue: (files, opts) => replace(files, opts?.reason ?? "imperative", opts?.event),
    addFiles: (files, opts) => receive(Array.from(files), opts?.reason ?? "imperative", opts?.event),
    removeFile: (file, opts) => remove(file, opts?.reason ?? "imperative", opts?.event),
    clear: (opts) => replace(NO_FILES, opts?.reason ?? "imperative", opts?.event),
    open,
    focus,
    isDragging: () => dragging.value,
  };
}
