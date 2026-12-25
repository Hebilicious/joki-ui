// DOM association and activation for JokiLabel: discovers custom controls by `for` or wrapping,
// keeps `aria-labelledby` synchronized in document order while respecting author-provided names,
// and activates non-native controls on click.
//
// The design follows ui-sdk's label primitive and form control foundation
// (https://github.com/vercel-labs/ui, packages/core/src/components/label/label.ts,
// packages/core/src/foundation/forms/control.ts, and packages/core/src/foundation/kernel/order.ts,
// at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under
// the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code
// is its own, written for Vue Vapor.

const CONTROL_SELECTOR = [
  'input:not([type="hidden"]):not([aria-hidden="true"])',
  'select:not([aria-hidden="true"])',
  'textarea:not([aria-hidden="true"])',
  'button[aria-haspopup="listbox"]:not([aria-hidden="true"])',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="radiogroup"]',
  '[role="radio"]',
  '[role="combobox"]',
  '[role="slider"]',
  '[role="spinbutton"]',
  '[role="textbox"]',
  '[role="listbox"]',
  '[role="group"]',
].join(",");

const GROUP_FOCUS_SELECTOR = [
  'input:not([type="hidden"]):not([aria-hidden="true"]):not(:disabled)',
  '[tabindex="0"]:not(:disabled):not([aria-disabled="true"])',
  'button:not(:disabled):not([aria-disabled="true"]):not([tabindex="-1"])',
  "select:not(:disabled)",
  "textarea:not(:disabled)",
].join(",");

const NAMING_ATTRIBUTES: MutationObserverInit = {
  attributeFilter: ["for", "id", "role", "type", "aria-hidden", "aria-label", "aria-labelledby"],
};

function compareDocumentOrder(a: Node, b: Node): number {
  if (a === b) return 0;
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

function isSingleSlider(el: HTMLElement): boolean {
  if (el.getAttribute("role") !== "group" || !el.hasAttribute("data-orientation")) return false;
  const firstThumb = el.querySelector<HTMLElement>("[data-joki-slider-thumb]");
  if (firstThumb === null || firstThumb.closest('[role="group"]') !== el) return false;
  const secondThumb = el.querySelector<HTMLElement>('[data-joki-slider-thumb][data-index="1"]');
  return secondThumb === null || secondThumb.closest('[role="group"]') !== el;
}

function findControl(root: HTMLElement): HTMLElement | undefined {
  if (root.matches(CONTROL_SELECTOR) && !isSingleSlider(root)) return root;
  for (const el of root.querySelectorAll<HTMLElement>(CONTROL_SELECTOR)) {
    if (!isSingleSlider(el)) return el;
  }
  return undefined;
}

function isDisabledElement(el: Element): boolean {
  return el.matches(":disabled") || el.getAttribute("aria-disabled") === "true";
}

function forTarget(el: HTMLElement, id: string): HTMLElement | null {
  const root = el.getRootNode();
  return root instanceof Document || root instanceof ShadowRoot ? root.getElementById(id) : null;
}

export function ownControl(el: HTMLElement): HTMLElement | undefined {
  const id = el.getAttribute("for");
  const isNativeLabel = el instanceof HTMLLabelElement;
  const target = id ? forTarget(el, id) : isNativeLabel && el.control ? null : el;
  if (target === null || (isNativeLabel && el.control === target)) return undefined;
  const control = findControl(target);
  return control === el ? undefined : control;
}

export function pressesInside(event: Event, el: HTMLElement, control: HTMLElement | undefined): boolean {
  const target = event.target;
  if (!(target instanceof Element)) return false;
  if (control !== undefined && !control.contains(el) && control.contains(target)) return true;
  const inner = target.closest("a[href], button, input, select, textarea");
  return inner !== null && inner !== el && el.contains(inner);
}

export function activateControl(control: HTMLElement, event?: Event): void {
  if (isDisabledElement(control)) return;
  const role = control.getAttribute("role");
  const checkable =
    role === "checkbox" ||
    role === "switch" ||
    role === "radio" ||
    (control instanceof HTMLInputElement && (control.type === "checkbox" || control.type === "radio"));
  if (checkable || role === "radiogroup") {
    if (checkable) control.focus();
    control.click();
  } else if (role === "group") {
    control.querySelector<HTMLElement>(GROUP_FOCUS_SELECTOR)?.focus();
  } else {
    control.focus();
  }
  event?.preventDefault();
}

const labelsByControl = new WeakMap<HTMLElement, HTMLElement[]>();
const writtenLabelledBy = new WeakMap<HTMLElement, string>();

function writeName(control: HTMLElement): void {
  const current = control.getAttribute("aria-labelledby");
  const ours = writtenLabelledBy.get(control);
  const labels = labelsByControl.get(control);
  if (current !== null && current !== ours) {
    if (labels === undefined || labels.length === 0) writtenLabelledBy.delete(control);
    return;
  }
  const ids = control.hasAttribute("aria-label")
    ? ""
    : [...(labels ?? [])]
        .sort(compareDocumentOrder)
        .map((label) => label.id)
        .filter((id) => id.length > 0)
        .join(" ");
  if (ids) {
    writtenLabelledBy.set(control, ids);
    if (current !== ids) control.setAttribute("aria-labelledby", ids);
  } else if (ours !== undefined) {
    writtenLabelledBy.delete(control);
    control.removeAttribute("aria-labelledby");
  }
}

function nameControl(control: HTMLElement, label: HTMLElement): () => void {
  const existing = labelsByControl.get(control) ?? [];
  labelsByControl.set(control, existing.includes(label) ? existing : [...existing, label]);
  writeName(control);
  return () => {
    const remaining = (labelsByControl.get(control) ?? []).filter((other) => other !== label);
    if (remaining.length > 0) labelsByControl.set(control, remaining);
    else labelsByControl.delete(control);
    writeName(control);
  };
}

interface TreeWatcher {
  readonly observer: MutationObserver;
  readonly checks: Set<() => void>;
}

const trees = new Map<Node, TreeWatcher>();

function watchTree(root: Node, check: () => void): () => void {
  let tree = trees.get(root);
  if (tree === undefined) {
    const checks = new Set<() => void>();
    const observer = new MutationObserver(() => {
      for (const each of checks) each();
    });
    observer.observe(root, { childList: true, subtree: true });
    tree = { observer, checks };
    trees.set(root, tree);
  }
  const { observer, checks } = tree;
  checks.add(check);
  return () => {
    checks.delete(check);
    if (checks.size > 0) return;
    observer.disconnect();
    trees.delete(root);
  };
}

export function bindLabel(el: HTMLElement): () => void {
  let control: HTMLElement | undefined;
  let unname: (() => void) | undefined;
  let unwatch: (() => void) | undefined;
  let watchedRoot: Node | undefined;
  let active = true;

  const changes = typeof MutationObserver !== "undefined" ? new MutationObserver(() => update()) : undefined;

  const update = () => {
    if (!active) return;
    const next = ownControl(el);
    if (next === control) {
      if (control !== undefined) writeName(control);
    } else {
      unname?.();
      control = next;
      unname = control !== undefined ? nameControl(control, el) : undefined;
      if (control !== undefined && changes !== undefined) {
        changes.disconnect();
        changes.observe(el, NAMING_ATTRIBUTES);
        changes.observe(control, NAMING_ATTRIBUTES);
      }
    }

    const needsTreeWatch = el.hasAttribute("for") || !(el instanceof HTMLLabelElement) || !el.control;
    if (needsTreeWatch && typeof MutationObserver !== "undefined") {
      const root = el.getRootNode();
      if (unwatch === undefined || watchedRoot !== root) {
        unwatch?.();
        watchedRoot = root;
        unwatch = watchTree(root, () => {
          if (!control?.isConnected) update();
        });
      }
    } else if (!needsTreeWatch && unwatch !== undefined) {
      unwatch();
      unwatch = undefined;
      watchedRoot = undefined;
    }
  };

  changes?.observe(el, NAMING_ATTRIBUTES);
  update();
  queueMicrotask(update);

  return () => {
    active = false;
    changes?.disconnect();
    unwatch?.();
    unname?.();
  };
}
