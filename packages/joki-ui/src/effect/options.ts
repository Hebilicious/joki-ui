import * as Cause from "effect/Cause";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import { computed, onMounted } from "vue";
import type { ComboboxStatus } from "../combobox/combobox-context.js";
import {
  useAsyncOptions,
  type AsyncOptionsContext,
  type AsyncOptionsLoader,
  type AsyncOptionsPage,
} from "../combobox/use-async-options.js";
import { extractEffectCause, extractEffectError, isJokiEffectError, runEffectWithSignal } from "./error.js";
import { getDefaultRuntime, resolveRuntime, type JokiRuntimeSource } from "./runtime.js";

export type EffectOptionsLoader<Item, E = unknown, R = never> = (
  query: string,
  context: AsyncOptionsContext,
) => Effect.Effect<AsyncOptionsPage<Item>, E, R>;

export type EffectLoaderOptions<R = never, ER = never> = [R] extends [never]
  ? { readonly runtime?: ManagedRuntime.ManagedRuntime<never, ER> | undefined }
  : { readonly runtime: ManagedRuntime.ManagedRuntime<R, ER> };

export type EffectOptionsConfig<R = never, ER = never> = {
  readonly debounce?: Duration.Input | undefined;
  readonly immediate?: boolean | undefined;
  readonly minLength?: number | undefined;
} & ([R] extends [never]
  ? { readonly runtime?: JokiRuntimeSource<never, ER> | undefined }
  : { readonly runtime: JokiRuntimeSource<R, ER> });

export interface EffectOptionsResult<Item, E = unknown> {
  readonly items: readonly Item[];
  readonly status: ComboboxStatus;
  readonly error: E | null;
  readonly cause: Cause.Cause<E> | null;
  readonly hasMore: boolean;
  setQuery(next: string): void;
  reload(): void;
  loadMore(): void;
  cancel(): void;
}

export function effectLoader<Item, E = unknown, ER = never>(
  load: EffectOptionsLoader<Item, E, never>,
  options?: EffectLoaderOptions<never, ER>,
): AsyncOptionsLoader<Item>;
export function effectLoader<Item, E, R, ER = never>(
  load: EffectOptionsLoader<Item, E, R>,
  options: EffectLoaderOptions<R, ER>,
): AsyncOptionsLoader<Item>;
export function effectLoader<Item, E, R = never, ER = never>(
  load: EffectOptionsLoader<Item, E, R>,
  options?: {
    readonly runtime?:
      | ManagedRuntime.ManagedRuntime<R, ER>
      | ManagedRuntime.ManagedRuntime<never, ER>
      | undefined;
  },
): AsyncOptionsLoader<Item> {
  const runtime = (options?.runtime ?? getDefaultRuntime()) as ManagedRuntime.ManagedRuntime<R, ER>;
  return (query, context) =>
    runEffectWithSignal(
      runtime,
      Effect.suspend(() => load(query, context)),
      context.signal,
    );
}

function toNonNegativeDuration(input: Duration.Input): Duration.Duration {
  const duration = Duration.fromInputUnsafe(input);
  return Duration.isGreaterThan(duration, Duration.zero) ? duration : Duration.zero;
}

export function useEffectOptions<Item, E = unknown, R = never, ER = never>(
  load: EffectOptionsLoader<Item, E, R>,
  config: EffectOptionsConfig<R, ER> & {
    readonly runtime: JokiRuntimeSource<R, ER>;
  },
): EffectOptionsResult<Item, E | ER>;
export function useEffectOptions<Item, E = unknown, ER = never>(
  load: EffectOptionsLoader<Item, E, never>,
  config?: EffectOptionsConfig<never, ER>,
): EffectOptionsResult<Item, E | ER>;
export function useEffectOptions<Item, E = unknown, R = never, ER = never>(
  load: EffectOptionsLoader<Item, E, R>,
  config: {
    readonly debounce?: Duration.Input | undefined;
    readonly immediate?: boolean | undefined;
    readonly minLength?: number | undefined;
    readonly runtime?: JokiRuntimeSource<R, ER> | JokiRuntimeSource<never, ER> | undefined;
  } = {},
): EffectOptionsResult<Item, E | ER> {
  const debounce = toNonNegativeDuration(config.debounce ?? 200);
  const hasDebounce = Duration.isGreaterThan(debounce, Duration.zero);
  const runtime = resolveRuntime(config.runtime as JokiRuntimeSource<R, ER> | undefined);
  let shouldDebounce = false;

  const base = useAsyncOptions<Item>(
    (query, context) => {
      const debounced = shouldDebounce && hasDebounce;
      shouldDebounce = false;
      const loadEffect = Effect.suspend(() => load(query, context));
      const program = debounced ? Effect.sleep(debounce).pipe(Effect.andThen(loadEffect)) : loadEffect;
      return runEffectWithSignal(runtime, program, context.signal);
    },
    {
      debounce: 0,
      immediate: false,
      ...(config.minLength === undefined ? {} : { minLength: config.minLength }),
    },
  );

  if (config.immediate) {
    onMounted(() => {
      shouldDebounce = false;
      base.reload();
    });
  }

  const cause = computed<Cause.Cause<E | ER> | null>(() => {
    const raw = base.error;
    return isJokiEffectError(raw) ? (extractEffectCause(raw) as Cause.Cause<E | ER>) : null;
  });

  const error = computed<E | ER | null>(() => {
    const currentCause = cause.value;
    return currentCause === null ? null : extractEffectError(currentCause);
  });

  return {
    get items() {
      return base.items;
    },
    get status() {
      return base.status;
    },
    get error() {
      return error.value;
    },
    get cause() {
      return cause.value;
    },
    get hasMore() {
      return base.hasMore;
    },
    setQuery(next: string): void {
      shouldDebounce = true;
      base.setQuery(next);
    },
    reload(): void {
      shouldDebounce = false;
      base.reload();
    },
    loadMore(): void {
      shouldDebounce = false;
      base.loadMore();
    },
    cancel(): void {
      shouldDebounce = false;
      base.cancel();
    },
  };
}
