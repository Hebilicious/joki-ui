import * as Cause from "effect/Cause";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import type * as Atom from "effect/reactivity/Atom";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as Result from "effect/Result";
import {
  computed,
  hasInjectionContext,
  inject,
  isRef,
  shallowRef,
  watchEffect,
  type InjectionKey,
  type Ref,
} from "vue";
import type { ComboboxStatus } from "../combobox/combobox-context.js";
import type { AsyncOptionsPage } from "../combobox/use-async-options.js";
import { normalizeOptionsPage } from "./normalize-page.js";

// Matches @effect/atom-vue's `registryKey = Symbol.for("@effect/atom-vue/registryKey")` without importing @effect/atom-vue at runtime.
const ATOM_REGISTRY_KEY = Symbol.for(
  "@effect/atom-vue/registryKey",
) as InjectionKey<AtomRegistry.AtomRegistry>;

let fallbackRegistry: AtomRegistry.AtomRegistry | undefined;

function getFallbackRegistry(): AtomRegistry.AtomRegistry {
  fallbackRegistry ??= AtomRegistry.make();
  return fallbackRegistry;
}

export type AtomOptionsSource<Item, E = unknown> =
  | Atom.Atom<AsyncResult.AsyncResult<AsyncOptionsPage<Item>, E>>
  | (() => Atom.Atom<AsyncResult.AsyncResult<AsyncOptionsPage<Item>, E>>)
  | Readonly<Ref<AsyncResult.AsyncResult<AsyncOptionsPage<Item>, E>>>;

export interface AtomOptionsConfig {
  readonly registry?: AtomRegistry.AtomRegistry | undefined;
  readonly keepPrevious?: boolean | undefined;
}

export interface AtomOptionsResult<Item, E = unknown> {
  readonly result: AsyncResult.AsyncResult<AsyncOptionsPage<Item>, E>;
  readonly items: readonly Item[];
  readonly status: ComboboxStatus;
  readonly waiting: boolean;
  readonly error: E | null;
  readonly cause: Cause.Cause<E> | null;
  readonly hasMore: boolean;
}

interface DerivedAtomState<Item, E> {
  readonly items: readonly Item[];
  readonly status: ComboboxStatus;
  readonly waiting: boolean;
  readonly error: E | null;
  readonly cause: Cause.Cause<E> | null;
  readonly hasMore: boolean;
}

function deriveState<Item, E>(
  current: AsyncResult.AsyncResult<AsyncOptionsPage<Item>, E>,
  keepPrevious: boolean,
): DerivedAtomState<Item, E> {
  if (AsyncResult.isInitial(current)) {
    return {
      items: [],
      status: current.waiting ? "loading" : "idle",
      waiting: current.waiting,
      error: null,
      cause: null,
      hasMore: false,
    };
  }

  if (AsyncResult.isSuccess(current)) {
    const page = normalizeOptionsPage(current.value);
    return {
      items: page.items,
      status: current.waiting ? "loading" : "idle",
      waiting: current.waiting,
      error: null,
      cause: null,
      hasMore: page.hasMore,
    };
  }

  const foundError = Cause.findError(current.cause);
  const previousPage =
    keepPrevious && Option.isSome(current.previousSuccess)
      ? normalizeOptionsPage(current.previousSuccess.value.value)
      : null;

  return {
    items: previousPage?.items ?? [],
    status: current.waiting ? "loading" : "error",
    waiting: current.waiting,
    error: Result.isSuccess(foundError) ? foundError.success : null,
    cause: current.cause,
    hasMore: previousPage?.hasMore ?? false,
  };
}

function resolveRegistry(explicit: AtomRegistry.AtomRegistry | undefined): AtomRegistry.AtomRegistry {
  if (explicit !== undefined) return explicit;
  const injected = hasInjectionContext() ? inject(ATOM_REGISTRY_KEY, undefined) : undefined;
  return injected ?? getFallbackRegistry();
}

export function useAtomOptions<Item, E = unknown>(
  source: AtomOptionsSource<Item, E>,
  config: AtomOptionsConfig = {},
): AtomOptionsResult<Item, E> {
  const keepPrevious = config.keepPrevious ?? true;

  let current: Readonly<Ref<AsyncResult.AsyncResult<AsyncOptionsPage<Item>, E>>>;
  if (isRef(source)) {
    current = source;
  } else {
    const registry = resolveRegistry(config.registry);
    const atomRef = computed(() => (typeof source === "function" ? source() : source));
    const value = shallowRef<AsyncResult.AsyncResult<AsyncOptionsPage<Item>, E>>(AsyncResult.initial(false));
    watchEffect((onCleanup) => {
      onCleanup(
        registry.subscribe(
          atomRef.value,
          (next) => {
            value.value = next;
          },
          { immediate: true },
        ),
      );
    });
    current = value;
  }

  const derived = computed(() => deriveState(current.value, keepPrevious));

  return {
    get result() {
      return current.value;
    },
    get items() {
      return derived.value.items;
    },
    get status() {
      return derived.value.status;
    },
    get waiting() {
      return derived.value.waiting;
    },
    get error() {
      return derived.value.error;
    },
    get cause() {
      return derived.value.cause;
    },
    get hasMore() {
      return derived.value.hasMore;
    },
  };
}
