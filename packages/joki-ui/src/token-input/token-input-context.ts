import { createActor, createCallbackLogic, setup, types } from "xstate";
import { customRef, markRaw, toRaw, type InjectionKey, type ShallowRef } from "vue";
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

declare const TOKEN_INPUT_CONTROLLER_BRAND: unique symbol;

export interface TokenInputController extends TokenInputPublicApi {
  readonly [TOKEN_INPUT_CONTROLLER_BRAND]: true;
}

type EditorListener = (change: EditorChange) => void;

interface ControllerSubscriptionContext {
  readonly family: TokenInputFamily | null;
  readonly listeners: ReadonlySet<EditorListener>;
  readonly dispatch: (change: EditorChange) => void;
}

const editorSubscriptionActor = createCallbackLogic<
  { readonly type: never },
  { readonly family: TokenInputFamily; readonly dispatch: (change: EditorChange) => void }
>(({ input }) => input.family.editor.subscribe(input.dispatch));

const tokenInputControllerMachine = setup({
  schemas: {
    input: types<{
      readonly dispatch: (change: EditorChange) => void;
    }>(),
    context: types<ControllerSubscriptionContext>(),
    events: {
      ATTACH: types<{ readonly family: TokenInputFamily }>(),
      DETACH: types<{ readonly family: TokenInputFamily }>(),
      SUBSCRIBE: types<{ readonly listener: EditorListener }>(),
      UNSUBSCRIBE: types<{ readonly listener: EditorListener }>(),
    },
  },
  actors: {
    editorSubscription: editorSubscriptionActor,
  },
}).createMachine({
  id: "tokenInputController" as const,
  initial: "detached",
  context: ({ input }) => ({
    family: null,
    listeners: new Set<EditorListener>(),
    dispatch: input.dispatch,
  }),
  states: {
    detached: {
      on: {
        ATTACH: ({ context, event }) => ({
          target: context.listeners.size > 0 ? "subscribed" : "attachedIdle",
          context: { ...context, family: event.family },
        }),
        SUBSCRIBE: ({ context, event }) => {
          const next = new Set(context.listeners);
          next.add(event.listener);
          return { context: { ...context, listeners: next } };
        },
        UNSUBSCRIBE: ({ context, event }) => {
          const next = new Set(context.listeners);
          next.delete(event.listener);
          return { context: { ...context, listeners: next } };
        },
      },
    },
    attachedIdle: {
      on: {
        ATTACH: ({ context, event }) => ({
          context: { ...context, family: event.family },
        }),
        DETACH: ({ context, event }) =>
          context.family === event.family ? { target: "detached", context: { ...context, family: null } } : {},
        SUBSCRIBE: ({ context, event }) => {
          const next = new Set(context.listeners);
          next.add(event.listener);
          return { target: "subscribed", context: { ...context, listeners: next } };
        },
      },
    },
    subscribed: {
      invoke: {
        src: "editorSubscription",
        input: ({ context }) => ({
          family: context.family!,
          dispatch: context.dispatch,
        }),
      },
      on: {
        ATTACH: ({ context, event }) => ({
          target: "subscribed",
          reenter: true,
          context: { ...context, family: event.family },
        }),
        DETACH: ({ context, event }) =>
          context.family === event.family ? { target: "detached", context: { ...context, family: null } } : {},
        SUBSCRIBE: ({ context, event }) => {
          const next = new Set(context.listeners);
          next.add(event.listener);
          return { context: { ...context, listeners: next } };
        },
        UNSUBSCRIBE: ({ context, event }) => {
          const next = new Set(context.listeners);
          next.delete(event.listener);
          return next.size === 0
            ? { target: "attachedIdle", context: { ...context, listeners: next } }
            : { context: { ...context, listeners: next } };
        },
      },
    },
  },
});

const tokenInputControllers = new WeakMap<
  TokenInputController,
  {
    readonly attach: (family: TokenInputFamily) => void;
    readonly detach: (family: TokenInputFamily) => void;
  }
>();

export function attachTokenInputController(controller: TokenInputController, family: TokenInputFamily): () => void {
  const slot = tokenInputControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.attach(family);
  return () => {
    slot.detach(family);
  };
}

export function createTokenInputController(): TokenInputController {
  const actor = createActor(tokenInputControllerMachine, {
    input: {
      dispatch: (change) => {
        for (const listener of actor.getSnapshot().context.listeners) {
          listener(change);
        }
      },
    },
  });
  actor.start();

  const family = customRef<TokenInputFamily | null>((track, trigger) => {
    let lastFamily: TokenInputFamily | null = actor.getSnapshot().context.family;
    actor.subscribe((snapshot) => {
      if (snapshot.context.family !== lastFamily) {
        lastFamily = snapshot.context.family;
        trigger();
      }
    });
    return {
      get: () => {
        track();
        return actor.getSnapshot().context.family;
      },
      set: () => {},
    };
  });

  const editor: TextEditorAdapter = {
    get element() {
      return family.value?.editor.element;
    },
    textBefore: (length) => family.value?.editor.textBefore(length) ?? null,
    selection: () => family.value?.editor.selection() ?? null,
    rectAt: (offset) => family.value?.editor.rectAt(offset) ?? null,
    replace: (range, content, options) => {
      family.value?.editor.replace(range, content, options);
    },
    subscribe(listener) {
      actor.send({ type: "SUBSCRIBE", listener });
      return () => {
        actor.send({ type: "UNSUBSCRIBE", listener });
      };
    },
    composing: () => family.value?.editor.composing() ?? false,
    tokens: true,
    submit: (event) => {
      family.value?.editor.submit?.(event);
    },
  };

  const raw: TokenInputPublicApi = {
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
  };
  const controller = markRaw(raw) as TokenInputController;
  tokenInputControllers.set(controller, {
    attach: (next) => actor.send({ type: "ATTACH", family: next }),
    detach: (prev) => actor.send({ type: "DETACH", family: prev }),
  });
  return controller;
}
