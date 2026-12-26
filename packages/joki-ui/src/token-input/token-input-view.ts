/* Contenteditable DOM reconciliation, caret mapping, and SSR static markup for JokiTokenInput.

   Adapted from ui-sdk's token-input-view module (https://github.com/vercel-labs/ui,
   packages/core/src/components/token-input/token-input-view.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { HIDDEN_INPUT_STYLE } from "../shared/form.js";
import type { TextRange, TextRect, Token } from "../shared/text-editor.js";
import { isToken, type TokenInputValue } from "./token-input-model.js";

const ANCHOR = "\u200b";
const HOST_ID_ATTR = "data-token-id";
const HOST_ATTR = "data-joki-token-host";
const LABEL_ATTR = "data-joki-token-label";
const SERVER_INDEX_ATTR = "data-token-index";
const SENTINEL_ATTR = "data-joki-sentinel";
const SENTINEL = Symbol("sentinel");

type Desired = string | Token | typeof SENTINEL;

export interface TokenHostEntry {
  readonly id: string;
  readonly token: Token;
  readonly host: HTMLElement;
}

function layout(value: readonly (string | Token)[]): Desired[] {
  const nodes: Desired[] = [];
  value.forEach((segment, index) => {
    if (isToken(segment)) {
      const lastIndex = nodes.length - 1;
      const last = nodes[lastIndex];
      if (typeof last === "string") {
        nodes[lastIndex] = last + ANCHOR;
      } else {
        nodes.push(ANCHOR);
      }
      nodes.push(segment, ANCHOR);
      return;
    }
    const lastIndex = nodes.length - 1;
    const last = nodes[lastIndex];
    if (index > 0 && typeof last === "string") {
      nodes[lastIndex] = last + segment;
    } else {
      nodes.push(segment);
    }
  });
  const last = value.at(-1);
  if (isToken(last) || (typeof last === "string" && last.endsWith("\n"))) {
    nodes.push(SENTINEL);
  }
  return nodes;
}

function isElement(node: Node | null): node is HTMLElement {
  return node !== null && node.nodeType === Node.ELEMENT_NODE;
}

function isHost(node: Node | null): node is HTMLElement {
  return isElement(node) && node.hasAttribute(HOST_ID_ATTR);
}

function isSentinel(node: Node | null): boolean {
  return isElement(node) && node.hasAttribute(SENTINEL_ATTR);
}

function realLength(text: string): number {
  return text.replaceAll(ANCHOR, "").length;
}

function escapeHtmlAttr(text: string): string {
  return text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
}

export interface TokenViewOptions {
  readonly describe: (token: Token) => string;
  readonly customContent: () => boolean;
  readonly onHosts: () => void;
}

export function createTokenView(el: HTMLElement, options: TokenViewOptions) {
  const doc = el.ownerDocument;
  interface HostEntry {
    readonly host: HTMLElement;
    readonly content: HTMLElement;
    readonly label: HTMLElement;
    readonly labelText: Text;
    token: Token;
  }

  const hosts = new Map<string, HostEntry>();
  let hostCount = 0;

  function showLabel({ content, labelText, token }: HostEntry): void {
    if (options.customContent()) {
      labelText.remove();
      return;
    }
    if (labelText.data !== token.label) {
      labelText.data = token.label;
    }
    if (labelText.parentNode !== content) {
      content.prepend(labelText);
    }
  }

  function writeHostAttrs(element: HTMLElement, token: Token): void {
    element.setAttribute("data-token-type", token.type);
    if (!element.hasAttribute("data-state")) {
      element.setAttribute("data-state", "unselected");
    }
    for (const status of ["pending", "unresolved"] as const) {
      if (token.status === status) {
        element.setAttribute(`data-${status}`, "");
      } else {
        element.removeAttribute(`data-${status}`);
      }
    }
  }

  function hostFor(token: Token): HTMLElement {
    const id = token.id ?? "";
    let entry = hosts.get(id);
    if (!entry) {
      const host = doc.createElement("span");
      host.setAttribute(HOST_ID_ATTR, id);
      host.setAttribute(HOST_ATTR, "");
      host.setAttribute("contenteditable", "false");
      host.setAttribute("spellcheck", "false");
      host.setAttribute("data-state", "unselected");
      const content = doc.createElement("span");
      const label = doc.createElement("span");
      label.style.cssText = HIDDEN_INPUT_STYLE;
      label.setAttribute(LABEL_ATTR, "");
      host.append(content, label);
      entry = { host, content, label, labelText: doc.createTextNode(""), token };
      hosts.set(id, entry);
    }
    entry.token = token;
    const description = ` ${options.describe(token)}`;
    if (entry.label.textContent !== description) {
      entry.label.textContent = description;
    }
    showLabel(entry);
    writeHostAttrs(entry.host, token);
    return entry.host;
  }

  function render(value: readonly (string | Token)[]): void {
    const wanted = layout(value);
    const used = new Set<string>();
    let cursor = el.firstChild;
    for (const item of wanted) {
      if (item === SENTINEL) {
        if (isSentinel(cursor)) {
          cursor = cursor?.nextSibling ?? null;
        } else {
          const br = doc.createElement("br");
          br.setAttribute(SENTINEL_ATTR, "");
          el.insertBefore(br, cursor);
        }
        continue;
      }
      if (typeof item === "string") {
        if (cursor !== null && cursor.nodeType === Node.TEXT_NODE) {
          const textNode = cursor as Text;
          if (textNode.data !== item) {
            textNode.data = item;
          }
          cursor = cursor.nextSibling;
        } else {
          el.insertBefore(doc.createTextNode(item), cursor);
        }
        continue;
      }
      const element = hostFor(item);
      if (item.id !== undefined) used.add(item.id);
      if (cursor === element) {
        cursor = cursor.nextSibling;
      } else {
        el.insertBefore(element, cursor);
      }
    }
    while (cursor !== null) {
      const next = cursor.nextSibling;
      cursor.remove();
      cursor = next;
    }
    let changed = false;
    for (const [id, entry] of hosts) {
      if (!used.has(id)) {
        entry.host.remove();
        hosts.delete(id);
        changed = true;
      }
    }
    if (changed || used.size !== hostCount) {
      hostCount = used.size;
      options.onHosts();
    }
  }

  function read(rendered: readonly Token[] = []): TokenInputValue {
    const value: TokenInputValue = [];
    const walk = (parent: Node, nested: boolean) => {
      parent.childNodes.forEach((node, index) => {
        if (node.nodeType === Node.TEXT_NODE) {
          value.push((node as Text).data.replaceAll(ANCHOR, ""));
          return;
        }
        if (!isElement(node)) return;
        if (node.hasAttribute(HOST_ID_ATTR)) {
          const id = node.getAttribute(HOST_ID_ATTR);
          const entry = id !== null ? hosts.get(id) : undefined;
          if (entry && entry.host === node && node.isConnected) {
            value.push(entry.token);
          }
          return;
        }
        if (node.hasAttribute(SENTINEL_ATTR)) return;
        if (node.hasAttribute(HOST_ATTR)) {
          const rawIndex = node.getAttribute(SERVER_INDEX_ATTR);
          const token = rawIndex !== null ? rendered[Number(rawIndex)] : undefined;
          if (token) value.push(token);
          return;
        }
        const name = node.localName;
        if (name === "br") {
          value.push("\n");
          return;
        }
        const block = name === "div" || name === "p";
        if (block && (index > 0 || nested)) {
          value.push("\n");
        }
        walk(node, nested || block);
      });
    };
    walk(el, false);
    return value;
  }

  function hostOf(node: Node | null): HTMLElement | null {
    const element = isElement(node) ? node : node?.parentElement ?? null;
    const host = element?.closest<HTMLElement>(`[${HOST_ID_ATTR}]`) ?? null;
    return host !== null && el.contains(host) ? host : null;
  }

  function lengthOf(node: Node): number {
    if (node.nodeType === Node.TEXT_NODE) {
      return realLength((node as Text).data);
    }
    if (isHost(node)) return 1;
    if (isSentinel(node)) return 0;
    if (isElement(node) && node.localName === "br") return 1;
    let total = 0;
    node.childNodes.forEach((child) => {
      total += lengthOf(child);
    });
    return total;
  }

  function startOf(node: Node): number {
    let total = 0;
    for (let current: Node | null = node; current !== null && current !== el; current = current.parentNode) {
      for (let sibling = current.previousSibling; sibling !== null; sibling = sibling.previousSibling) {
        total += lengthOf(sibling);
      }
    }
    return total;
  }

  function isAtEndOfHost(host: HTMLElement, node: Node, offset: number): boolean {
    if (node === host) return offset > 0;
    const content = host.firstElementChild;
    if (content === null || !content.contains(node)) return true;
    const tail = doc.createRange();
    tail.setStart(node, offset);
    tail.setEnd(content, content.childNodes.length);
    return tail.toString().length === 0;
  }

  function offsetOf(node: Node, offset: number, after = false, collapsed = false): number {
    const host = hostOf(node);
    if (host !== null) {
      const past = after || (collapsed ? isAtEndOfHost(host, node, offset) : host === node && offset > 0);
      return startOf(host) + (past ? 1 : 0);
    }
    if (node.nodeType === Node.TEXT_NODE) {
      return startOf(node) + realLength((node as Text).data.slice(0, offset));
    }
    let total = node === el ? 0 : startOf(node);
    for (let index = 0; index < offset && index < node.childNodes.length; index += 1) {
      const child = node.childNodes[index];
      if (child) total += lengthOf(child);
    }
    return total;
  }

  function pointAt(offset: number): readonly [Node, number] {
    let remaining = offset;
    for (const child of el.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        const data = (child as Text).data;
        const length = realLength(data);
        if (remaining <= length) {
          let index = data.startsWith(ANCHOR) && data.length > 1 ? 1 : 0;
          for (let counted = 0; counted < remaining; index += 1) {
            if (data[index] !== ANCHOR) {
              counted += 1;
            }
          }
          return [child, index];
        }
        remaining -= length;
      } else {
        remaining -= lengthOf(child);
      }
    }
    return [el, el.childNodes.length - (isSentinel(el.lastChild) ? 1 : 0)];
  }

  function selection(): TextRange | null {
    const selected = doc.getSelection();
    if (!selected || selected.rangeCount === 0 || !el.contains(selected.anchorNode)) {
      return null;
    }
    const range = selected.getRangeAt(0);
    const start = offsetOf(range.startContainer, range.startOffset, false, range.collapsed);
    const end = offsetOf(range.endContainer, range.endOffset, !range.collapsed, range.collapsed);
    return { start: Math.min(start, end), end: Math.max(start, end) };
  }

  function select({ start, end }: TextRange): void {
    const selected = doc.getSelection();
    if (!selected) return;
    const [startNode, startOffset] = pointAt(start);
    const [endNode, endOffset] = start === end ? [startNode, startOffset] : pointAt(end);
    const current = selected.rangeCount > 0 ? selected.getRangeAt(0) : null;
    if (
      current !== null &&
      current.startContainer === startNode &&
      current.startOffset === startOffset &&
      current.endContainer === endNode &&
      current.endOffset === endOffset
    ) {
      return;
    }
    selected.setBaseAndExtent(startNode, startOffset, endNode, endOffset);
  }

  function rectAt(offset: number): TextRect | null {
    if (!el.isConnected) return null;
    const [node, index] = pointAt(offset);
    const range = doc.createRange();
    range.setStart(node, index);
    range.collapse(true);
    const rect = range.getBoundingClientRect();
    if (rect.height > 0) {
      return { x: rect.x, y: rect.y, width: 0, height: rect.height };
    }
    if (node.nodeType === Node.TEXT_NODE && index > 0) {
      range.setStart(node, index - 1);
      range.setEnd(node, index);
      const before = range.getBoundingClientRect();
      if (before.height > 0) {
        return { x: before.right, y: before.y, width: 0, height: before.height };
      }
    }
    const previous = node.nodeType === Node.TEXT_NODE ? node.previousSibling : node.childNodes[index - 1] ?? null;
    if (isHost(previous)) {
      const box = previous.getBoundingClientRect();
      return { x: box.right, y: box.y, width: 0, height: box.height };
    }
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return {
      x: box.x + (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.borderLeftWidth) || 0),
      y: box.y + (Number.parseFloat(style.paddingTop) || 0) + (Number.parseFloat(style.borderTopWidth) || 0),
      width: 0,
      height: Number.parseFloat(style.lineHeight) || (Number.parseFloat(style.fontSize) || 16) * 1.2,
    };
  }

  function typedBeforeBind(value: readonly (string | Token)[]): TokenInputValue | undefined {
    const server = doc.createElement("template");
    server.innerHTML = renderStaticHtml(value, options.describe);
    if (el.firstChild === null || el.querySelector(`[${HOST_ID_ATTR}]`) !== null || el.innerHTML === server.innerHTML) {
      return undefined;
    }
    return read(value.filter(isToken));
  }

  function setSelected(selectedIds: ReadonlySet<string>): void {
    for (const [id, entry] of hosts) {
      const nextState = selectedIds.has(id) ? "selected" : "unselected";
      if (entry.host.getAttribute("data-state") !== nextState) {
        entry.host.setAttribute("data-state", nextState);
      }
    }
  }

  return {
    render,
    read: () => read(),
    typedBeforeBind,
    selection,
    select,
    rectAt,
    offsetAt: (node: Node, offset: number) => offsetOf(node, offset),
    inHost: (node: Node | null) => hostOf(node) !== null,
    hosts: (): TokenHostEntry[] => [...hosts].map(([id, { token, content }]) => ({ id, token, host: content })),
    hostElement: (id: string) => hosts.get(id)?.host,
    setSelected,
    showLabels: () => hosts.forEach(showLabel),
    destroy() {
      hosts.clear();
      hostCount = 0;
      options.onHosts();
    },
  };
}

export type TokenView = ReturnType<typeof createTokenView>;

export function renderStaticHtml(value: readonly (string | Token)[], describe: (token: Token) => string): string {
  let tokens = 0;
  return layout(value)
    .map((item) => {
      if (item === SENTINEL) {
        return `<br ${SENTINEL_ATTR}="">`;
      }
      if (typeof item === "string") {
        return escapeHtmlAttr(item);
      }
      const pending = item.status === "pending" ? ' data-pending=""' : "";
      const unresolved = item.status === "unresolved" ? ' data-unresolved=""' : "";
      const index = tokens;
      tokens += 1;
      return `<span contenteditable="false" spellcheck="false" ${HOST_ATTR}="" ${SERVER_INDEX_ATTR}="${index}" data-state="unselected" data-token-type="${escapeHtmlAttr(item.type)}"${pending}${unresolved}><span>${escapeHtmlAttr(item.label)}</span><span ${LABEL_ATTR}="" style="${HIDDEN_INPUT_STYLE}"> ${escapeHtmlAttr(describe(item))}</span></span>`;
    })
    .join("");
}
