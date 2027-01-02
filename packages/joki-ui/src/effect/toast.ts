import * as Cause from "effect/Cause";
import type * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import * as Result from "effect/Result";
import { createActor, createCallbackLogic, setup, types } from "xstate";
import {
  toast as defaultToaster,
  type ToastDismissDetails,
  type Toaster,
  type ToastOptions,
  type ToastType,
} from "../toast/toaster.js";
import { getDefaultRuntime, resolveRuntime, type JokiRuntimeSource } from "./runtime.js";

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

export interface UseEffectToastDefaults<R = never, ER = never> {
  readonly runtime?: JokiRuntimeSource<R, ER> | undefined;
  readonly toaster?: Toaster | undefined;
  readonly interruptOnDismiss?: boolean | undefined;
}

export interface EffectToastOptions<R = never, ER = never> extends ToastOptions {
  readonly runtime?: ManagedRuntime.ManagedRuntime<R, ER> | undefined;
  readonly toaster?: Toaster | undefined;
  readonly interruptOnDismiss?: boolean | undefined;
}

interface ActiveToastEntry {
  readonly seq: number;
  readonly supersede: () => void;
}

let nextToastSeq = 0;

const activeToastsByToaster = new WeakMap<Toaster, Map<string, ActiveToastEntry>>();

function getActiveMap(toaster: Toaster): Map<string, ActiveToastEntry> {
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

interface ToastMachineInput {
  readonly run: (signal?: AbortSignal) => Promise<Exit.Exit<unknown, unknown>>;
  readonly interruptOnDismiss: boolean;
  readonly onUnregister: () => void;
  readonly onExit: (id: string, exit: Exit.Exit<unknown, unknown>) => void;
}

interface ToastMachineContext {
  readonly input: ToastMachineInput;
  readonly toastId: string | null;
}

type ToastMachineEvent =
  | { readonly type: "ACTIVATE"; readonly id: string }
  | { readonly type: "DISMISS" }
  | { readonly type: "SUPERSEDE" }
  | { readonly type: "EXITED"; readonly exit: Exit.Exit<unknown, unknown> };

type Payload<Type extends ToastMachineEvent["type"]> = Omit<Extract<ToastMachineEvent, { type: Type }>, "type">;

const runToastEffectActor = createCallbackLogic<
  { type: never },
  { readonly run: ToastMachineInput["run"]; readonly interruptOnDismiss: boolean }
>(({ input, sendBack }) => {
  const controller = new AbortController();
  let stopped = false;

  void input.run(input.interruptOnDismiss ? controller.signal : undefined).then((exit) => {
    if (stopped || controller.signal.aborted) return;
    sendBack({ type: "EXITED", exit });
  });

  return () => {
    stopped = true;
    if (input.interruptOnDismiss) {
      controller.abort();
    }
  };
});

const effectToastMachine = setup({
  schemas: {
    input: types<ToastMachineInput>(),
    context: types<ToastMachineContext>(),
    events: {
      ACTIVATE: types<Payload<"ACTIVATE">>(),
      DISMISS: types<Payload<"DISMISS">>(),
      SUPERSEDE: types<Payload<"SUPERSEDE">>(),
      EXITED: types<Payload<"EXITED">>(),
    },
  },
  actors: {
    runEffect: runToastEffectActor,
  },
  actions: {
    unregister: ({ context }: { context: ToastMachineContext }) => {
      context.input.onUnregister();
    },
    runDetachedIfConfigured: ({ context }: { context: ToastMachineContext }) => {
      if (!context.input.interruptOnDismiss) {
        void context.input.run();
      }
    },
    applyExit: ({
      context,
      event,
    }: {
      context: ToastMachineContext;
      event: Extract<ToastMachineEvent, { type: "EXITED" }>;
    }) => {
      if (context.toastId !== null) {
        context.input.onExit(context.toastId, event.exit);
      }
    },
  },
}).createMachine({
  id: "jokiEffectToast" as const,
  initial: "starting",
  context: ({ input }) => ({ input, toastId: null }),
  states: {
    starting: {
      on: {
        ACTIVATE: ({ context, event }) => ({
          target: "active",
          context: { ...context, toastId: event.id },
        }),
        DISMISS: (args, enq) => {
          enq(args.actions.unregister, args);
          enq(args.actions.runDetachedIfConfigured, args);
          return { target: "dismissed" };
        },
        SUPERSEDE: (args, enq) => {
          enq(args.actions.unregister, args);
          return { target: "superseded" };
        },
      },
    },
    active: {
      invoke: {
        src: "runEffect",
        input: ({ context }) => ({
          run: context.input.run,
          interruptOnDismiss: context.input.interruptOnDismiss,
        }),
      },
      on: {
        EXITED: (args, enq) => {
          enq(args.actions.applyExit, args);
          return { target: "settled" };
        },
        DISMISS: (args, enq) => {
          enq(args.actions.unregister, args);
          return { target: "dismissed" };
        },
        SUPERSEDE: (args, enq) => {
          enq(args.actions.unregister, args);
          return { target: "superseded" };
        },
      },
    },
    settled: { type: "final" },
    dismissed: { type: "final" },
    superseded: { type: "final" },
  },
});

function resolveExitToast<A, E>(
  exit: Exit.Exit<A, E>,
  messages: EffectToastMessages<A, E>,
): { readonly type: ToastType; readonly options: ToastOptions | undefined } {
  if (Exit.isSuccess(exit)) {
    const msg = messages.success;
    return {
      type: "success",
      options: msg === undefined ? undefined : toToastOptions(typeof msg === "function" ? msg(exit.value) : msg),
    };
  }

  const cause = exit.cause;
  const foundError = Cause.findError(cause);
  if (Result.isSuccess(foundError)) {
    const msg = messages.error;
    return {
      type: "error",
      options:
        msg === undefined ? undefined : toToastOptions(typeof msg === "function" ? msg(foundError.success, cause) : msg),
    };
  }

  const foundDefect = Cause.findDefect(cause);
  if (Result.isSuccess(foundDefect)) {
    const msg = messages.defect;
    return {
      type: "error",
      options:
        msg === undefined ? undefined : toToastOptions(typeof msg === "function" ? msg(foundDefect.success, cause) : msg),
    };
  }

  const msg = messages.interrupt;
  return {
    type: "default",
    options: msg === undefined ? undefined : toToastOptions(typeof msg === "function" ? msg(cause) : msg),
  };
}

function claimOwnership(
  activeMap: Map<string, ActiveToastEntry>,
  id: string,
  entry: ActiveToastEntry,
): boolean {
  const existing = activeMap.get(id);
  if (existing === entry) return true;
  if (existing !== undefined && existing.seq > entry.seq) {
    entry.supersede();
    return false;
  }
  activeMap.set(id, entry);
  existing?.supersede();
  return activeMap.get(id) === entry;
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
  const seq = ++nextToastSeq;
  let boundId: string | undefined = mergedLoading.id;

  const actor = createActor(effectToastMachine, {
    input: {
      run: (signal) =>
        runtime.runPromiseExit(effect, signal === undefined ? undefined : { signal }) as Promise<
          Exit.Exit<unknown, unknown>
        >,
      interruptOnDismiss,
      onUnregister: () => {
        if (boundId !== undefined && activeMap.get(boundId) === entry) {
          activeMap.delete(boundId);
        }
      },
      onExit: (id, exit) => {
        if (activeMap.get(id) !== entry) return;
        let resolved: { readonly type: ToastType; readonly options: ToastOptions | undefined } | undefined;
        let stillOwned = false;
        try {
          const before = toaster.toasts().find((item) => item.id === id);
          if (before === undefined || before.type !== "loading") return;
          resolved = resolveExitToast(exit as Exit.Exit<A, E | ER>, messages);
          stillOwned = activeMap.get(id) === entry;
        } finally {
          if (activeMap.get(id) === entry) {
            activeMap.delete(id);
          }
        }
        if (!stillOwned || resolved === undefined) return;
        const current = toaster.toasts().find((item) => item.id === id);
        if (current === undefined || current.type !== "loading") return;
        if (resolved.options === undefined) {
          toaster.dismiss(id);
          return;
        }
        toaster.update(id, {
          ...resolved.options,
          type: resolved.options.type ?? resolved.type,
          onDismiss: resolved.options.onDismiss ?? userOnDismiss,
        });
      },
    },
  });

  const entry: ActiveToastEntry = {
    seq,
    supersede: () => {
      if (actor.getSnapshot().status === "active") {
        actor.send({ type: "SUPERSEDE" });
      }
    },
  };

  actor.start();

  if (boundId !== undefined && !claimOwnership(activeMap, boundId, entry)) {
    return boundId;
  }

  const id = toaster.loading({
    ...mergedLoading,
    onDismiss: (details: ToastDismissDetails) => {
      userOnDismiss?.(details);
      if (details.canceled) return;
      if (actor.getSnapshot().status === "active") {
        actor.send({ type: "DISMISS" });
      }
    },
  });
  boundId = id;

  if (!actor.getSnapshot().matches("starting")) {
    return id;
  }

  if (!claimOwnership(activeMap, id, entry)) {
    return id;
  }

  const present = toaster.toasts().find((item) => item.id === id);
  if (present === undefined || present.type !== "loading") {
    actor.send({ type: "DISMISS" });
    return id;
  }

  actor.send({ type: "ACTIVATE", id });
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

export function useEffectToast<R, ER>(
  defaults: UseEffectToastDefaults<R, ER> & {
    readonly runtime: JokiRuntimeSource<R, ER>;
  },
): EffectToastRunner<R, ER>;
export function useEffectToast(
  defaults?: Omit<UseEffectToastDefaults<never, never>, "runtime"> & {
    readonly runtime?: undefined;
  },
): EffectToastRunner<never, never>;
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
