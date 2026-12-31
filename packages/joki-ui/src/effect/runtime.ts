import * as Layer from "effect/Layer";
import * as ManagedRuntime from "effect/ManagedRuntime";
import {
  getCurrentScope,
  hasInjectionContext,
  inject,
  onScopeDispose,
  provide,
  type EffectScope,
  type InjectionKey,
} from "vue";

export const JOKI_RUNTIME: InjectionKey<ManagedRuntime.ManagedRuntime<never, unknown>> = Symbol("joki-effect-runtime");

const scopedRuntimes = new WeakMap<EffectScope, ManagedRuntime.ManagedRuntime<never, unknown>>();

let defaultRuntime: ManagedRuntime.ManagedRuntime<never, never> | undefined;

export function getDefaultRuntime(): ManagedRuntime.ManagedRuntime<never, never> {
  defaultRuntime ??= ManagedRuntime.make(Layer.empty);
  return defaultRuntime;
}

function registerRuntime<R, ER>(runtime: ManagedRuntime.ManagedRuntime<R, ER>): void {
  provide(JOKI_RUNTIME, runtime);
  const scope = getCurrentScope();
  if (scope !== undefined) {
    scopedRuntimes.set(scope, runtime);
  }
}

export function provideJokiRuntime<R, ER>(
  runtime: ManagedRuntime.ManagedRuntime<R, ER>,
): ManagedRuntime.ManagedRuntime<R, ER> {
  registerRuntime(runtime);
  return runtime;
}

export function provideJokiLayer<R, ER>(
  layer: Layer.Layer<R, ER, never>,
  options?: { readonly memoMap?: Layer.MemoMap | undefined },
): ManagedRuntime.ManagedRuntime<R, ER> {
  const runtime = ManagedRuntime.make(layer, options);
  registerRuntime(runtime);
  if (getCurrentScope() !== undefined) {
    onScopeDispose(() => {
      void runtime.dispose();
    });
  }
  return runtime;
}

export function useJokiRuntime<R = never, ER = never>(): ManagedRuntime.ManagedRuntime<R, ER> {
  const scope = getCurrentScope();
  const local = scope !== undefined ? scopedRuntimes.get(scope) : undefined;
  const injected = local ?? (hasInjectionContext() ? inject(JOKI_RUNTIME, undefined) : undefined);
  return (injected ?? getDefaultRuntime()) as unknown as ManagedRuntime.ManagedRuntime<R, ER>;
}

export function resolveRuntime<R, ER>(
  explicit: ManagedRuntime.ManagedRuntime<R, ER> | undefined,
): ManagedRuntime.ManagedRuntime<R, ER> {
  return explicit ?? useJokiRuntime<R, ER>();
}
