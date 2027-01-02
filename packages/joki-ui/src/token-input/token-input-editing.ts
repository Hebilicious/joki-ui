/* Contenteditable input, keyboard, clipboard, drag-and-drop, and IME bindings for JokiTokenInput.

   Adapted from ui-sdk's token-input-editing module (https://github.com/vercel-labs/ui,
   packages/core/src/components/token-input/token-input-editing.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { isInputMethodKeydown } from "../shared/input-method.js";
import { isRightToLeft } from "../shared/roving-focus.js";
import type { TextRange, Token } from "../shared/text-editor.js";
import type { TokenDeletion, TokenInputCopyMode, TokenInputSubmitOn } from "./token-input-context.js";
import {
  fromText,
  isToken,
  lineBoundary,
  offsetText,
  replaceRange,
  sliceValue,
  toLabel,
  toText,
  tokenAt,
  valueLength,
  wordBoundary,
  type TokenCodec,
  type TokenInputValue,
} from "./token-input-model.js";
import type { TokenView } from "./token-input-view.js";

const HTML_TOKENS_ATTR = "data-joki-tokens";
const HTML_TOKENS_PATTERN = /data-joki-tokens="([^"]*)"/;

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
}

function unescapeHtml(text: string): string {
  return text.replace(/&(#\d+|quot|amp|lt|gt);/g, (match, code: string) => {
    if (code.startsWith("#")) return String.fromCharCode(Number(code.slice(1)));
    switch (code) {
      case "quot":
        return '"';
      case "amp":
        return "&";
      case "lt":
        return "<";
      case "gt":
        return ">";
      default:
        return match;
    }
  });
}

function isApplePlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

function charLength(text: string, offset: number, direction: -1 | 1): number {
  const code = text.charCodeAt(direction < 0 ? offset - 1 : offset);
  const surrogate = direction < 0 ? code >= 0xdc00 && code <= 0xdfff : code >= 0xd800 && code <= 0xdbff;
  return surrogate ? 2 : 1;
}

function deletionTarget(type: string, value: TokenInputValue, at: number, direction: -1 | 1): number {
  if (type.includes("Word")) return wordBoundary(value, at, direction);
  if (type.includes("Line")) return lineBoundary(value, at, direction);
  return at + direction * charLength(offsetText(value), at, direction);
}

export interface TokenEditingEngine {
  readonly latest: () => TokenInputValue;
  readonly editable: () => boolean;
  readonly codec: () => TokenCodec;
  readonly describe: (token: Token) => string;
  readonly tokenDeletion: () => TokenDeletion;
  readonly copyMode: () => TokenInputCopyMode;
  readonly submitOn: () => TokenInputSubmitOn;
  readonly composing: () => boolean;
  readonly armedTokenId: () => string | null;
  readonly draggedRange: () => TextRange | null;
  readonly armToken: (tokenId: string) => void;
  readonly disarm: () => void;
  readonly startComposition: () => void;
  readonly endComposition: () => void;
  readonly startDrag: (range: TextRange) => void;
  readonly endDrag: () => void;
  readonly finishDrop: () => void;
  readonly blur: () => void;
  readonly setFocused: (focused: boolean) => void;
  readonly setSelection: (range: TextRange | null) => void;
  readonly seal: () => void;
  readonly say: (message: string) => void;
  readonly caretAt: (offset: number) => TextRange;
  readonly canSubmit: () => boolean;
  readonly submit: (event?: Event) => void;
  readonly undo: (event?: Event) => boolean;
  readonly redo: (event?: Event) => boolean;
  readonly commit: (
    next: TokenInputValue,
    details: {
      readonly reason: "input-change" | "paste" | "drop" | "cut";
      readonly event?: Event | undefined;
      readonly inputType?: string | undefined;
      readonly selection: TextRange;
      readonly group?: string | undefined;
    },
  ) => boolean;
}

export function bindTokenEditing(el: HTMLElement, view: TokenView, engine: TokenEditingEngine): () => void {
  const doc = el.ownerDocument;
  let lastEnd = -1;
  let afterSpace = false;

  const value = () => engine.latest();

  function edit(
    next: TokenInputValue,
    selection: TextRange,
    details: {
      readonly reason: "input-change" | "paste" | "drop" | "cut";
      readonly event?: Event | undefined;
      readonly inputType?: string | undefined;
      readonly group?: string | undefined;
      readonly at?: number | undefined;
    },
  ): void {
    if (details.group !== undefined && details.at !== undefined && details.at !== lastEnd) {
      engine.seal();
    }
    engine.commit(next, {
      reason: details.reason,
      event: details.event,
      inputType: details.inputType,
      selection,
      group: details.group,
    });
    lastEnd = details.group !== undefined ? selection.end : -1;
  }

  function removeToken(token: Token, offset: number, event: InputEvent, inputType: string): void {
    const current = value();
    const tokenId = token.id ?? "";
    const policy = engine.tokenDeletion();
    const range: TextRange = { start: offset, end: offset + 1 };
    if (policy === "select" && engine.armedTokenId() !== tokenId) {
      engine.armToken(tokenId);
      view.select(range);
      engine.setSelection(range);
      engine.say(`${token.label}, ${engine.describe(token)}, selected. Press Backspace again to remove it`);
      return;
    }
    engine.disarm();
    const trigger = typeof token.data?.trigger === "string" ? token.data.trigger : "";
    const text = policy === "revert" ? `${trigger}${token.label}` : "";
    const replacement = text.length > 0 ? [text] : [];
    const end = offset + text.length;
    edit(replaceRange(current, range, replacement), engine.caretAt(end), {
      reason: "input-change",
      event,
      inputType,
    });
  }

  function remove(type: string, range: TextRange, event: InputEvent): void {
    const current = value();
    if (range.start !== range.end) {
      engine.disarm();
      edit(replaceRange(current, range, []), engine.caretAt(range.start), {
        reason: type === "deleteByCut" ? "cut" : "input-change",
        event,
        inputType: type,
      });
      return;
    }
    const direction: -1 | 1 = type.includes("Backward") ? -1 : 1;
    const at = range.start;
    const neighbour = direction < 0 ? at - 1 : at;
    const token = tokenAt(current, neighbour);
    if (token && /^delete(Content|Word)/.test(type)) {
      removeToken(token, neighbour, event, type);
      return;
    }
    engine.disarm();
    const target = Math.max(0, Math.min(deletionTarget(type, current, at, direction), valueLength(current)));
    if (target === at) return;
    const start = Math.min(at, target);
    edit(replaceRange(current, { start, end: Math.max(at, target) }, []), engine.caretAt(start), {
      reason: "input-change",
      event,
      inputType: type,
      group: "delete",
      at,
    });
  }

  function targetRange(event: InputEvent): TextRange | null {
    const [target] = event.getTargetRanges?.() ?? [];
    if (!target) return null;
    return {
      start: view.offsetAt(target.startContainer, target.startOffset),
      end: view.offsetAt(target.endContainer, target.endOffset),
    };
  }

  function insertText(text: string, range: TextRange, event: InputEvent): void {
    if (afterSpace && /\S/.test(text)) {
      engine.seal();
    }
    afterSpace = /\s$/.test(text);
    edit(replaceRange(value(), range, [text]), engine.caretAt(range.start + text.length), {
      reason: "input-change",
      event,
      inputType: event.inputType,
      group: "insert",
      at: range.start,
    });
  }

  function onBeforeInput(event: InputEvent): void {
    const type = event.inputType;
    if (!engine.editable()) {
      event.preventDefault();
      return;
    }
    if (type === "historyUndo" || type === "historyRedo") {
      event.preventDefault();
      if (type === "historyUndo") engine.undo(event);
      else engine.redo(event);
      return;
    }
    if (type === "insertCompositionText" || engine.composing()) return;
    const range = view.selection();
    if (!range) return;
    const anchor = doc.getSelection()?.anchorNode ?? null;
    if (type === "insertText" || type === "insertReplacementText") {
      const text = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
      const target = targetRange(event) ?? range;
      if (type === "insertText" && target.start === target.end && !view.inHost(anchor)) {
        return;
      }
      event.preventDefault();
      insertText(text, target, event);
      return;
    }
    event.preventDefault();
    if (type === "insertParagraph" || type === "insertLineBreak") {
      insertText("\n", range, event);
      return;
    }
    if (type.startsWith("delete")) {
      remove(type, range, event);
      return;
    }
    if (type === "insertFromYank") {
      insertText(event.data ?? "", range, event);
    }
  }

  function reconcile(event?: InputEvent): void {
    if (!engine.editable()) {
      view.render(value());
      return;
    }
    const next = view.read();
    const selection = view.selection() ?? engine.caretAt(valueLength(next));
    const text = event?.data ?? "";
    if (afterSpace && /\S/.test(text)) {
      engine.seal();
    }
    if (text.length > 0) {
      afterSpace = /\s$/.test(text);
    }
    edit(next, selection, {
      reason: "input-change",
      event,
      inputType: event?.inputType,
      group: event ? "insert" : undefined,
      at: selection.end - text.length,
    });
  }

  function onInput(event: Event): void {
    const inputEvent = event as InputEvent;
    if (engine.composing() || inputEvent.isComposing) return;
    reconcile(inputEvent);
  }

  function crossToken(event: KeyboardEvent): void {
    const range = view.selection();
    if (!range || range.start !== range.end) return;
    const forward = (event.key === "ArrowRight") !== isRightToLeft(el);
    const target = forward ? range.end : range.start - 1;
    if (!tokenAt(value(), target)) return;
    event.preventDefault();
    view.select(engine.caretAt(forward ? target + 1 : target));
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || isInputMethodKeydown(event) || engine.composing()) return;
    const apple = isApplePlatform();
    const mod = apple ? event.metaKey : event.ctrlKey;
    const key = event.key.toLowerCase();
    if (mod && !event.altKey && key === "z") {
      event.preventDefault();
      if (!engine.editable()) return;
      if (event.shiftKey) engine.redo(event);
      else engine.undo(event);
      return;
    }
    if (!apple && event.ctrlKey && key === "y") {
      event.preventDefault();
      if (engine.editable()) engine.redo(event);
      return;
    }
    if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && !event.shiftKey && !mod && !event.altKey) {
      crossToken(event);
      return;
    }
    if (mod && (key === "b" || key === "i" || key === "u")) {
      event.preventDefault();
      return;
    }
    if (event.key === "Enter") {
      const submitOn = engine.submitOn();
      const submits =
        submitOn === "enter"
          ? !event.shiftKey && !mod && !event.altKey
          : submitOn === "mod+enter"
            ? mod && !event.shiftKey
            : false;
      if (!submits || !engine.canSubmit()) return;
      event.preventDefault();
      engine.submit(event);
    }
  }

  function writeClipboard(data: DataTransfer | null, range: TextRange): void {
    if (!data) return;
    const part = sliceValue(value(), range.start, range.end);
    const text = toText(part, engine.codec());
    data.setData("text/plain", engine.copyMode() === "label" ? toLabel(part) : text);
    data.setData("text/html", `<span ${HTML_TOKENS_ATTR}="${escapeHtml(text)}">${escapeHtml(toLabel(part))}</span>`);
  }

  function readClipboard(data: DataTransfer | null): TokenInputValue {
    if (!data) return [];
    const tokens = HTML_TOKENS_PATTERN.exec(data.getData("text/html"));
    const encoded = tokens?.[1];
    return fromText(encoded !== undefined ? unescapeHtml(encoded) : data.getData("text/plain"), engine.codec());
  }

  function onCopy(event: ClipboardEvent): void {
    const range = view.selection();
    if (!range || range.start === range.end) return;
    event.preventDefault();
    writeClipboard(event.clipboardData, range);
  }

  function onCut(event: ClipboardEvent): void {
    const range = view.selection();
    if (!range || range.start === range.end) return;
    event.preventDefault();
    if (!engine.editable()) return;
    writeClipboard(event.clipboardData, range);
    edit(replaceRange(value(), range, []), engine.caretAt(range.start), {
      reason: "cut",
      event,
    });
  }

  function onPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const range = view.selection();
    if (!range || !engine.editable()) return;
    const content = readClipboard(event.clipboardData);
    if (content.length === 0) return;
    edit(replaceRange(value(), range, content), engine.caretAt(range.start + valueLength(content)), {
      reason: "paste",
      event,
    });
  }

  function onDragStart(event: DragEvent): void {
    const range = view.selection();
    if (!range || range.start === range.end) return;
    engine.startDrag(range);
    writeClipboard(event.dataTransfer, range);
  }

  function onDragEnd(): void {
    engine.endDrag();
  }

  function pointFrom(event: DragEvent): readonly [Node, number] | null {
    const docWithCaret = doc as Document & {
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    };
    const position = docWithCaret.caretPositionFromPoint?.(event.clientX, event.clientY);
    if (position) return [position.offsetNode, position.offset];
    const range = doc.caretRangeFromPoint?.(event.clientX, event.clientY);
    return range ? [range.startContainer, range.startOffset] : null;
  }

  function onDrop(event: DragEvent): void {
    event.preventDefault();
    const source = engine.draggedRange();
    engine.finishDrop();
    if (!engine.editable()) return;
    const point = pointFrom(event);
    let current = value();
    let at = point ? view.offsetAt(point[0], point[1]) : valueLength(current);
    const isCopy = event.ctrlKey || event.altKey;
    const content =
      source !== null
        ? sliceValue(current, source.start, source.end).map((segment) =>
            isCopy && isToken(segment)
              ? { ...segment, id: undefined, ...(segment.status === "pending" ? { status: undefined } : {}) }
              : segment,
          )
        : readClipboard(event.dataTransfer);
    if (content.length === 0) return;
    if (source !== null && !isCopy) {
      if (at > source.start && at < source.end) return;
      current = replaceRange(current, source, []);
      if (at >= source.end) {
        at -= source.end - source.start;
      }
    }
    edit(replaceRange(current, engine.caretAt(at), content), engine.caretAt(at + valueLength(content)), {
      reason: "drop",
      event,
    });
  }

  function onCompositionStart(): void {
    engine.startComposition();
  }

  function onCompositionEnd(): void {
    engine.endComposition();
    engine.seal();
    reconcile();
    engine.seal();
  }

  function onSelectionChange(): void {
    const selected = doc.getSelection();
    if (!selected || selected.rangeCount === 0 || !el.contains(selected.anchorNode)) return;
    const range = view.selection();
    if (!range) return;
    if (view.inHost(selected.anchorNode) || view.inHost(selected.focusNode)) {
      view.select(range);
    }
    const armed = engine.armedTokenId();
    if (armed !== null && !(range.end - range.start === 1 && tokenAt(value(), range.start)?.id === armed)) {
      engine.disarm();
    }
    engine.setSelection(range);
  }

  function onFocus(): void {
    engine.setFocused(true);
    engine.setSelection(view.selection());
  }

  function onBlur(): void {
    engine.blur();
    engine.setFocused(false);
  }

  const listeners: readonly (readonly [EventTarget, string, EventListener])[] = [
    [el, "beforeinput", onBeforeInput as EventListener],
    [el, "input", onInput],
    [el, "keydown", onKeyDown as EventListener],
    [el, "copy", onCopy as EventListener],
    [el, "cut", onCut as EventListener],
    [el, "paste", onPaste as EventListener],
    [el, "dragstart", onDragStart as EventListener],
    [el, "dragend", onDragEnd],
    [el, "drop", onDrop as EventListener],
    [el, "compositionstart", onCompositionStart],
    [el, "compositionend", onCompositionEnd],
    [el, "focus", onFocus],
    [el, "blur", onBlur],
    [doc, "selectionchange", onSelectionChange],
  ];

  for (const [target, type, listener] of listeners) {
    target.addEventListener(type, listener);
  }
  if (doc.activeElement === el) {
    onFocus();
  }

  return () => {
    for (const [target, type, listener] of listeners) {
      target.removeEventListener(type, listener);
    }
  };
}
