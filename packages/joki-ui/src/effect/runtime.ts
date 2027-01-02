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

const JOKI_RUNTIME_CONTEXT = Symbol("joki-effect-runtime-context");

export const JOKI_RUNTIME: InjectionKey<ManagedRuntime.ManagedRuntime<never, never>> = Symbol("joki-effect-runtime");

export interface JokiRuntimeContext<R, ER = never> {
  readonly [JOKI_RUNTIME_CONTEXT]: true;
  readonly key: InjectionKey<ManagedRuntime.ManagedRuntime<R, ER>>;
  provideRuntime(runtime: ManagedRuntime.ManagedRuntime<R, ER>): ManagedRuntime.ManagedRuntime<R, ER>;
  provideLayer(
    layer: Layer.Layer<R, ER, never>,
    options?: { readonly memoMap?: Layer.MemoMap | undefined },
  ): ManagedRuntime.ManagedRuntime<R, ER>;
  useRuntime(): ManagedRuntime.ManagedRuntime<R, ER>;
}

export type JokiRuntimeSource<R, ER = never> =
  | ManagedRuntime.ManagedRuntime<R, ER>
  | JokiRuntimeContext<R, ER>;

const scopedDefaultRuntimes = new WeakMap<EffectScope, ManagedRuntime.ManagedRuntime<never, never>>();

let defaultRuntime: ManagedRuntime.ManagedRuntime<never, never> | undefined;

export function getDefaultRuntime(): ManagedRuntime.ManagedRuntime<never, never> {
  defaultRuntime ??= ManagedRuntime.make(Layer.empty);
  return defaultRuntime;
}

function registerInScope<T>(
  key: InjectionKey<T>,
  scoped: WeakMap<EffectScope, T>,
  value: T,
): void {
  provide(key, value);
  const scope = getCurrentScope();
  if (scope !== undefined) {
    scoped.set(scope, value);
  }
}

function lookupInScope<T>(key: InjectionKey<T>, scoped: WeakMap<EffectScope, T>): T | undefined {
  const scope = getCurrentScope();
  const local = scope !== undefined ? scoped.get(scope) : undefined;
  return local ?? (hasInjectionContext() ? inject(key, undefined) : undefined);
}

function disposeOnScopeExit<R, ER>(runtime: ManagedRuntime.ManagedRuntime<R, ER>): void {
  if (getCurrentScope() !== undefined) {
    onScopeDispose(() => {
      void runtime.dispose();
    });
  }
}

export function createJokiRuntimeContext<R, ER = never>(
  name = "JokiRuntime",
): JokiRuntimeContext<R, ER> {
  const key: InjectionKey<ManagedRuntime.ManagedRuntime<R, ER>> = Symbol(`joki-effect-runtime:${name}`);
  const scoped = new WeakMap<EffectScope, ManagedRuntime.ManagedRuntime<R, ER>>();

  function provideRuntime(
    runtime: ManagedRuntime.ManagedRuntime<R, ER>,
  ): ManagedRuntime.ManagedRuntime<R, ER> {
    registerInScope(key, scoped, runtime);
    return runtime;
  }

  function provideLayer(
    layer: Layer.Layer<R, ER, never>,
    options?: { readonly memoMap?: Layer.MemoMap | undefined },
  ): ManagedRuntime.ManagedRuntime<R, ER> {
    const runtime = ManagedRuntime.make(layer, options);
    provideRuntime(runtime);
    disposeOnScopeExit(runtime);
    return runtime;
  }

  function useRuntime(): ManagedRuntime.ManagedRuntime<R, ER> {
    const injected = lookupInScope(key, scoped);
    if (injected === undefined) {
      throw new Error(
        `No joki-ui Effect runtime provided for "${name}". Call provideRuntime() or provideLayer() in this component or an ancestor.`,
      );
    }
    return injected;
  }

  return {
    [JOKI_RUNTIME_CONTEXT]: true,
    key,
    provideRuntime,
    provideLayer,
    useRuntime,
  };
}

export function provideJokiRuntime<R>(
  runtime: ManagedRuntime.ManagedRuntime<R, never>,
): ManagedRuntime.ManagedRuntime<R, never> {
  registerInScope(JOKI_RUNTIME, scopedDefaultRuntimes, runtime);
  return runtime;
}

export function provideJokiLayer<R>(
  layer: Layer.Layer<R, never, never>,
  options?: { readonly memoMap?: Layer.MemoMap | undefined },
): ManagedRuntime.ManagedRuntime<R, never> {
  const runtime = ManagedRuntime.make(layer, options);
  registerInScope(JOKI_RUNTIME, scopedDefaultRuntimes, runtime);
  disposeOnScopeExit(runtime);
  return runtime;
}

export function useJokiRuntime(): ManagedRuntime.ManagedRuntime<never, never>;
export function useJokiRuntime<R, ER>(
  context: JokiRuntimeContext<R, ER>,
): ManagedRuntime.ManagedRuntime<R, ER>;
export function useJokiRuntime<R, ER>(
  context?: JokiRuntimeContext<R, ER>,
): ManagedRuntime.ManagedRuntime<R, ER> | ManagedRuntime.ManagedRuntime<never, never> {
  if (context !== undefined) {
    return context.useRuntime();
  }
  return lookupInScope(JOKI_RUNTIME, scopedDefaultRuntimes) ?? getDefaultRuntime();
}

export function resolveRuntime<R, ER>(
  source: JokiRuntimeSource<R, ER> | undefined,
): ManagedRuntime.ManagedRuntime<R, ER> {
  if (source === undefined) {
    return useJokiRuntime() as unknown as ManagedRuntime.ManagedRuntime<R, ER>;
  }
  return JOKI_RUNTIME_CONTEXT in source ? source.useRuntime() : source;
}
