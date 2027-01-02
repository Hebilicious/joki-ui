/* Framework-free toast queue and imperative API (`toast()`, `createToaster()`).
   The queue holds data only; regions own timers, focus, swipe and announcements so a toast never
   expires before a region shows it.

   The API shape, promise settlement rules and dismiss cancellation follow ui-sdk's toaster
   (https://github.com/vercel-labs/ui, packages/core/src/components/toast/toaster.ts, commit
   c4d98a8). ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

export type ToastType = "default" | "success" | "error" | "info" | "warning" | "loading";

export type ToastPriority = "polite" | "assertive";

export type ToastSide = "top" | "bottom";

export type ToastAlign = "start" | "center" | "end";

export type ToastDismissReason =
  | "timeout"
  | "close-press"
  | "swipe"
  | "escape-key"
  | "action"
  | "imperative"
  | (string & {});

export type ToastPauseReason = "detached" | "item-hover" | "focus-in" | "window-blur" | "page-hide" | "swipe" | (string & {});

export interface ToastDismissDetails {
  readonly reason: ToastDismissReason;
  readonly event?: Event | undefined;
  readonly canceled: boolean;
  cancel(): void;
}

export interface ToastAction {
  readonly label: string;
  readonly onAction?: ((event?: Event) => unknown) | undefined;
  readonly href?: string | undefined;
  readonly dismiss?: boolean | undefined;
}

export interface ToastCancel {
  readonly label: string;
  readonly onCancel?: ((event?: Event) => unknown) | undefined;
}

export interface ToastOptions {
  readonly id?: string | undefined;
  readonly title?: string | undefined;
  readonly description?: string | undefined;
  readonly type?: ToastType | undefined;
  readonly duration?: number | undefined;
  readonly priority?: ToastPriority | undefined;
  readonly action?: ToastAction | undefined;
  readonly cancel?: ToastCancel | undefined;
  readonly dismissible?: boolean | undefined;
  readonly data?: unknown;
  readonly onDismiss?: ((details: ToastDismissDetails) => void) | undefined;
}

export interface ToastData {
  readonly id: string;
  readonly title?: string | undefined;
  readonly description?: string | undefined;
  readonly type: ToastType;
  readonly duration: number;
  readonly priority: ToastPriority;
  readonly action?: ToastAction | undefined;
  readonly cancel?: ToastCancel | undefined;
  readonly dismissible: boolean;
  readonly data?: unknown;
  readonly onDismiss?: ((details: ToastDismissDetails) => void) | undefined;
  readonly version: number;
  readonly order: number;
}

export interface ToastItem {
  readonly toast: ToastData;
  readonly index: number;
  readonly leaving: boolean;
}

export type ToastPromiseMessage<Value> = string | ToastOptions | ((value: Value) => string | ToastOptions);

export interface ToastPromiseMessages<Value> {
  readonly loading: string | ToastOptions;
  readonly success?: ToastPromiseMessage<Value> | undefined;
  readonly error?: ToastPromiseMessage<unknown> | undefined;
}

export interface ToasterOptions {
  readonly duration?: number | undefined;
}

const TOASTER_BRAND: unique symbol = Symbol("joki-toaster");

export interface Toaster {
  readonly [TOASTER_BRAND]: true;
  (message: string | ToastOptions, options?: ToastOptions): string;
  success(message: string | ToastOptions, options?: ToastOptions): string;
  error(message: string | ToastOptions, options?: ToastOptions): string;
  info(message: string | ToastOptions, options?: ToastOptions): string;
  warning(message: string | ToastOptions, options?: ToastOptions): string;
  loading(message: string | ToastOptions, options?: ToastOptions): string;
  promise<Value>(
    promise: Promise<Value> | (() => Promise<Value>),
    messages: ToastPromiseMessages<Value>,
    options?: ToastOptions,
  ): string;
  update(id: string, message: string | ToastOptions): boolean;
  dismiss(id?: string): void;
  toasts(): readonly ToastData[];
  subscribe(listener: () => void): () => void;
}

interface ToasterInternal {
  close(id: string, reason: ToastDismissReason, event?: Event): boolean;
}

const toasterRegistry = new WeakMap<Toaster, ToasterInternal>();

let nextToastId = 0;
let nextToastOrder = 0;

function resolveOptions(input: string | ToastOptions, extra?: ToastOptions): ToastOptions {
  const base: ToastOptions = typeof input === "string" ? { title: input } : input;
  return extra ? { ...base, ...extra } : base;
}

function createDismissDetails(reason: ToastDismissReason, event?: Event): ToastDismissDetails {
  let canceled = false;
  return {
    reason,
    event,
    get canceled() {
      return canceled;
    },
    cancel() {
      canceled = true;
    },
  };
}

export function closeToast(toaster: Toaster, id: string, reason: ToastDismissReason, event?: Event): boolean {
  const internal = toasterRegistry.get(toaster);
  if (!internal) throw new Error("Expected a toaster created by createToaster().");
  return internal.close(id, reason, event);
}

function buildToaster(options: ToasterOptions, guardGlobalSsr: boolean): Toaster {
  const defaultDuration = options.duration ?? 5000;
  let queue: readonly ToastData[] = [];
  const listeners = new Set<() => void>();
  const activePromises = new Map<string, symbol>();
  const isBlockedOnServer = () => guardGlobalSsr && typeof document === "undefined";

  function notify(): void {
    for (const listener of listeners) listener();
  }

  function complete(next: ToastOptions, previous?: ToastData): ToastData {
    const type: ToastType = next.type ?? previous?.type ?? "default";
    const typeChanged = previous !== undefined && type !== previous.type;
    const duration =
      next.duration ?? (typeChanged ? undefined : previous?.duration) ?? (type === "loading" ? Infinity : defaultDuration);
    const priority: ToastPriority =
      next.priority ?? (typeChanged ? undefined : previous?.priority) ?? (type === "error" ? "assertive" : "polite");
    return {
      ...previous,
      ...next,
      id: next.id ?? previous?.id ?? `joki-toast-${++nextToastId}`,
      type,
      duration,
      priority,
      dismissible: next.dismissible ?? previous?.dismissible ?? true,
      version: (previous?.version ?? 0) + 1,
      order: previous?.order ?? ++nextToastOrder,
    };
  }

  function update(id: string, input: string | ToastOptions, promiseToken?: symbol): boolean {
    if (isBlockedOnServer()) return false;
    const index = queue.findIndex((item) => item.id === id);
    if (index === -1) return false;
    const existing = queue[index];
    if (!existing) return false;
    const next = [...queue];
    const updated = complete({ ...resolveOptions(input), id }, existing);
    next[index] = updated;
    if (promiseToken !== undefined) activePromises.set(id, promiseToken);
    else if (updated.type !== "loading") activePromises.delete(id);
    queue = next;
    notify();
    return true;
  }

  function add(opts: ToastOptions, promiseToken?: symbol): string {
    if (isBlockedOnServer()) return opts.id ?? "";
    if (opts.id !== undefined) {
      const existing = queue.find((item) => item.id === opts.id);
      if (existing) {
        update(existing.id, opts, promiseToken);
        return existing.id;
      }
    }
    const created = complete(opts);
    queue = [created, ...queue];
    if (promiseToken !== undefined) activePromises.set(created.id, promiseToken);
    notify();
    return created.id;
  }

  function close(id: string, reason: ToastDismissReason, event?: Event): boolean {
    if (isBlockedOnServer()) return false;
    const target = queue.find((item) => item.id === id);
    if (!target) return false;
    const details = createDismissDetails(reason, event);
    target.onDismiss?.(details);
    if (details.canceled) return false;
    activePromises.delete(id);
    queue = queue.filter((item) => item.id !== id);
    notify();
    return true;
  }

  function addTyped(type: ToastType) {
    return (message: string | ToastOptions, extra?: ToastOptions): string =>
      add({ ...resolveOptions(message, extra), type });
  }

  function toastFn(message: string | ToastOptions, extra?: ToastOptions): string {
    return add(resolveOptions(message, extra));
  }

  const toaster: Toaster = Object.assign(toastFn, {
    [TOASTER_BRAND]: true as const,
    success: addTyped("success"),
    error: addTyped("error"),
    info: addTyped("info"),
    warning: addTyped("warning"),
    loading: addTyped("loading"),
    promise<Value>(
      promise: Promise<Value> | (() => Promise<Value>),
      messages: ToastPromiseMessages<Value>,
      extra?: ToastOptions,
    ): string {
      if (isBlockedOnServer()) {
        if (typeof promise !== "function") {
          void Promise.resolve(promise).catch(() => {});
        }
        return resolveOptions(messages.loading, extra).id ?? "";
      }
      const token = Symbol("toast-promise");
      const id = add({ ...resolveOptions(messages.loading, extra), type: "loading" }, token);
      const settle = <T>(type: ToastType, message: ToastPromiseMessage<T> | undefined, value: T): void => {
        if (activePromises.get(id) !== token) return;
        if (message === undefined) {
          activePromises.delete(id);
          close(id, "imperative");
          return;
        }
        let resolved: string | ToastOptions;
        let stillOwned = false;
        try {
          resolved = typeof message === "function" ? message(value) : message;
          stillOwned = activePromises.get(id) === token;
        } finally {
          if (activePromises.get(id) === token) {
            activePromises.delete(id);
          }
        }
        if (!stillOwned) return;
        update(id, { ...resolveOptions(resolved), type });
      };
      let running: Promise<Value>;
      try {
        running = typeof promise === "function" ? promise() : promise;
      } catch (error: unknown) {
        settle("error", messages.error, error);
        return id;
      }
      void Promise.resolve(running).then(
        (value) => settle("success", messages.success, value),
        (error: unknown) => settle("error", messages.error, error),
      );
      return id;
    },
    update: (id: string, message: string | ToastOptions) => update(id, message),
    dismiss(id?: string): void {
      if (isBlockedOnServer()) return;
      const targets = id === undefined ? [...queue] : queue.filter((item) => item.id === id);
      for (const item of targets) close(item.id, "imperative");
    },
    toasts: () => (isBlockedOnServer() ? [] : queue),
    subscribe(listener: () => void): () => void {
      if (isBlockedOnServer()) return () => {};
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  });

  toasterRegistry.set(toaster, { close });
  return toaster;
}

export function createToaster(options: ToasterOptions = {}): Toaster {
  return buildToaster(options, false);
}

export const toast: Toaster = /* @__PURE__ */ buildToaster({}, true);
