import { useActorRef, useSelector } from "@xstate/vue";
import * as Cause from "effect/Cause";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import * as Result from "effect/Result";
import { onMounted } from "vue";
import { createCallbackLogic, setup, types } from "xstate";
import type { ComboboxStatus } from "../combobox/combobox-context.js";
import type {
  AsyncOptionsContext,
  AsyncOptionsLoader,
  AsyncOptionsPage,
} from "../combobox/use-async-options.js";
import { runEffectWithSignal } from "./error.js";
import { normalizeOptionsPage } from "./normalize-page.js";
import { getDefaultRuntime, resolveRuntime } from "./runtime.js";

export type EffectOptionsLoader<Item, E = unknown, R = never> = (
  query: string,
  context: AsyncOptionsContext,
) => Effect.Effect<AsyncOptionsPage<Item>, E, R>;

export interface EffectLoaderOptions<R = never, ER = never> {
  readonly runtime?: ManagedRuntime.ManagedRuntime<R, ER> | undefined;
}

export interface EffectOptionsConfig<R = never, ER = never> {
  readonly debounce?: Duration.Input | undefined;
  readonly immediate?: boolean | undefined;
  readonly minLength?: number | undefined;
  readonly runtime?: ManagedRuntime.ManagedRuntime<R, ER> | undefined;
}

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

export function effectLoader<Item, E>(load: EffectOptionsLoader<Item, E, never>): AsyncOptionsLoader<Item>;
export function effectLoader<Item, E, R, ER>(
  load: EffectOptionsLoader<Item, E, R>,
  options: { readonly runtime: ManagedRuntime.ManagedRuntime<R, ER> },
): AsyncOptionsLoader<Item>;
export function effectLoader<Item, E, R = never, ER = never>(
  load: EffectOptionsLoader<Item, E, R>,
  options?: EffectLoaderOptions<R, ER>,
): AsyncOptionsLoader<Item> {
  const runtime = (options?.runtime ?? getDefaultRuntime()) as ManagedRuntime.ManagedRuntime<R, ER>;
  return (query, context) =>
    runEffectWithSignal(
      runtime,
      Effect.suspend(() => load(query, context)),
      context.signal,
    );
}

interface MachineInput {
  readonly run: (
    query: string,
    page: number,
    debounced: boolean,
    signal: AbortSignal,
  ) => Promise<Exit.Exit<AsyncOptionsPage<unknown>, unknown>>;
  readonly minLength: number;
}

interface MachineContext {
  readonly input: MachineInput;
  readonly query: string;
  readonly loadedQuery: string | null;
  readonly items: readonly unknown[];
  readonly cause: Cause.Cause<unknown> | null;
  readonly hasMore: boolean;
  readonly page: number;
  readonly requestedPage: number;
  readonly debounced: boolean;
}

type MachineEvent =
  | { readonly type: "SET_QUERY"; readonly query: string }
  | { readonly type: "RELOAD" }
  | { readonly type: "LOAD_MORE" }
  | { readonly type: "CANCEL" }
  | { readonly type: "LOADED"; readonly result: AsyncOptionsPage<unknown>; readonly page: number }
  | { readonly type: "FAILED"; readonly cause: Cause.Cause<unknown> };

type Payload<Type extends MachineEvent["type"]> = Omit<Extract<MachineEvent, { type: Type }>, "type">;

interface RunLoadInput {
  readonly run: MachineInput["run"];
  readonly query: string;
  readonly page: number;
  readonly debounced: boolean;
}

const runLoadActor = createCallbackLogic<{ type: never }, RunLoadInput>(({ input, sendBack }) => {
  const controller = new AbortController();

  void input.run(input.query, input.page, input.debounced, controller.signal).then((exit) => {
    if (controller.signal.aborted) return;
    if (Exit.isSuccess(exit)) {
      sendBack({ type: "LOADED", result: exit.value, page: input.page });
    } else {
      sendBack({ type: "FAILED", cause: exit.cause });
    }
  });

  return () => {
    controller.abort();
  };
});

function isTooShort(query: string, minLength: number): boolean {
  return query.trim().length < minLength;
}

function resetShortQuery(context: MachineContext, query: string): MachineContext {
  return {
    ...context,
    query,
    loadedQuery: null,
    items: [],
    cause: null,
    hasMore: false,
    page: 0,
    requestedPage: 0,
    debounced: false,
  };
}

function handleSetQuery(context: MachineContext, query: string, activeLoading: boolean) {
  if (query === context.query && activeLoading) return {};
  if (isTooShort(query, context.input.minLength)) {
    return { target: "idle" as const, context: resetShortQuery(context, query) };
  }
  return {
    target: "loading" as const,
    reenter: true,
    context: { ...context, query, cause: null, requestedPage: 0, debounced: true },
  };
}

function handleReload(context: MachineContext) {
  if (isTooShort(context.query, context.input.minLength)) {
    return { target: "idle" as const, context: resetShortQuery(context, context.query) };
  }
  return {
    target: "loading" as const,
    reenter: true,
    context: { ...context, cause: null, requestedPage: 0, debounced: false },
  };
}

function handleLoadMore(context: MachineContext, nextPage: number) {
  if (
    !context.hasMore ||
    context.loadedQuery !== context.query ||
    isTooShort(context.query, context.input.minLength)
  ) {
    return {};
  }
  return {
    target: "loading" as const,
    context: { ...context, cause: null, requestedPage: nextPage, debounced: false },
  };
}

const effectOptionsMachine = setup({
  schemas: {
    input: types<MachineInput>(),
    context: types<MachineContext>(),
    events: {
      SET_QUERY: types<Payload<"SET_QUERY">>(),
      RELOAD: types<Payload<"RELOAD">>(),
      LOAD_MORE: types<Payload<"LOAD_MORE">>(),
      CANCEL: types<Payload<"CANCEL">>(),
      LOADED: types<Payload<"LOADED">>(),
      FAILED: types<Payload<"FAILED">>(),
    },
  },
  actors: {
    runLoad: runLoadActor,
  },
}).createMachine({
  id: "jokiEffectOptions" as const,
  initial: "idle",
  context: ({ input }) => ({
    input,
    query: "",
    loadedQuery: null,
    items: [],
    cause: null,
    hasMore: false,
    page: 0,
    requestedPage: 0,
    debounced: false,
  }),
  states: {
    idle: {
      on: {
        SET_QUERY: ({ context, event }) => handleSetQuery(context, event.query, false),
        RELOAD: ({ context }) => handleReload(context),
        LOAD_MORE: ({ context }) => handleLoadMore(context, context.page + 1),
      },
    },
    loading: {
      invoke: {
        src: "runLoad",
        input: ({ context }) => ({
          run: context.input.run,
          query: context.query,
          page: context.requestedPage,
          debounced: context.debounced,
        }),
      },
      on: {
        SET_QUERY: ({ context, event }) => handleSetQuery(context, event.query, true),
        RELOAD: ({ context }) => handleReload(context),
        CANCEL: { target: "idle" },
        LOADED: ({ context, event }) => {
          const { items, hasMore } = normalizeOptionsPage(event.result);
          return {
            target: "idle",
            context: {
              ...context,
              loadedQuery: context.query,
              items: event.page === 0 ? items : [...context.items, ...items],
              hasMore,
              page: event.page,
              cause: null,
            },
          };
        },
        FAILED: ({ context, event }) => ({
          target: "error",
          context: { ...context, cause: event.cause },
        }),
      },
    },
    error: {
      on: {
        SET_QUERY: ({ context, event }) => handleSetQuery(context, event.query, false),
        RELOAD: ({ context }) => handleReload(context),
        LOAD_MORE: ({ context }) => handleLoadMore(context, context.requestedPage),
        CANCEL: { target: "idle" },
      },
    },
  },
});

function toNonNegativeDuration(input: Duration.Input): Duration.Duration {
  const duration = Duration.fromInputUnsafe(input);
  return Duration.isGreaterThan(duration, Duration.zero) ? duration : Duration.zero;
}

export function useEffectOptions<Item, E = unknown, R = never, ER = never>(
  load: EffectOptionsLoader<Item, E, R>,
  config: EffectOptionsConfig<R, ER> = {},
): EffectOptionsResult<Item, E | ER> {
  const debounce = toNonNegativeDuration(config.debounce ?? 200);
  const hasDebounce = Duration.isGreaterThan(debounce, Duration.zero);
  const minLength = config.minLength ?? 0;
  const immediate = config.immediate ?? false;
  const runtime = resolveRuntime(config.runtime);

  const actor = useActorRef(effectOptionsMachine, {
    input: {
      run: (query, page, debounced, signal) => {
        const loadEffect = Effect.suspend(() => load(query, { signal, page }));
        const program = debounced && hasDebounce ? Effect.sleep(debounce).pipe(Effect.andThen(loadEffect)) : loadEffect;
        return runtime.runPromiseExit(program, { signal });
      },
      minLength,
    },
  });

  if (immediate && !isTooShort("", minLength)) {
    onMounted(() => {
      actor.send({ type: "RELOAD" });
    });
  }

  const items = useSelector(actor, (snapshot) => snapshot.context.items as readonly Item[]);
  const cause = useSelector(actor, (snapshot) => snapshot.context.cause as Cause.Cause<E | ER> | null);
  const error = useSelector<typeof actor, E | ER | null>(actor, (snapshot) => {
    const currentCause = snapshot.context.cause as Cause.Cause<E | ER> | null;
    if (currentCause === null) return null;
    const found = Cause.findError(currentCause);
    return Result.isSuccess(found) ? found.success : null;
  });
  const hasMore = useSelector(actor, (snapshot) => snapshot.context.hasMore);
  const status = useSelector<typeof actor, ComboboxStatus>(actor, (snapshot) => {
    if (snapshot.matches("loading")) return "loading";
    if (snapshot.matches("error")) return "error";
    return "idle";
  });

  return {
    get items() {
      return items.value;
    },
    get status() {
      return status.value;
    },
    get error() {
      return error.value;
    },
    get cause() {
      return cause.value;
    },
    get hasMore() {
      return hasMore.value;
    },
    setQuery(next: string): void {
      actor.send({ type: "SET_QUERY", query: next });
    },
    reload(): void {
      actor.send({ type: "RELOAD" });
    },
    loadMore(): void {
      actor.send({ type: "LOAD_MORE" });
    },
    cancel(): void {
      actor.send({ type: "CANCEL" });
    },
  };
}
