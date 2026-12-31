import * as Cause from "effect/Cause";
import type * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import * as Result from "effect/Result";
import {
  toast as defaultToaster,
  type ToastDismissDetails,
  type Toaster,
  type ToastOptions,
  type ToastType,
} from "../toast/toaster.js";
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

type LifecyclePhase = "starting" | "active" | "dismissed" | "superseded" | "settled";

interface ToastLifecycle {
  readonly seq: number;
  readonly token: symbol;
  readonly controller: AbortController;
  readonly phase: () => LifecyclePhase;
  readonly reserveId: (id: string) => void;
  readonly bindId: (id: string) => void;
  readonly dismiss: () => void;
  readonly supersede: () => void;
  readonly settle: (type: ToastType, next: ToastOptions | undefined) => void;
}

let nextLifecycleSeq = 0;

const activeToastsByToaster = new WeakMap<Toaster, Map<string, ToastLifecycle>>();

function getActiveMap(toaster: Toaster): Map<string, ToastLifecycle> {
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

function createToastLifecycle(
  toaster: Toaster,
  activeMap: Map<string, ToastLifecycle>,
  interruptOnDismiss: boolean,
  userOnDismiss: ((details: ToastDismissDetails) => void) | undefined,
): ToastLifecycle {
  const seq = ++nextLifecycleSeq;
  const token = Symbol("joki-effect-toast");
  const controller = new AbortController();
  let phase: LifecyclePhase = "starting";
  let toastId: string | undefined;

  function unregister(): void {
    if (toastId !== undefined && activeMap.get(toastId)?.token === token) {
      activeMap.delete(toastId);
    }
  }

  function closeWith(nextPhase: "dismissed" | "superseded"): void {
    if (phase !== "starting" && phase !== "active") return;
    phase = nextPhase;
    unregister();
    if (interruptOnDismiss) {
      controller.abort();
    }
  }

  const lifecycle: ToastLifecycle = {
    seq,
    token,
    controller,
    phase: () => phase,
    reserveId(id: string) {
      toastId = id;
      const existing = activeMap.get(id);
      if (existing !== undefined && existing.token !== token) {
        if (existing.seq > seq) {
          closeWith("superseded");
          return;
        }
        existing.supersede();
      }
      activeMap.set(id, lifecycle);
    },
    bindId(id: string) {
      toastId = id;
      if (phase !== "starting") return;
      const existing = activeMap.get(id);
      if (existing !== undefined && existing.token !== token) {
        if (existing.seq > seq) {
          closeWith("superseded");
          return;
        }
        existing.supersede();
      }
      const present = toaster.toasts().find((item) => item.id === id);
      if (present === undefined || present.type !== "loading") {
        closeWith("dismissed");
        return;
      }
      phase = "active";
      activeMap.set(id, lifecycle);
    },
    dismiss: () => closeWith("dismissed"),
    supersede: () => closeWith("superseded"),
    settle(type: ToastType, next: ToastOptions | undefined) {
      if (phase !== "active" || toastId === undefined) return;
      if (activeMap.get(toastId)?.token !== token) {
        phase = "superseded";
        return;
      }
      phase = "settled";
      activeMap.delete(toastId);

      const current = toaster.toasts().find((item) => item.id === toastId);
      if (current === undefined || current.type !== "loading") return;

      if (next === undefined) {
        toaster.dismiss(toastId);
        return;
      }

      toaster.update(toastId, {
        ...next,
        type: next.type ?? type,
        onDismiss: next.onDismiss ?? userOnDismiss,
      });
    },
  };

  return lifecycle;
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
  const loadingBase = toToastOptions(messages.loading);
  const mergedLoading: ToastOptions = toastExtra ? { ...loadingBase, ...toastExtra } : loadingBase;
  const userOnDismiss = mergedLoading.onDismiss;

  const lifecycle = createToastLifecycle(toaster, activeMap, interruptOnDismiss, userOnDismiss);
  if (mergedLoading.id !== undefined) {
    lifecycle.reserveId(mergedLoading.id);
  }

  const id = toaster.loading({
    ...mergedLoading,
    onDismiss: (details: ToastDismissDetails) => {
      userOnDismiss?.(details);
      if (details.canceled) return;
      lifecycle.dismiss();
    },
  });

  lifecycle.bindId(id);
  const phase = lifecycle.phase();
  if (phase !== "active") {
    if (phase === "dismissed" && !interruptOnDismiss) {
      void runtime.runPromiseExit(effect);
    }
    return id;
  }

  void runtime.runPromiseExit(effect, { signal: lifecycle.controller.signal }).then((exit) => {
    if (lifecycle.controller.signal.aborted || lifecycle.phase() !== "active") return;

    if (Exit.isSuccess(exit)) {
      const msg = messages.success;
      const resolved = msg === undefined ? undefined : toToastOptions(typeof msg === "function" ? msg(exit.value) : msg);
      lifecycle.settle("success", resolved);
      return;
    }

    const cause = exit.cause;
    const foundError = Cause.findError(cause);
    if (Result.isSuccess(foundError)) {
      const msg = messages.error;
      const resolved =
        msg === undefined ? undefined : toToastOptions(typeof msg === "function" ? msg(foundError.success, cause) : msg);
      lifecycle.settle("error", resolved);
      return;
    }

    const foundDefect = Cause.findDefect(cause);
    if (Result.isSuccess(foundDefect)) {
      const msg = messages.defect;
      const resolved =
        msg === undefined ? undefined : toToastOptions(typeof msg === "function" ? msg(foundDefect.success, cause) : msg);
      lifecycle.settle("error", resolved);
      return;
    }

    const msg = messages.interrupt;
    const resolved = msg === undefined ? undefined : toToastOptions(typeof msg === "function" ? msg(cause) : msg);
    lifecycle.settle("default", resolved);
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
