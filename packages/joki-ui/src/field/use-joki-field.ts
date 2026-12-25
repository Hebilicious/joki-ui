/**
 * Field root behavior composable for JokiField.
 *
 * Designed from Vercel's ui-sdk Field (@ui-sdk/core, Apache-2.0):
 * https://github.com/vercel-labs/ui (commit c4d98a8)
 */
import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type ShallowRef } from "vue";
import { isLabelable, watchControlValue, watchFieldsetDisabled, watchFormReset } from "../shared/form.js";
import type {
  FieldContext,
  FieldControlAttrs,
  FieldControlAttrsOptions,
  FieldDataAttrs,
  ValidityKey,
} from "./field-context.js";
import {
  activateControl,
  claimInvalidFocus,
  controlsIn,
  findControl,
  holdFieldRoot,
  invalidFocusClaimed,
  isRequiredControl,
  readControlsValidity,
  VALID_STATE,
  validityEquals,
  type FieldValidity,
} from "./field-dom.js";

export interface JokiFieldOptions {
  readonly id: string;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly name: () => string | undefined;
  readonly disabled: () => boolean;
  readonly invalid: () => boolean | undefined;
  readonly parentSetDisabled: () => boolean;
}

export function useJokiField(options: JokiFieldOptions): FieldContext {
  const controlId = `joki-field-control-${options.id}`;

  const domDisabled = shallowRef(false);
  const focused = shallowRef(false);
  const revealed = shallowRef(false);
  const required = shallowRef(false);
  const validity = shallowRef<FieldValidity>(VALID_STATE);
  const labels = shallowRef<readonly string[]>([]);
  const descriptions = shallowRef<readonly string[]>([]);
  const errors = shallowRef<readonly string[]>([]);
  const registeredControl = shallowRef<HTMLElement | null>(null);
  const adoptedControlId = shallowRef<string | null>(null);
  const labelable = shallowRef(true);
  const namedByContent = shallowRef(false);

  const errorEntries = shallowRef<readonly (() => boolean | ValidityKey | undefined)[]>([]);
  let wiredControls: readonly HTMLElement[] = [];
  let stopRegisteredValueWatch: (() => void) | undefined;
  let validityQueued = false;

  const isDisabled = computed(() => options.disabled() || options.parentSetDisabled() || domDisabled.value);
  const hasForcedError = computed(
    () => !isDisabled.value && errorEntries.value.some((getMatch) => getMatch() === true),
  );
  const isShown = computed(() => {
    const ext = options.invalid();
    return ext !== undefined ? ext : revealed.value;
  });
  const isBad = computed(() => {
    const ext = options.invalid();
    return ext !== undefined ? ext : !validity.value.valid;
  });
  const isInvalid = computed(
    () => (isShown.value && isBad.value) || (options.invalid() !== false && hasForcedError.value),
  );
  const isValid = computed(
    () => options.invalid() === undefined && isShown.value && !isBad.value && !hasForcedError.value,
  );

  const dataAttrs = computed<FieldDataAttrs>(() => ({
    "data-disabled": isDisabled.value ? "" : undefined,
    "data-required": required.value ? "" : undefined,
    "data-focused": focused.value ? "" : undefined,
    "data-invalid": isInvalid.value ? "" : undefined,
    "data-valid": isValid.value ? "" : undefined,
  }));

  const describedBy = computed(() => {
    const ids = [...descriptions.value, ...errors.value];
    return ids.length > 0 ? ids.join(" ") : undefined;
  });

  const labelFor = computed(() => (labelable.value ? (adoptedControlId.value ?? controlId) : undefined));

  function isErrorShown(match: boolean | ValidityKey | undefined): boolean {
    if (typeof match === "boolean") return match;
    if (isDisabled.value || !isShown.value || !isBad.value) return false;
    if (typeof match === "string") {
      return options.invalid() === undefined && Boolean(validity.value.flags[match]);
    }
    return true;
  }

  function hasShownErrorInPage(): boolean {
    for (const getMatch of errorEntries.value) {
      if (isErrorShown(getMatch())) return true;
    }
    return false;
  }

  function readValidity(root: HTMLElement): void {
    const controls = controlsIn(root);
    wiredControls = controls;
    const nextRequired = controls.some(isRequiredControl);
    if (nextRequired !== required.value) required.value = nextRequired;
    const nextValidity = readControlsValidity(controls);
    if (!validityEquals(validity.value, nextValidity)) validity.value = nextValidity;
  }

  function checkValidity(): void {
    if (validityQueued) return;
    validityQueued = true;
    queueMicrotask(() => {
      validityQueued = false;
      const root = options.root.value;
      if (root !== null) readValidity(root);
    });
  }

  function adoptControl(el: HTMLElement | null): void {
    if (el === null) {
      adoptedControlId.value = null;
      labelable.value = true;
      namedByContent.value = false;
      return;
    }
    const plainButton = el instanceof HTMLButtonElement && !el.hasAttribute("role");
    adoptedControlId.value = el.id || null;
    labelable.value = isLabelable(el) && !plainButton;
    namedByContent.value = plainButton;
  }

  function registerControl(el: HTMLElement | null): void {
    stopRegisteredValueWatch?.();
    stopRegisteredValueWatch = undefined;
    registeredControl.value = el;
    adoptControl(el);
    if (el !== null) {
      stopRegisteredValueWatch = watchControlValue(el, checkValidity);
      checkValidity();
    }
  }

  function control(): HTMLElement | null {
    if (registeredControl.value !== null) return registeredControl.value;
    const root = options.root.value;
    return root !== null ? findControl(root) : null;
  }

  function activate(event?: Event): void {
    const target = control();
    if (target !== null && !isDisabled.value) activateControl(target, event);
  }

  function controlAttrs(opts: FieldControlAttrsOptions = {}): FieldControlAttrs {
    const fieldIds = [...descriptions.value, ...errors.value];
    const ownDescribed = (opts.ariaDescribedBy ?? "")
      .split(/\s+/)
      .filter((token) => token.length > 0 && !fieldIds.includes(token));
    const described = [...ownDescribed, ...fieldIds];

    const id = opts.id ?? controlId;
    const ownLabel = opts.ariaLabel?.trim();
    const ownLabelledBy = opts.ariaLabelledBy?.trim();
    const labelledBy = ownLabel
      ? undefined
      : ownLabelledBy
        ? ownLabelledBy
        : labels.value.length > 0
          ? namedByContent.value
            ? [...labels.value, id].join(" ")
            : labels.value.join(" ")
          : undefined;

    return {
      id,
      name: opts.name ?? options.name(),
      disabled: opts.disabled || isDisabled.value ? true : undefined,
      "aria-labelledby": labelledBy,
      "aria-describedby": described.length > 0 ? described.join(" ") : undefined,
      "aria-invalid": isInvalid.value ? "true" : undefined,
      ...dataAttrs.value,
    };
  }

  function registerId(list: "labels" | "descriptions" | "errors", id: string): () => void {
    const target = list === "labels" ? labels : list === "descriptions" ? descriptions : errors;
    target.value = [...target.value, id];
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      const index = target.value.indexOf(id);
      if (index !== -1) target.value = target.value.filter((_, at) => at !== index);
    };
  }

  function registerErrorEntry(match: () => boolean | ValidityKey | undefined): () => void {
    errorEntries.value = [...errorEntries.value, match];
    return () => {
      errorEntries.value = errorEntries.value.filter((entry) => entry !== match);
    };
  }

  watch(
    () => options.invalid() === undefined,
    () => {
      revealed.value = false;
      checkValidity();
    },
  );

  function bindUnregisteredControl(root: HTMLElement): () => void {
    let current: HTMLElement | null = null;
    let written = new Map<string, string>();
    let addedDescribed = new Set<string>();
    let previousAttrs = new Map<string, string>();
    let assignedName: { el: HTMLElement; name: string | undefined } | undefined;
    let assignedId = false;
    let stopValueWatch: (() => void) | undefined;

    const write = () => {
      const el = current;
      if (el === null || !root.contains(el) || registeredControl.value !== null) return;
      const currentDescribed = (el.getAttribute("aria-describedby") ?? "")
        .split(/\s+/)
        .filter((token) => token.length > 0 && !addedDescribed.has(token))
        .join(" ");
      const ownAriaLabel = el.getAttribute("aria-label") ?? undefined;
      const currentLabelledBy = el.getAttribute("aria-labelledby");
      const consumerLabelledBy =
        currentLabelledBy !== null && currentLabelledBy !== written.get("aria-labelledby");
      const ownAriaLabelledBy = consumerLabelledBy ? currentLabelledBy : undefined;
      const attrs = controlAttrs({
        id: el.id || undefined,
        ariaLabel: ownAriaLabel,
        ariaLabelledBy: ownAriaLabelledBy,
        ariaDescribedBy: currentDescribed || undefined,
      });
      const shouldSetDisabled = options.disabled() || (options.parentSetDisabled() && !domDisabled.value);
      const entries: [string, string | undefined][] = [
        ["aria-describedby", attrs["aria-describedby"]],
        ["aria-invalid", attrs["aria-invalid"]],
        ["disabled", shouldSetDisabled ? "" : undefined],
        ["data-disabled", attrs["data-disabled"]],
        ["data-required", attrs["data-required"]],
        ["data-focused", attrs["data-focused"]],
        ["data-invalid", attrs["data-invalid"]],
        ["data-valid", attrs["data-valid"]],
      ];
      if (!consumerLabelledBy) {
        entries.unshift(["aria-labelledby", attrs["aria-labelledby"]]);
      }
      addedDescribed = new Set([...descriptions.value, ...errors.value]);
      const nextWritten = new Map<string, string>();
      for (const [attr, value] of entries) {
        if (value === undefined) {
          if (written.has(attr)) {
            const prev = previousAttrs.get(attr);
            if (prev !== undefined) el.setAttribute(attr, prev);
            else el.removeAttribute(attr);
          }
          continue;
        }
        const existing = el.getAttribute(attr);
        if (existing !== null && !written.has(attr)) previousAttrs.set(attr, existing);
        nextWritten.set(attr, value);
        if (existing !== value) el.setAttribute(attr, value);
      }
      written = nextWritten;

      const fieldName = options.name();
      if (el.matches("input, select, textarea")) {
        const currentName = el.getAttribute("name");
        if (currentName === null || (assignedName?.el === el && currentName === assignedName.name)) {
          if (fieldName !== undefined) {
            el.setAttribute("name", fieldName);
            assignedName = { el, name: fieldName };
          } else if (currentName !== null) {
            el.removeAttribute("name");
            assignedName = undefined;
          }
        }
      }
    };

    const release = (el: HTMLElement) => {
      stopValueWatch?.();
      stopValueWatch = undefined;
      for (const [attr, value] of written) {
        const now = el.getAttribute(attr);
        if (attr === "aria-describedby") {
          const own = (now ?? "")
            .split(/\s+/)
            .filter((token) => token.length > 0 && !addedDescribed.has(token))
            .join(" ");
          if (own) el.setAttribute(attr, own);
          else el.removeAttribute(attr);
        } else if (now === value) {
          const prev = previousAttrs.get(attr);
          if (prev !== undefined) el.setAttribute(attr, prev);
          else el.removeAttribute(attr);
        }
      }
      if (assignedName?.el === el && assignedName.name !== undefined && el.getAttribute("name") === assignedName.name) {
        el.removeAttribute("name");
      }
      if (assignedId && el.id === controlId) el.removeAttribute("id");
      written = new Map();
      addedDescribed = new Set();
      previousAttrs = new Map();
      assignedName = undefined;
      assignedId = false;
    };

    const attrObserver =
      typeof MutationObserver === "undefined"
        ? undefined
        : new MutationObserver((records) => {
            if (current !== null && records.some((record) => record.attributeName === "id")) {
              assignedId = current.id === controlId && assignedId;
              adoptControl(current);
            }
            write();
          });

    const sync = () => {
      if (registeredControl.value !== null) {
        if (current !== null) {
          release(current);
          current = null;
          attrObserver?.disconnect();
        }
        return;
      }
      const next = findControl(root);
      if (next === current) {
        write();
        return;
      }
      if (current !== null) release(current);
      current = next;
      if (next === null) {
        attrObserver?.disconnect();
        adoptControl(null);
        return;
      }
      if (!next.id) {
        next.id = controlId;
        assignedId = true;
      }
      adoptControl(next);
      stopValueWatch = watchControlValue(next, checkValidity);
      attrObserver?.disconnect();
      attrObserver?.observe(next, { attributeFilter: ["aria-describedby", "aria-label", "aria-labelledby", "id"] });
      write();
    };

    sync();
    const stopWatch = watch(
      [registeredControl, labels, descriptions, errors, dataAttrs, isInvalid, options.name, options.disabled, domDisabled],
      sync,
      { flush: "post" },
    );
    const treeObserver = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(sync);
    treeObserver?.observe(root, { childList: true, subtree: true, attributeFilter: ["role"] });

    return () => {
      stopWatch();
      treeObserver?.disconnect();
      attrObserver?.disconnect();
      if (current !== null) release(current);
    };
  }

  let cleanups: (() => void)[] = [];

  onMounted(() => {
    const root = options.root.value;
    if (root === null) return;

    const releaseRoot = holdFieldRoot(root);
    readValidity(root);
    focused.value = root.contains(root.ownerDocument.activeElement);

    const formOf = (): HTMLFormElement | null => {
      const first = controlsIn(root)[0];
      return first?.form ?? root.closest("form");
    };

    const resetWatcher = watchFormReset(root, formOf, () => {
      revealed.value = false;
      readValidity(root);
    });

    const onFocusIn = () => {
      focused.value = true;
    };
    const onFocusOut = (event: FocusEvent) => {
      if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return;
      focused.value = false;
    };
    const onInputOrChange = (event: Event) => {
      if (event.target instanceof Node && root.contains(event.target)) {
        resetWatcher.invalidate();
        checkValidity();
      }
    };
    const onInvalid = (event: Event) => {
      resetWatcher.invalidate();
      const target = event.target;
      revealed.value = true;
      readValidity(root);
      const form = formOf();
      if (!hasShownErrorInPage()) {
        if (target instanceof HTMLElement && invalidFocusClaimed(target, form)) event.preventDefault();
        return;
      }
      event.preventDefault();
      if (target instanceof HTMLElement) claimInvalidFocus(target, form);
    };

    const doc = root.ownerDocument;
    root.addEventListener("focusin", onFocusIn);
    root.addEventListener("focusout", onFocusOut);
    root.addEventListener("invalid", onInvalid, true);
    doc.addEventListener("input", onInputOrChange);
    doc.addEventListener("change", onInputOrChange);

    const stopFieldsets = watchFieldsetDisabled(root, (disabled) => {
      domDisabled.value = disabled;
    });

    const validityObserver =
      typeof MutationObserver === "undefined"
        ? undefined
        : new MutationObserver((records) => {
            const controlLeft = wiredControls.some((el) => !root.contains(el));
            if (controlLeft || records.some((record) => record.type === "attributes" || record.addedNodes.length > 0)) {
              checkValidity();
            }
          });
    validityObserver?.observe(root, {
      subtree: true,
      childList: true,
      attributeFilter: ["required", "aria-required", "disabled", "pattern", "min", "max", "minlength", "maxlength", "step"],
    });

    const stopUnregistered = bindUnregisteredControl(root);

    cleanups = [
      stopUnregistered,
      stopFieldsets,
      () => resetWatcher.stop(),
      () => validityObserver?.disconnect(),
      () => root.removeEventListener("focusin", onFocusIn),
      () => root.removeEventListener("focusout", onFocusOut),
      () => root.removeEventListener("invalid", onInvalid, true),
      () => doc.removeEventListener("input", onInputOrChange),
      () => doc.removeEventListener("change", onInputOrChange),
      releaseRoot,
    ];
  });

  onBeforeUnmount(() => {
    stopRegisteredValueWatch?.();
    for (const cleanup of cleanups) cleanup();
    cleanups = [];
  });

  return {
    controlId,
    name: options.name,
    disabled: () => isDisabled.value,
    invalid: () => isInvalid.value,
    valid: () => isValid.value,
    required: () => required.value,
    focused: () => focused.value,
    dataAttrs: () => dataAttrs.value,
    describedBy: () => describedBy.value,
    labelFor: () => labelFor.value,
    validityMessage: () => validity.value.message,
    control,
    activate,
    isErrorShown,
    controlAttrs,
    registerControl,
    registerId,
    registerErrorEntry,
    checkValidity,
  };
}
