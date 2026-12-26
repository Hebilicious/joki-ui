/* Token input state, undo history, pending token lifecycle, announcements, and TextEditorAdapter.

   Adapted from ui-sdk's token-input-api module (https://github.com/vercel-labs/ui,
   packages/core/src/components/token-input/token-input-api.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, onBeforeUnmount, shallowRef, toRaw, watch, type ComputedRef, type ShallowRef } from "vue";
import { createActor } from "xstate";
import { announce } from "../shared/announce.js";
import { ownerForm, watchFieldsetDisabled, watchFormReset } from "../shared/form.js";
import {
  textDiff,
  type EditorChange,
  type TextEditorAdapter,
  type TextRange,
  type Token,
  type TokenInsert,
} from "../shared/text-editor.js";
import { createUndoStack, type UndoStackOptions } from "../shared/undo-stack.js";
import {
  attachTokenInputController,
  type TokenDeletion,
  type TokenInputChangeOptions,
  type TokenInputController,
  type TokenInputCopyMode,
  type TokenInputEditorState,
  type TokenInputFamily,
  type TokenInputInsertOptions,
  type TokenInputSubmitDetails,
  type TokenInputSubmitShortcut,
  type TokenInputTokenState,
  type TokenInputValueChangeDetails,
  type TokenInputValueChangeReason,
} from "./token-input-context.js";
import { bindTokenEditing, type TokenEditingEngine } from "./token-input-editing.js";
import { tokenInputMachine, type PendingHistoryRecord } from "./token-input-machine.js";
import {
  defaultCodec,
  isToken,
  normalizeValue,
  offsetText,
  removedTokens,
  replaceRange,
  sameValue,
  toLabel,
  toText,
  tokenAt,
  tokensOf,
  valueLength,
  type TokenCodec,
  type TokenInputValue,
} from "./token-input-model.js";
import { adoptTokenInputStyles } from "./token-input-styles.js";
import { createTokenView, type TokenHostEntry, type TokenView } from "./token-input-view.js";

const USER_REASONS = new Set<TokenInputValueChangeReason>(["input-change", "paste", "drop", "cut"]);
const EMPTY_TOKEN: Token = { type: "", value: "", label: "" };

const normalizedCache = new WeakMap<TokenInputValue, TokenInputValue>();

function rawValue(list: TokenInputValue | undefined): TokenInputValue | undefined {
  if (list === undefined) return undefined;
  list.forEach(() => {});
  return toRaw(list);
}

function normalizedOnce(value: TokenInputValue): TokenInputValue {
  const cached = normalizedCache.get(value);
  if (cached !== undefined) return cached;
  const result = normalizeValue(value);
  normalizedCache.set(value, result);
  return result;
}

function selectedTokenIds(value: readonly (string | Token)[], range: TextRange | null): ReadonlySet<string> {
  if (range === null || range.start === range.end) return new Set();
  const ids = new Set<string>();
  let at = 0;
  for (const segment of value) {
    if (isToken(segment) && at >= range.start && at < range.end && segment.id !== undefined) {
      ids.add(segment.id);
    }
    at += isToken(segment) ? 1 : segment.length;
  }
  return ids;
}

function defaultDescription(token: Token): string {
  const status = token.status === "pending" ? ", loading" : token.status === "unresolved" ? ", unresolved" : "";
  return `${token.type}${status}`;
}

export interface UseJokiTokenInputOptions {
  readonly id: string;
  readonly modelValue: () => TokenInputValue | undefined;
  readonly defaultValue: () => TokenInputValue | undefined;
  readonly submitShortcut: () => TokenInputSubmitShortcut;
  readonly tokenDeletion: () => TokenDeletion;
  readonly copy: () => TokenInputCopyMode;
  readonly codec: () => TokenCodec | undefined;
  readonly getTokenDescription: () => ((token: Token) => string) | undefined;
  readonly history: () => UndoStackOptions | undefined;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly controller: () => TokenInputController | undefined;
  readonly onSubmit: () => ((value: TokenInputValue, details: TokenInputSubmitDetails) => void) | undefined;
  readonly onUpdateModelValue: (value: TokenInputValue) => void;
  readonly onValueChange: (value: TokenInputValue, details: TokenInputValueChangeDetails) => void;
  readonly onValidityChange?: (() => void) | undefined;
}

export interface UseJokiTokenInputReturn {
  readonly family: TokenInputFamily;
  readonly hosts: Readonly<ShallowRef<readonly TokenHostEntry[]>>;
  readonly codecText: ComputedRef<string>;
  readonly canUndoState: Readonly<ShallowRef<boolean>>;
  readonly canRedoState: Readonly<ShallowRef<boolean>>;
  readonly setCustomTokens: (custom: boolean) => void;
  readonly bindFormInput: (el: HTMLTextAreaElement | null) => void;
}

interface EditCommitOptions {
  readonly reason: TokenInputValueChangeReason;
  readonly event?: Event | undefined;
  readonly inputType?: string | undefined;
  readonly selection?: TextRange | undefined;
  readonly group?: string | undefined;
  readonly record?: boolean | undefined;
}

export function useJokiTokenInput(options: UseJokiTokenInputOptions): UseJokiTokenInputReturn {
  const initialDefault = normalizedOnce(rawValue(options.defaultValue()) ?? []);
  const initialControlled = rawValue(options.modelValue());
  const startValue = initialControlled !== undefined ? normalizedOnce(initialControlled) : initialDefault;

  const valueRef = shallowRef<TokenInputValue>(startValue);
  const initialRef = shallowRef<TokenInputValue>(initialDefault);
  const selectedIdsRef = shallowRef<ReadonlySet<string>>(new Set());
  const hostsRef = shallowRef<readonly TokenHostEntry[]>([]);
  const editorElRef = shallowRef<HTMLElement | null>(null);
  const formInputElRef = shallowRef<HTMLTextAreaElement | null>(null);
  const fieldsetDisabledRef = shallowRef(false);
  const customTokensRef = shallowRef(false);

  const isDisabled = computed(() => options.disabled() || fieldsetDisabledRef.value);
  const isReadonly = computed(() => options.readonly());
  const isRequired = computed(() => options.required());
  const isEmpty = computed(() => valueLength(valueRef.value) === 0);
  const codec = () => options.codec() ?? defaultCodec;
  const codecText = computed(() => toText(valueRef.value, codec()));
  const describe = (token: Token) => options.getTokenDescription()?.(token) ?? defaultDescription(token);
  const editable = () => !isDisabled.value && !isReadonly.value;

  let view: TokenView | undefined;
  let selection: TextRange | null = null;
  let focused = false;
  let pendingSelection: TextRange | undefined;
  let committed: TokenInputValue = startValue;
  let messages: string[] = [];
  const listeners = new Set<(change: EditorChange) => void>();

  const history = createUndoStack<{ readonly value: TokenInputValue; readonly selection: TextRange | null }>(
    { value: startValue, selection: null },
    () => options.history(),
  );
  const canUndoState = shallowRef(false);
  const canRedoState = shallowRef(false);

  function syncHistoryFlags(): void {
    canUndoState.value = history.canUndo();
    canRedoState.value = history.canRedo();
  }

  function syncFormInputValue(): void {
    const input = formInputElRef.value;
    if (input !== null) {
      const nextText = toText(valueRef.value, codec());
      if (input.value !== nextText) input.value = nextText;
    }
    options.onValidityChange?.();
  }

  function renderView(): void {
    if (!view) return;
    view.render(valueRef.value);
    view.setSelected(selectedIdsRef.value);
    const length = valueLength(valueRef.value);
    const target = pendingSelection ?? (focused ? selection : null);
    pendingSelection = undefined;
    if (target !== null && focused) {
      view.select({
        start: Math.min(target.start, length),
        end: Math.min(target.end, length),
      });
    }
  }

  const actor = createActor(tokenInputMachine, {
    input: {
      onReconcile: (pendingValue) => {
        if (committed !== pendingValue || valueRef.value === pendingValue) return;
        committed = valueRef.value;
        renderView();
      },
      onAcceptHistory: (records) => {
        for (const entry of records) {
          history.record({ value: entry.value, selection: entry.selection }, { group: entry.group });
        }
        syncHistoryFlags();
      },
    },
  });
  actor.start();

  const isDisposed = () => actor.getSnapshot().matches("disposed");
  const isComposing = () => actor.getSnapshot().matches({ active: { interaction: "composing" } });
  const trackedPendingTokens = (handle: symbol) =>
    actor.getSnapshot().context.pendingTokens.find((entry) => entry.handle === handle)?.tokens;
  const armedTokenId = () => actor.getSnapshot().context.armedTokenId;
  const draggedRange = () => actor.getSnapshot().context.draggedRange;

  function emitEditor(change: EditorChange): void {
    listeners.forEach((listener) => listener(change));
  }

  function say(message: string): void {
    messages.push(message);
    announce(messages.join(". "), editorElRef.value?.ownerDocument);
    queueMicrotask(() => {
      messages = [];
    });
  }

  function caretAt(offset: number): TextRange {
    return { start: offset, end: offset };
  }

  function setSelection(next: TextRange | null): void {
    selection = next;
    const nextSelected = selectedTokenIds(valueRef.value, next);
    selectedIdsRef.value = nextSelected;
    view?.setSelected(nextSelected);
    emitEditor({ type: "selection" });
  }

  function applySelection(next: TextRange | null): void {
    selection = next;
    const nextSelected = selectedTokenIds(valueRef.value, next);
    selectedIdsRef.value = nextSelected;
    view?.setSelected(nextSelected);
    if (next !== null && view && focused) {
      view.select(next);
    }
    emitEditor({ type: "selection" });
  }

  function commit(next: TokenInputValue, editOptions: EditCommitOptions): boolean {
    const { reason, event, inputType, selection: after, group, record = true } = editOptions;
    const before = committed;
    const normalized = normalizeValue(next);
    normalizedCache.set(normalized, normalized);
    if (sameValue(before, normalized)) {
      if (after !== undefined) applySelection(after);
      return false;
    }

    const removed = removedTokens(before, normalized);
    let canceled = false;
    const details: TokenInputValueChangeDetails = {
      reason,
      event,
      inputType,
      removed,
      get canceled() {
        return canceled;
      },
      cancel() {
        canceled = true;
      },
    };

    pendingSelection = after;
    if (after !== undefined) selection = after;
    committed = normalized;
    const isControlled = options.modelValue() !== undefined;

    options.onValueChange(normalized, details);
    if (canceled) {
      if (committed === normalized) {
        committed = before;
        pendingSelection = undefined;
        renderView();
      }
      return false;
    }

    if (committed !== normalized) {
      return true;
    }

    const historyRecord: PendingHistoryRecord | null = record
      ? { value: normalized, selection: after ?? null, group }
      : null;

    if (isControlled) {
      actor.send({ type: "EDIT_COMMITTED", value: normalized, controlled: true, historyRecord });
      options.onUpdateModelValue(normalized);
    } else {
      if (historyRecord !== null) {
        history.record({ value: historyRecord.value, selection: historyRecord.selection }, { group: historyRecord.group });
        syncHistoryFlags();
      }
      valueRef.value = normalized;
      options.onUpdateModelValue(normalized);
      actor.send({ type: "EDIT_COMMITTED", value: normalized, controlled: false, historyRecord: null });
      selectedIdsRef.value = selectedTokenIds(normalized, selection);
      renderView();
      syncFormInputValue();
    }

    emitEditor({
      type: "input",
      ...textDiff(offsetText(before), offsetText(normalized)),
      user: USER_REASONS.has(reason),
    });

    for (const token of removed) {
      say(`Removed ${describe(token)} ${token.label}`);
    }

    return true;
  }

  function insertAt(
    range: TextRange,
    content: string | TokenInsert | TokenInputValue,
    insertOptions: {
      readonly reason: TokenInputValueChangeReason;
      readonly event?: Event | undefined;
      readonly pending?: PromiseLike<void | Partial<TokenInsert>> | undefined;
    },
  ): boolean {
    const { reason, event, pending } = insertOptions;
    const current = committed;
    const inserted: TokenInputValue = Array.isArray(content)
      ? normalizeValue(content)
      : typeof content === "string"
        ? [content]
        : normalizeValue([{ ...content, ...(pending !== undefined ? { status: "pending" as const } : {}) }]);
    const token = inserted.length === 1 && isToken(inserted[0]) ? inserted[0] : undefined;
    const following = offsetText(current)[range.end];
    if (token !== undefined && (following === undefined || !/\s/.test(following))) {
      inserted.push(" ");
    }
    const end = range.start + valueLength(inserted);
    const next = replaceRange(current, range, inserted);
    if (!commit(next, { reason, event, selection: caretAt(end) })) {
      return false;
    }
    if (token !== undefined) {
      say(`Inserted ${describe(token)} ${token.label}`);
    }
    if (token === undefined || pending === undefined) {
      return true;
    }
    const pendingToken = tokenAt(next, range.start);
    if (pendingToken === undefined) return true;
    const handle = Symbol("pending-token");
    actor.send({ type: "PENDING_START", handle, token: pendingToken });
    pending.then(
      (patch) => {
        if (isDisposed()) return;
        const targets = trackedPendingTokens(handle);
        if (targets === undefined) return;
        actor.send({ type: "PENDING_DONE", handle });
        const nextPatch: Partial<Omit<Token, "id">> = patch ? { ...patch, status: patch.status } : { status: undefined };
        settlePendingToken(targets, nextPatch);
      },
      () => {
        if (isDisposed()) return;
        const targets = trackedPendingTokens(handle);
        if (targets === undefined) return;
        actor.send({ type: "PENDING_DONE", handle });
        failPendingToken(targets);
      },
    );
    return true;
  }

  function settlePendingToken(targets: readonly Token[], patch: Partial<Omit<Token, "id">>): boolean {
    const matches = (segment: string | Token): segment is Token => isToken(segment) && targets.includes(segment);
    const rewrite = (list: TokenInputValue): TokenInputValue =>
      list.map((segment) => (matches(segment) ? { ...segment, ...patch } : segment));
    history.map((entry) => ({ ...entry, value: rewrite(entry.value) }));
    const live = committed.find(matches);
    if (live === undefined) return false;
    const changed = commit(rewrite(committed), { reason: "imperative", record: false });
    if (live.status === "pending" && !patch.status) {
      say(`${patch.label ?? live.label} ready`);
    }
    return changed;
  }

  function failPendingToken(targets: readonly Token[]): boolean {
    const matches = (segment: string | Token): segment is Token => isToken(segment) && targets.includes(segment);
    const filterOut = (list: TokenInputValue): TokenInputValue => list.filter((segment) => !matches(segment));
    history.map((entry) => ({ ...entry, value: filterOut(entry.value) }));
    const live = committed.find(matches);
    if (live === undefined) return false;
    say(`Couldn't add ${live.label}`);
    return commit(filterOut(committed), { reason: "imperative", record: false });
  }

  function updateToken(tokenId: string, patch: Partial<Omit<Token, "id">>): boolean {
    const replacements = new Map<Token, Token>();
    const rewrite = (list: TokenInputValue): TokenInputValue =>
      list.map((segment) => {
        if (!isToken(segment) || segment.id !== tokenId) return segment;
        let updated = replacements.get(segment);
        if (updated === undefined) {
          updated = { ...segment, ...patch };
          replacements.set(segment, updated);
        }
        return updated;
      });
    const before = tokensOf(committed).find((candidate) => candidate.id === tokenId);
    if (before === undefined) {
      history.map((entry) => ({ ...entry, value: rewrite(entry.value) }));
      for (const [from, to] of replacements) {
        actor.send({ type: "PENDING_REPLACE", from, to });
      }
      return false;
    }
    const nextCommitted = rewrite(committed);
    const changed = commit(nextCommitted, { reason: "imperative", record: false });
    if (!changed) return false;
    history.map((entry) => ({ ...entry, value: rewrite(entry.value) }));
    for (const [from, to] of replacements) {
      actor.send({ type: "PENDING_REPLACE", from, to });
    }
    if (before.status === "pending" && !patch.status) {
      say(`${patch.label ?? before.label} ready`);
    }
    return true;
  }

  function removeTokenInternal(
    tokenId: string,
    removeOptions: {
      readonly reason?: TokenInputValueChangeReason | undefined;
      readonly record?: boolean | undefined;
      readonly event?: Event | undefined;
    } = {},
  ): boolean {
    const { reason = "imperative", record = true, event } = removeOptions;
    const filterOut = (list: TokenInputValue): TokenInputValue =>
      list.filter((segment) => !(isToken(segment) && segment.id === tokenId));
    if (!record) {
      history.map((entry) => ({ ...entry, value: filterOut(entry.value) }));
    }
    return commit(filterOut(committed), { reason, event, record });
  }

  function undo(event?: Event): boolean {
    const entry = history.undo();
    if (entry === undefined) return false;
    const applied = commit(entry.value, {
      reason: "undo",
      event,
      selection: entry.selection ?? undefined,
      record: false,
    });
    if (!applied) history.redo();
    syncHistoryFlags();
    return applied;
  }

  function redo(event?: Event): boolean {
    const entry = history.redo();
    if (entry === undefined) return false;
    const applied = commit(entry.value, {
      reason: "redo",
      event,
      selection: entry.selection ?? undefined,
      record: false,
    });
    if (!applied) history.undo();
    syncHistoryFlags();
    return applied;
  }

  function resolveOwnerForm(): HTMLFormElement | null {
    const el = editorElRef.value ?? formInputElRef.value;
    return el !== null ? ownerForm(el, options.form()) : null;
  }

  function submit(event?: Event): void {
    const handler = options.onSubmit();
    if (handler !== undefined) {
      handler(valueRef.value, { event });
      return;
    }
    resolveOwnerForm()?.requestSubmit();
  }

  function canSubmit(): boolean {
    return options.onSubmit() !== undefined || resolveOwnerForm() !== null;
  }

  function reset(): void {
    actor.send({ type: "RESET" });
    if (options.modelValue() !== undefined && options.defaultValue() === undefined) {
      return;
    }
    commit(initialRef.value, {
      reason: "reset",
      selection: caretAt(0),
    });
  }

  function focus(focusOptions: { readonly at?: "start" | "end" | undefined } = {}): void {
    const el = editorElRef.value;
    if (el === null) return;
    el.focus({ preventScroll: true });
    applySelection(caretAt(focusOptions.at === "start" ? 0 : valueLength(valueRef.value)));
  }

  watch(
    () => rawValue(options.modelValue()),
    (incoming) => {
      if (incoming === undefined) return;
      const next = normalizedOnce(incoming);
      if (next === valueRef.value) return;
      valueRef.value = next;
      const matched = next === committed || sameValue(next, committed);
      if (matched) {
        actor.send({ type: "EXTERNAL_SYNC", matchedPending: true });
        committed = next;
      } else {
        actor.send({ type: "EXTERNAL_SYNC", matchedPending: false });
        history.record({ value: next, selection: null });
        syncHistoryFlags();
        committed = next;
      }
      selectedIdsRef.value = selectedTokenIds(next, selection);
      renderView();
      syncFormInputValue();
    },
    { flush: "sync" },
  );

  watch(
    () => rawValue(options.defaultValue()),
    (incoming) => {
      if (incoming !== undefined) {
        initialRef.value = normalizedOnce(incoming);
      }
    },
  );

  const editor: TextEditorAdapter = {
    get element() {
      return editorElRef.value ?? undefined;
    },
    textBefore(length) {
      if (!focused || selection === null) return null;
      const caret = selection.end;
      const offset = Math.max(0, caret - length);
      return { text: offsetText(committed).slice(offset, caret), offset };
    },
    selection: () => (focused ? selection : null),
    rectAt: (offset) => view?.rectAt(offset) ?? null,
    replace: (range, content, replaceOptions) => {
      insertAt(range, content, {
        reason: "item-press",
        pending: replaceOptions?.pending,
      });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    composing: isComposing,
    tokens: true,
    submit,
  };

  const editingEngine: TokenEditingEngine = {
    latest: () => committed,
    editable,
    codec,
    describe,
    tokenDeletion: () => options.tokenDeletion(),
    copyMode: () => options.copy(),
    submitShortcut: () => options.submitShortcut(),
    composing: isComposing,
    armedTokenId,
    draggedRange,
    armToken: (tokenId) => actor.send({ type: "ARM_TOKEN", tokenId }),
    disarm: () => actor.send({ type: "DISARM" }),
    startComposition: () => {
      actor.send({ type: "COMPOSITION_START" });
      emitEditor({ type: "compositionstart" });
    },
    endComposition: () => {
      actor.send({ type: "COMPOSITION_END" });
      emitEditor({ type: "compositionend" });
    },
    startDrag: (range) => actor.send({ type: "DRAG_START", range }),
    endDrag: () => actor.send({ type: "DRAG_END" }),
    finishDrop: () => actor.send({ type: "DROP" }),
    blur: () => {
      const wasComposing = isComposing();
      actor.send({ type: "BLUR" });
      if (wasComposing) emitEditor({ type: "compositionend" });
    },
    setFocused(next) {
      focused = next;
      if (!next) emitEditor({ type: "selection" });
    },
    setSelection,
    seal: () => history.seal(),
    say,
    caretAt,
    canSubmit,
    submit,
    undo,
    redo,
    commit,
  };

  function bindEditor(el: HTMLElement): () => void {
    adoptTokenInputStyles(el);
    editorElRef.value = el;
    const nextView = createTokenView(el, {
      describe,
      customContent: () => customTokensRef.value,
      onHosts: () => {
        hostsRef.value = nextView.hosts();
      },
    });
    const typed = nextView.typedBeforeBind(valueRef.value);
    view = nextView;
    renderView();
    hostsRef.value = nextView.hosts();

    let bound = true;
    if (typed !== undefined) {
      queueMicrotask(() => {
        if (!bound) return;
        commit(typed, {
          reason: "input-change",
          selection: caretAt(valueLength(typed)),
        });
      });
    }

    const unbindEditing = bindTokenEditing(el, nextView, editingEngine);
    const stopFieldsets = watchFieldsetDisabled(el, (disabled) => {
      fieldsetDisabledRef.value = disabled;
    });
    const resetWatcher = watchFormReset(el, () => ownerForm(el, options.form()), reset);

    emitEditor({ type: "selection" });

    return () => {
      bound = false;
      resetWatcher.stop();
      stopFieldsets();
      unbindEditing();
      if (view === nextView) view = undefined;
      if (editorElRef.value === el) editorElRef.value = null;
      nextView.destroy();
      hostsRef.value = [];
    };
  }

  function tokenState(tokenId: string): TokenInputTokenState {
    const token = tokensOf(valueRef.value).find((candidate) => candidate.id === tokenId) ?? EMPTY_TOKEN;
    return {
      token,
      selected: selectedIdsRef.value.has(tokenId),
      pending: token.status === "pending",
      unresolved: token.status === "unresolved",
      disabled: isDisabled.value,
      readonly: isReadonly.value,
    };
  }

  function editorState(): TokenInputEditorState {
    return {
      empty: isEmpty.value,
      disabled: isDisabled.value,
      readonly: isReadonly.value,
    };
  }

  const family: TokenInputFamily = {
    id: options.id,
    editorId: `${options.id}-editor`,
    value: valueRef,
    hosts: hostsRef,
    empty: () => isEmpty.value,
    disabled: () => isDisabled.value,
    readonly: () => isReadonly.value,
    required: () => isRequired.value,
    describe,
    tokenState,
    editorState,
    removeByPress(id, event) {
      if (editable()) {
        removeTokenInternal(id, { reason: "remove-press", event });
      }
    },
    bindEditor,
    editable,
    getValue: () => valueRef.value,
    setValue: (value, changeOptions: TokenInputChangeOptions = {}) =>
      commit(value, {
        reason: changeOptions.reason ?? "imperative",
        event: changeOptions.event,
        selection: caretAt(valueLength(normalizeValue(value))),
      }),
    getText: (custom) => toText(valueRef.value, custom ?? codec()),
    getLabel: () => toLabel(valueRef.value),
    insert(content, insertOptions: TokenInputInsertOptions = {}) {
      const { at = "caret", resolve, reason = "imperative", event } = insertOptions;
      const length = valueLength(committed);
      const range = typeof at === "object" ? at : at === "end" || selection === null ? caretAt(length) : selection;
      return insertAt(range, content, { reason, event, pending: resolve });
    },
    updateToken,
    removeToken: (tokenId, changeOptions: TokenInputChangeOptions = {}) =>
      removeTokenInternal(tokenId, { reason: changeOptions.reason, event: changeOptions.event }),
    undo: () => undo(),
    redo: () => redo(),
    canUndo: () => canUndoState.value,
    canRedo: () => canRedoState.value,
    clear: (changeOptions: TokenInputChangeOptions = {}) =>
      commit([], {
        reason: changeOptions.reason ?? "imperative",
        event: changeOptions.event,
        selection: caretAt(0),
      }),
    focus,
    editor,
  };

  let detachController: (() => void) | undefined;
  watch(
    () => options.controller(),
    (controller) => {
      detachController?.();
      detachController = controller !== undefined ? attachTokenInputController(controller, family) : undefined;
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    detachController?.();
    actor.send({ type: "DISPOSE" });
    actor.stop();
  });

  return {
    family,
    hosts: hostsRef,
    codecText,
    canUndoState,
    canRedoState,
    setCustomTokens(custom: boolean) {
      if (customTokensRef.value === custom) return;
      customTokensRef.value = custom;
      view?.showLabels();
    },
    bindFormInput(el: HTMLTextAreaElement | null) {
      formInputElRef.value = el;
      if (el !== null) syncFormInputValue();
    },
  };
}
