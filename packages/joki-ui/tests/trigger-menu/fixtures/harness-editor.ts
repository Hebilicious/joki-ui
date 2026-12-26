import { shallowRef } from "vue";
import {
  textDiff,
  type EditorChange,
  type EditorReplaceOptions,
  type TextEditorAdapter,
  type TextRange,
  type TextRect,
  type TokenInsert,
} from "../../../src/shared/text-editor.js";

export interface ReplaceCall {
  readonly range: TextRange;
  readonly content: string | TokenInsert;
  readonly options: EditorReplaceOptions | undefined;
}

export interface HarnessEditor {
  readonly adapter: TextEditorAdapter;
  readonly element: HTMLDivElement;
  readonly replacements: ReplaceCall[];
  readonly submits: (Event | undefined)[];
  readonly editorEnters: number[];
  readonly value: () => string;
  mount(parent: ParentNode): void;
  setText(next: string, options?: { readonly user?: boolean; readonly caret?: number }): void;
  setCaret(offset: number | null): void;
  setComposing(value: boolean): void;
  setRect(rect: TextRect): void;
  dispose(): void;
}

export function createHarnessEditor(
  options: {
    readonly tokens?: boolean;
    readonly role?: "textbox" | "combobox";
    readonly label?: string;
    readonly doc?: Document;
  } = {},
): HarnessEditor {
  const doc = options.doc ?? document;
  const listeners = new Set<(change: EditorChange) => void>();
  const el = doc.createElement("div");
  el.setAttribute("contenteditable", "true");
  el.setAttribute("role", options.role ?? "textbox");
  el.setAttribute("tabindex", "0");
  el.setAttribute("aria-label", options.label ?? "Prompt");
  el.setAttribute("data-state", "empty");
  el.style.width = "300px";
  el.style.minHeight = "40px";

  const mountedEl = shallowRef<HTMLElement | undefined>(undefined);
  let text = "";
  let sel: TextRange | null = null;
  let composing = false;
  let rect: TextRect = { x: 140, y: 80, width: 0, height: 20 };
  const replacements: ReplaceCall[] = [];
  const submits: (Event | undefined)[] = [];
  const editorEnters: number[] = [];

  const emit = (change: EditorChange) => {
    for (const listener of listeners) listener(change);
  };

  const onKeydown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.defaultPrevented) editorEnters.push(1);
  };
  el.addEventListener("keydown", onKeydown);

  const adapter: TextEditorAdapter = {
    get element() {
      return mountedEl.value;
    },
    textBefore(length) {
      if (sel === null) return null;
      const offset = Math.max(0, sel.end - length);
      return { text: text.slice(offset, sel.end), offset };
    },
    selection: () => sel,
    rectAt: () => rect,
    replace(range, content, replaceOptions) {
      replacements.push({ range, content, options: replaceOptions });
      const inserted = typeof content === "string" ? content : options.tokens ? "\uFFFC " : content.label;
      text = text.slice(0, range.start) + inserted + text.slice(range.end);
      const nextCaret = range.start + inserted.length;
      sel = { start: nextCaret, end: nextCaret };
      el.textContent = text;
      el.setAttribute("data-state", text.length > 0 ? "filled" : "empty");
      emit({ type: "input", range, inserted, user: false });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    composing: () => composing,
    tokens: options.tokens,
    submit: (event) => {
      submits.push(event);
    },
  };

  return {
    adapter,
    element: el,
    replacements,
    submits,
    editorEnters,
    value: () => text,
    mount(parent) {
      parent.prepend(el);
      mountedEl.value = el;
    },
    setText(next, opts = {}) {
      const { range, inserted } = textDiff(text, next);
      text = next;
      const caret = opts.caret ?? next.length;
      sel = { start: caret, end: caret };
      el.textContent = text;
      el.setAttribute("data-state", text.length > 0 ? "filled" : "empty");
      emit({ type: "input", range, inserted, user: opts.user ?? true });
    },
    setCaret(offset) {
      sel = offset === null ? null : { start: offset, end: offset };
      emit({ type: "selection" });
    },
    setComposing(value) {
      composing = value;
      emit({ type: value ? "compositionstart" : "compositionend" });
    },
    setRect(next) {
      rect = next;
    },
    dispose() {
      el.removeEventListener("keydown", onKeydown);
      el.remove();
      mountedEl.value = undefined;
    },
  };
}
