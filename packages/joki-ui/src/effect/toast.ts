import * as Cause from "effect/Cause";
import type * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import * as Result from "effect/Result";
import { toast as defaultToaster, type ToastDismissDetails, type Toaster, type ToastOptions, type ToastType } from "../toast/toaster.js";
import { getDefaultRuntime, resolveRuntime } from "./runtime.js";

export type EffectToastSuccessMessage<A> = string | ToastOptions | ((value: A) => string | ToastOptions);

export type EffectToastErrorMessage<E> =
  | string
  | ToastOptions
  | ((error: E, cause: Cause.Cause<E>) => string | ToastOptions);

export type EffectToastDefectMessage<E> =
  | string
  | ToastOptions
  | ((defect: unknown, cause: Cause.Cause<E>) => string | ToastOptions);

export type EffectToastInterruptMessage<E> =
  | string
  | ToastOptions
  | ((cause: Cause.Cause<E>) => string | ToastOptions);

export interface EffectToastMessages<A, E> {
  readonly loading: string | ToastOptions;
  readonly success?: EffectToastSuccessMessage<A> | undefined;
  readonly error?: EffectToastErrorMessage<E> | undefined;
  readonly defect?: EffectToastDefectMessage<E> | undefined;
  readonly interrupt?: EffectToastInterruptMessage<E> | undefined;
}

export interface EffectToastOptions<R = never, ER = never> extends ToastOptions {
  readonly runtime?: ManagedRuntime.ManagedRuntime<R, ER> | undefined;
  readonly toaster?: Toaster | undefined;
  readonly interruptOnDismiss?: boolean | undefined;
}

export interface UseEffectToastDefaults<R = never, ER = never> {
  readonly runtime?: ManagedRuntime.ManagedRuntime<R, ER> | undefined;
  readonly toaster?: Toaster | undefined;
  readonly interruptOnDismiss?: boolean | undefined;
}

interface ActiveEffectToast {
  readonly token: symbol;
  readonly controller: AbortController;
  readonly interruptOnDismiss: boolean;
}

const activeToastsByToaster = new WeakMap<Toaster, Map<string, ActiveEffectToast>>();

function getActiveMap(toaster: Toaster): Map<string, ActiveEffectToast> {
  let map = activeToastsByToaster.get(toaster);
  if (map === undefined) {
    map = new Map();
    activeToastsByToaster.set(toaster, map);
  }
  return map;
}

function toToastOptions(input: string | ToastOptions): ToastOptions {
  return typeof input === "string" ? { title: input } : input;
}

function runEffectToast<A, E, R, ER>(
  runtime: ManagedRuntime.ManagedRuntime<R, ER>,
  toaster: Toaster,
  interruptOnDismiss: boolean,
  effect: Effect.Effect<A, E, R>,
  messages: EffectToastMessages<A, E | ER>,
  toastExtra?: ToastOptions,
): string {
  const activeMap = getActiveMap(toaster);
  const token = Symbol("joki-effect-toast");
  const controller = new AbortController();

  const loadingBase = toToastOptions(messages.loading);
  const mergedLoading: ToastOptions = toastExtra ? { ...loadingBase, ...toastExtra } : loadingBase;
  const userOnDismiss = mergedLoading.onDismiss;

  const existingId = mergedLoading.id;
  if (existingId !== undefined) {
    const previous = activeMap.get(existingId);
    if (previous !== undefined) {
      activeMap.delete(existingId);
      if (previous.interruptOnDismiss) {
        previous.controller.abort();
      }
    }
  }

  let toastId = "";
  const id = toaster.loading({
    ...mergedLoading,
    onDismiss: (details: ToastDismissDetails) => {
      userOnDismiss?.(details);
      if (details.canceled) return;
      const active = activeMap.get(toastId);
      if (active?.token !== token) return;
      activeMap.delete(toastId);
      if (interruptOnDismiss) {
        controller.abort();
      }
    },
  });
  toastId = id;

  activeMap.set(id, { token, controller, interruptOnDismiss });

  const settle = (type: ToastType, next: ToastOptions | undefined): void => {
    const active = activeMap.get(id);
    if (active?.token !== token) return;
    activeMap.delete(id);

    const current = toaster.toasts().find((item) => item.id === id);
    if (current === undefined || current.type !== "loading") return;

    if (next === undefined) {
      toaster.dismiss(id);
      return;
    }

    toaster.update(id, {
      ...next,
      type: next.type ?? type,
      onDismiss: next.onDismiss ?? userOnDismiss,
    });
  };

  void runtime.runPromiseExit(effect, { signal: controller.signal }).then((exit) => {
    if (controller.signal.aborted) return;

    if (Exit.isSuccess(exit)) {
      const msg = messages.success;
      const resolved = msg === undefined ? undefined : toToastOptions(typeof msg === "function" ? msg(exit.value) : msg);
      settle("success", resolved);
      return;
    }

    const cause = exit.cause;
    const foundError = Cause.findError(cause);
    if (Result.isSuccess(foundError)) {
      const msg = messages.error;
      const resolved =
        msg === undefined ? undefined : toToastOptions(typeof msg === "function" ? msg(foundError.success, cause) : msg);
      settle("error", resolved);
      return;
    }

    const foundDefect = Cause.findDefect(cause);
    if (Result.isSuccess(foundDefect)) {
      const msg = messages.defect;
      const resolved =
        msg === undefined ? undefined : toToastOptions(typeof msg === "function" ? msg(foundDefect.success, cause) : msg);
      settle("error", resolved);
      return;
    }

    const msg = messages.interrupt;
    const resolved = msg === undefined ? undefined : toToastOptions(typeof msg === "function" ? msg(cause) : msg);
    settle("default", resolved);
  });

  return id;
}

function splitToastOptions<R, ER>(options?: EffectToastOptions<R, ER>): {
  readonly runtime: ManagedRuntime.ManagedRuntime<R, ER> | undefined;
  readonly toaster: Toaster | undefined;
  readonly interruptOnDismiss: boolean | undefined;
  readonly toastExtra: ToastOptions | undefined;
} {
  if (options === undefined) {
    return { runtime: undefined, toaster: undefined, interruptOnDismiss: undefined, toastExtra: undefined };
  }
  const { runtime, toaster, interruptOnDismiss, ...rest } = options;
  return {
    runtime,
    toaster,
    interruptOnDismiss,
    toastExtra: Object.keys(rest).length > 0 ? rest : undefined,
  };
}

export function effectToast<A, E>(
  effect: Effect.Effect<A, E, never>,
  messages: EffectToastMessages<A, E>,
  options?: Omit<EffectToastOptions<never, never>, "runtime">,
): string;
export function effectToast<A, E, R, ER>(
  effect: Effect.Effect<A, E, R>,
  messages: EffectToastMessages<A, E | ER>,
  options: EffectToastOptions<R, ER> & { readonly runtime: ManagedRuntime.ManagedRuntime<R, ER> },
): string;
export function effectToast<A, E, R = never, ER = never>(
  effect: Effect.Effect<A, E, R>,
  messages: EffectToastMessages<A, E | ER>,
  options?: EffectToastOptions<R, ER>,
): string {
  const { runtime, toaster, interruptOnDismiss, toastExtra } = splitToastOptions(options);
  const resolvedRuntime = (runtime ?? getDefaultRuntime()) as ManagedRuntime.ManagedRuntime<R, ER>;
  return runEffectToast(
    resolvedRuntime,
    toaster ?? defaultToaster,
    interruptOnDismiss ?? true,
    effect,
    messages,
    toastExtra,
  );
}

export interface EffectToastRunner<R = never, ER = never> {
  <A, E>(
    effect: Effect.Effect<A, E, R>,
    messages: EffectToastMessages<A, E | ER>,
    options?: Omit<EffectToastOptions<R, ER>, "runtime">,
  ): string;
}

export function useEffectToast<R = never, ER = never>(
  defaults?: UseEffectToastDefaults<R, ER>,
): EffectToastRunner<R, ER> {
  const runtime = resolveRuntime(defaults?.runtime);
  const baseToaster = defaults?.toaster ?? defaultToaster;
  const baseInterrupt = defaults?.interruptOnDismiss ?? true;

  return <A, E>(
    effect: Effect.Effect<A, E, R>,
    messages: EffectToastMessages<A, E | ER>,
    options?: Omit<EffectToastOptions<R, ER>, "runtime">,
  ): string => {
    const { toaster, interruptOnDismiss, toastExtra } = splitToastOptions(options);
    return runEffectToast(
      runtime,
      toaster ?? baseToaster,
      interruptOnDismiss ?? baseInterrupt,
      effect,
      messages,
      toastExtra,
    );
  };
}
