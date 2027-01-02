import { markRaw, shallowRef, toRaw, type InjectionKey, type ShallowRef } from "vue";
import type { EditorChange, TextEditorAdapter, TextRange, Token, TokenInsert } from "../shared/text-editor.js";
import type { TokenCodec, TokenInputValue } from "./token-input-model.js";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type TokenInputValueChangeReason =
  | "input-change"
  | "paste"
  | "drop"
  | "cut"
  | "undo"
  | "redo"
  | "remove-press"
  | "item-press"
  | "reset"
  | "restore"
  | "imperative"
  | (string & {});

export type TokenInputSubmitOn = "enter" | "mod+enter" | "none";

/** How copying serializes tokens to `text/plain`. */
export type TokenInputCopyMode = "codec" | "label";

/** How Backspace and Delete treat a token adjacent to the caret. */
export type TokenDeletion = "whole" | "select" | "revert";

export interface TokenInputSubmitDetails {
  readonly event?: Event | undefined;
}

/** Metadata passed alongside the next value to `valueChange`. Call `cancel()` to reject the edit. */
export interface TokenInputValueChangeDetails {
  readonly reason: TokenInputValueChangeReason;
  readonly event?: Event | undefined;
  readonly inputType?: string | undefined;
  readonly removed: readonly Token[];
  readonly canceled: boolean;
  cancel(): void;
}

export interface TokenInputChangeOptions {
  readonly reason?: TokenInputValueChangeReason | undefined;
  readonly event?: Event | undefined;
}

export interface TokenInputInsertOptions extends TokenInputChangeOptions {
  /** Where the content is inserted. Defaults to `"caret"`. */
  readonly at?: "caret" | "end" | TextRange | undefined;
  /** Keeps an inserted token pending until this promise settles. */
  readonly resolve?: PromiseLike<void | Partial<TokenInsert>> | undefined;
}

export interface TokenInputEditorState {
  readonly empty: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
}

export interface TokenInputTokenState {
  readonly token: Token;
  readonly selected: boolean;
  readonly pending: boolean;
  readonly unresolved: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
}

export interface TokenInputPublicApi {
  readonly getValue: () => TokenInputValue;
  readonly setValue: (value: TokenInputValue, options?: TokenInputChangeOptions) => boolean;
  readonly getText: (codec?: TokenCodec) => string;
  readonly getLabel: () => string;
  readonly insert: (content: string | TokenInsert | TokenInputValue, options?: TokenInputInsertOptions) => boolean;
  readonly updateToken: (id: string, patch: Partial<Omit<Token, "id">>) => boolean;
  readonly removeToken: (id: string, options?: TokenInputChangeOptions) => boolean;
  readonly undo: () => boolean;
  readonly redo: () => boolean;
  readonly canUndo: () => boolean;
  readonly canRedo: () => boolean;
  readonly clear: (options?: TokenInputChangeOptions) => boolean;
  readonly focus: (options?: { readonly at?: "start" | "end" | undefined }) => void;
  readonly editor: TextEditorAdapter;
}

export interface TokenInputFamily extends TokenInputPublicApi {
  readonly id: string;
  readonly editorId: string;
  readonly value: Readonly<ShallowRef<TokenInputValue>>;
  readonly empty: () => boolean;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly describe: (token: Token) => string;
  readonly tokenState: (id: string) => TokenInputTokenState;
  readonly removeByPress: (id: string, event: Event) => void;
  readonly bindEditor: (el: HTMLElement) => () => void;
}

export interface TokenInputTokenScope {
  readonly rootId: string;
  readonly tokenId: string;
}

export const TOKEN_INPUT: InjectionKey<TokenInputFamily> = Symbol("joki-token-input");
export const TOKEN_INPUT_TOKEN: InjectionKey<TokenInputTokenScope> = Symbol("joki-token-input-token");

export type TokenInputController = TokenInputPublicApi;

const tokenInputControllers = new WeakMap<TokenInputController, ShallowRef<TokenInputFamily | null>>();

export function attachTokenInputController(controller: TokenInputController, family: TokenInputFamily): () => void {
  const slot = tokenInputControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = family;
  return () => {
    if (slot.value === family) {
      slot.value = null;
    }
  };
}

export function createTokenInputController(): TokenInputController {
  const family = shallowRef<TokenInputFamily | null>(null);
  const proxyListeners = new Set<(change: EditorChange) => void>();
  let attachedUnsubscribe: (() => void) | null = null;
  let attachedFamily: TokenInputFamily | null = null;

  function syncSubscription(): void {
    const current = family.value;
    const wantsSub = current !== null && proxyListeners.size > 0;
    if (current === attachedFamily && (attachedUnsubscribe !== null) === wantsSub) return;
    attachedUnsubscribe?.();
    attachedUnsubscribe = null;
    attachedFamily = current;
    if (wantsSub) {
      attachedUnsubscribe = current.editor.subscribe((change) => {
        proxyListeners.forEach((listener) => listener(change));
      });
    }
  }

  const editor: TextEditorAdapter = {
    get element() {
      syncSubscription();
      return family.value?.editor.element;
    },
    textBefore: (length) => family.value?.editor.textBefore(length) ?? null,
    selection: () => family.value?.editor.selection() ?? null,
    rectAt: (offset) => family.value?.editor.rectAt(offset) ?? null,
    replace: (range, content, options) => {
      family.value?.editor.replace(range, content, options);
    },
    subscribe(listener) {
      proxyListeners.add(listener);
      syncSubscription();
      return () => {
        proxyListeners.delete(listener);
        syncSubscription();
      };
    },
    composing: () => family.value?.editor.composing() ?? false,
    tokens: true,
    submit: (event) => {
      family.value?.editor.submit?.(event);
    },
  };

  const controller: TokenInputController = markRaw({
    getValue: () => family.value?.getValue() ?? [],
    setValue: (value, options) => family.value?.setValue(value, options) ?? false,
    getText: (codec) => family.value?.getText(codec) ?? "",
    getLabel: () => family.value?.getLabel() ?? "",
    insert: (content, options) => family.value?.insert(content, options) ?? false,
    updateToken: (id, patch) => family.value?.updateToken(id, patch) ?? false,
    removeToken: (id, options) => family.value?.removeToken(id, options) ?? false,
    undo: () => family.value?.undo() ?? false,
    redo: () => family.value?.redo() ?? false,
    canUndo: () => family.value?.canUndo() ?? false,
    canRedo: () => family.value?.canRedo() ?? false,
    clear: (options) => family.value?.clear(options) ?? false,
    focus: (options) => {
      family.value?.focus(options);
    },
    editor,
  });
  tokenInputControllers.set(controller, family);
  return controller;
}
