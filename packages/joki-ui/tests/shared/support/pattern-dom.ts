// Reads the page the way assistive technology and the keyboard meet it, for `checkPattern`: roles, names, tab stops,
// id references, reading direction, and content no person can reach.
//
// The design follows ui-sdk's pattern checker (https://github.com/vercel-labs/ui, packages/core/src/testing, at
// commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the Apache License,
// Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is its own, written for a real browser.
import { within } from "@joki-ui/vapor-testing";

const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]:not([contenteditable="false"])';

const REFERENCE_ATTRIBUTES = [
  "aria-controls",
  "aria-labelledby",
  "aria-describedby",
  "aria-activedescendant",
  "aria-owns",
] as const;

/** The implicit roles of the elements joki-ui renders; an explicit `role` comes first. */
function implicitRole(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (tag === "button" || tag === "summary") return "button";
  if (tag === "a") return el.hasAttribute("href") ? "link" : "";
  if (tag === "dialog") return "dialog";
  if (tag === "meter") return "meter";
  if (tag === "progress") return "progressbar";
  if (tag === "select") return el.hasAttribute("multiple") ? "listbox" : "combobox";
  if (tag === "textarea") return "textbox";
  if (tag === "input") {
    const type = (el.getAttribute("type") ?? "text").toLowerCase();
    if (type === "checkbox" || type === "radio") return type;
    if (type === "button" || type === "submit" || type === "reset") return "button";
    if (type === "range") return "slider";
    if (type === "search") return el.hasAttribute("list") ? "combobox" : "searchbox";
    return ["text", "email", "tel", "url"].includes(type) ? (el.hasAttribute("list") ? "combobox" : "textbox") : "";
  }
  return "";
}

export function roleOf(el: Element): string {
  return el.getAttribute("role")?.trim().split(/\s+/)[0] ?? implicitRole(el);
}

/**
 * The accessible name, as Testing Library computes it for its role queries (dom-accessibility-api, which follows the
 * W3C accessible name computation): the name its own query would match the element by.
 */
export function accessibleName(el: Element): string {
  const role = roleOf(el);
  if (role === "") return "";
  let name: string | undefined;
  // The query looks at the parent's descendants only, which keeps it cheap; references by id still resolve page-wide.
  within(el.parentElement ?? el.ownerDocument.body).queryAllByRole(role, {
    hidden: true,
    name: (computed, candidate) => {
      if (candidate === el) name = computed;
      return false;
    },
  });
  // Testing Library gives a `<summary>` no role, so it never names one; a summary takes its name from its content.
  if (name === undefined && el.tagName === "SUMMARY") return summaryName(el);
  return (name ?? "").trim();
}

function summaryName(el: Element): string {
  const labelledBy = ids(el, "aria-labelledby").map((id) => byId(el, id)?.textContent ?? "");
  const name = labelledBy.length > 0 ? labelledBy.join(" ") : (el.getAttribute("aria-label") ?? el.textContent ?? "");
  return name.replace(/\s+/g, " ").trim();
}

/** Not rendered, so no person meets it: removed, `hidden`, `inert`, or hidden by styles. */
export function isGone(el: Element): boolean {
  return !el.isConnected || el.closest("[hidden], [inert]") !== null || !el.checkVisibility();
}

/** Rendered but hidden from screen readers or unreachable: focus must never land here. */
export function isUnreachable(el: Element): boolean {
  return el.closest('[aria-hidden="true"], [inert]') !== null;
}

/** Whether a person can't operate it: disabled natively or with `aria-disabled`. */
export function isDisabled(el: Element): boolean {
  return el.matches(":disabled") || el.closest('[aria-disabled="true"]') !== null;
}

/** Every rendered element in `scope` with one of `roles`, in page order. */
export function withRole(scope: Element, roles: readonly string[]): Element[] {
  return [...scope.querySelectorAll("*")].filter(
    (el) => roles.includes(roleOf(el)) && !isGone(el) && !isUnreachable(el),
  );
}

/** The elements in `scope`, itself included, that Tab stops at. */
export function tabStops(scope: Element): Element[] {
  return [scope, ...scope.querySelectorAll(FOCUSABLE)].filter(
    (el) =>
      el instanceof HTMLElement &&
      el.matches(FOCUSABLE) &&
      el.tabIndex >= 0 &&
      !el.matches(":disabled") &&
      !(el instanceof HTMLInputElement && el.type === "hidden") &&
      !isGone(el),
  );
}

export function focusables(scope: Element): Element[] {
  return [...scope.querySelectorAll(FOCUSABLE)].filter(
    (el) =>
      el instanceof HTMLElement &&
      !el.matches(":disabled") &&
      !(el instanceof HTMLInputElement && el.type === "hidden") &&
      !isGone(el) &&
      !isUnreachable(el),
  );
}

export function ids(el: Element, attribute: string): string[] {
  return (el.getAttribute(attribute) ?? "").split(/\s+/).filter(Boolean);
}

/** The element an id reference names, in the document or shadow root `el` is in. */
export function byId(el: Element, id: string): Element | null {
  const root = el.getRootNode();
  return root instanceof Document || root instanceof ShadowRoot ? root.getElementById(id) : null;
}

/** The id references in `scope` that name nothing, with the attribute that holds each. */
export function danglingReferences(scope: Element): { el: Element; attribute: string; id: string }[] {
  const dangling: { el: Element; attribute: string; id: string }[] = [];
  for (const el of [scope, ...scope.querySelectorAll("*")]) {
    if (isGone(el)) continue;
    for (const attribute of REFERENCE_ATTRIBUTES) {
      // A closed popup's control may name the popup it no longer renders, as axe allows.
      if (attribute === "aria-controls" && el.getAttribute("aria-expanded") === "false") continue;
      for (const id of ids(el, attribute)) {
        if (byId(el, id) === null) dangling.push({ el, attribute, id });
      }
    }
  }
  return dangling;
}

/** Whether `el` reads right to left: its computed direction, which follows the nearest `dir`. */
export function isRtl(el: Element): boolean {
  return getComputedStyle(el).direction === "rtl";
}

/** Whether a text field takes the letters a person types, so typeahead can't be checked on it. */
export function isEditable(el: Element | null): boolean {
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) return !["button", "checkbox", "radio", "submit", "reset"].includes(el.type);
  return el instanceof HTMLElement && el.isContentEditable;
}

const textOf = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim();

/** A short selector that names an element in a problem, like `button[role=menuitem] "Rename"`. */
export function describe(el: Element | null | undefined): string {
  if (el === null || el === undefined) return "nothing";
  if (el === el.ownerDocument.body) return "body";
  const role = el.getAttribute("role");
  const selector = `${el.tagName.toLowerCase()}${role ? `[role=${role}]` : ""}`;
  // Ids come from `useId` and change between renders; a name or the start of the text tells elements apart.
  const label = accessibleName(el) || (el.children.length === 0 ? textOf(el).slice(0, 24) : "");
  return label ? `${selector} "${label}"` : selector;
}
