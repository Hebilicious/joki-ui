import { AsyncResult, Atom, AtomRegistry } from "@effect/atom-vue";
import { render, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import * as Cause from "effect/Cause";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as ManagedRuntime from "effect/ManagedRuntime";
import * as Option from "effect/Option";
import * as TestClock from "effect/testing/TestClock";
import { effectScope } from "vue";
import {
  createToaster,
  type AsyncOptionsPage,
  type ComboboxItemData,
  type SelectItemData,
  type TriggerMenuItemData,
} from "../../src/index.js";
import {
  createJokiRuntimeContext,
  effectAction,
  effectLoader,
  effectToast,
  effectTriggerLoader,
  extractEffectCause,
  extractEffectError,
  isJokiEffectError,
  JokiEffectError,
  provideJokiLayer,
  provideJokiRuntime,
  useAtomOptions,
  useEffectAction,
  useEffectOptions,
  useEffectToast,
  useEffectTriggerLoader,
  useJokiRuntime,
  type EffectActionOptions,
  type EffectLoaderOptions,
  type EffectOptionsConfig,
  type EffectTriggerLoaderOptions,
} from "../../src/effect/index.js";
import EffectAtomOptionsFixture from "./fixtures/EffectAtomOptionsFixture.vue";
import EffectLayerScopeFixture from "./fixtures/EffectLayerScopeFixture.vue";
import EffectMenuFixture, { type ArchiveDeniedError } from "./fixtures/EffectMenuFixture.vue";
import EffectOptionsFixture, { type SearchError } from "./fixtures/EffectOptionsFixture.vue";
import EffectSelectFixture from "./fixtures/EffectSelectFixture.vue";
import EffectToastFixture from "./fixtures/EffectToastFixture.vue";
import EffectTriggerMenuFixture from "./fixtures/EffectTriggerMenuFixture.vue";
import { Greeter, GreeterRuntime } from "./fixtures/greeter.js";

const activeRuntimes: ManagedRuntime.ManagedRuntime<never, unknown>[] = [];

function trackRuntime<R, ER>(
  runtime: ManagedRuntime.ManagedRuntime<R, ER>,
): ManagedRuntime.ManagedRuntime<R, ER> {
  activeRuntimes.push(runtime as ManagedRuntime.ManagedRuntime<never, unknown>);
  return runtime;
}

afterEach(async () => {
  while (activeRuntimes.length > 0) {
    const runtime = activeRuntimes.pop();
    if (runtime !== undefined) {
      await runtime.dispose();
    }
  }
});

describe("joki-ui/effect runtime DI and error bridge", () => {
  test("provideJokiLayer injects services to descendants and runs scoped finalizers on unmount", async () => {
    let finalized = false;
    const layer = Layer.effect(
      Greeter,
      Effect.gen(function* () {
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            finalized = true;
          }),
        );
        return {
          greet: (name: string) => Effect.succeed(`Hello, ${name}!`),
        };
      }),
    );

    const view = render(EffectLayerScopeFixture, { props: { layer } });
    await userEvent.click(screen.getByRole("button", { name: "Greet" }));
    await waitFor(() => expect(screen.getByTestId("greeting").textContent).toBe("Hello, Vapor!"));
    expect(finalized).toBe(false);

    view.unmount();
    await waitFor(() => expect(finalized).toBe(true));
  });

  test("useJokiRuntime falls back to an empty runtime without setup", async () => {
    const runtime = useJokiRuntime();
    const value = await runtime.runPromise(Effect.succeed(42));
    expect(value).toBe(42);
  });

  test("typed runtime context fails fast when missing and enforces service requirements at compile time", () => {
    const expectedMessage = /No joki-ui Effect runtime provided for "Greeter"/;
    const greet = (name: string) => Effect.flatMap(Greeter, (greeter) => greeter.greet(name));
    const greeterItem = (query: string) => Effect.map(greet(query), (label) => [{ value: query, label }]);

    expect(() => useJokiRuntime(GreeterRuntime)).toThrow(expectedMessage);
    expect(() => GreeterRuntime.useRuntime()).toThrow(expectedMessage);
    expect(() => useEffectAction(greet, { runtime: GreeterRuntime })).toThrow(expectedMessage);
    expect(() => useEffectOptions(greeterItem, { runtime: GreeterRuntime })).toThrow(expectedMessage);
    expect(() => useEffectTriggerLoader(greeterItem, { runtime: GreeterRuntime })).toThrow(expectedMessage);
    expect(() => useEffectToast({ runtime: GreeterRuntime })).toThrow(expectedMessage);

    const _typeAssertions = (managed: ManagedRuntime.ManagedRuntime<Greeter, never>) => {
      // @ts-expect-error useJokiRuntime() cannot cast the default empty runtime to arbitrary services
      useJokiRuntime<Greeter>();
      // @ts-expect-error useEffectAction requires an explicit runtime or context when R is non-never
      useEffectAction(greet);
      // @ts-expect-error useEffectOptions requires an explicit runtime or context when R is non-never
      useEffectOptions(greeterItem);
      // @ts-expect-error useEffectTriggerLoader requires an explicit runtime or context when R is non-never
      useEffectTriggerLoader(greeterItem);
      const defaultToast = useEffectToast();
      // @ts-expect-error default useEffectToast runner rejects effects requiring services
      defaultToast(greet("x"), { loading: "Loading" });

      const typedRuntime: ManagedRuntime.ManagedRuntime<Greeter, never> = useJokiRuntime(GreeterRuntime);
      void typedRuntime;
      useEffectAction(greet, { runtime: GreeterRuntime });
      useEffectAction(greet, { runtime: managed });
      useEffectOptions(greeterItem, { runtime: GreeterRuntime });
      useEffectTriggerLoader(greeterItem, { runtime: GreeterRuntime });
      const greeterToast = useEffectToast({ runtime: GreeterRuntime });
      greeterToast(greet("x"), { loading: "Loading" });

      const fallibleLayer = Layer.effectDiscard(Effect.fail("init-error" as const));
      // @ts-expect-error default provideJokiLayer rejects fallible layers so ER cannot bypass untyped consumers
      provideJokiLayer(fallibleLayer);
      // @ts-expect-error default provideJokiRuntime rejects fallible runtimes so ER cannot bypass untyped consumers
      provideJokiRuntime(ManagedRuntime.make(fallibleLayer));

      const fallibleContext = createJokiRuntimeContext<Greeter, "InitError">("Fallible");
      const fallibleOptions = useEffectOptions(greeterItem, { runtime: fallibleContext });
      type AssertExact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
      const exactInitError: AssertExact<typeof fallibleOptions.error, "InitError" | null> = true;
      void exactInitError;

      const serviceFreeAction = () => Effect.void;
      const serviceFreeItems = (query: string) => Effect.succeed([{ value: query, label: query }]);
      const emptyActionOpts: EffectActionOptions = {};
      const emptyLoaderOpts: EffectLoaderOptions = {};
      const emptyTriggerOpts: EffectTriggerLoaderOptions = {};
      const emptyOptionsConfig: EffectOptionsConfig = { debounce: 100 };

      effectAction(serviceFreeAction, {});
      effectAction(serviceFreeAction, emptyActionOpts);
      effectLoader(serviceFreeItems, {});
      effectLoader(serviceFreeItems, emptyLoaderOpts);
      effectTriggerLoader(serviceFreeItems, {});
      effectTriggerLoader(serviceFreeItems, emptyTriggerOpts);
      useEffectAction(serviceFreeAction, {});
      useEffectAction(serviceFreeAction, emptyActionOpts);
      useEffectOptions(serviceFreeItems, {});
      useEffectOptions(serviceFreeItems, emptyOptionsConfig);
      useEffectTriggerLoader(serviceFreeItems, {});
      useEffectTriggerLoader(serviceFreeItems, emptyTriggerOpts);

      const greeterActionOpts: EffectActionOptions<Greeter> = { runtime: managed };
      const greeterLoaderOpts: EffectLoaderOptions<Greeter> = { runtime: managed };
      const greeterTriggerOpts: EffectTriggerLoaderOptions<Greeter> = { runtime: managed };
      const greeterConfig: EffectOptionsConfig<Greeter> = { debounce: 50, runtime: GreeterRuntime };

      effectAction(greet, greeterActionOpts);
      effectLoader(greeterItem, greeterLoaderOpts);
      effectTriggerLoader(greeterItem, greeterTriggerOpts);
      useEffectOptions(greeterItem, greeterConfig);

      // @ts-expect-error EffectActionOptions for R!=never requires runtime
      const _missingActionRuntime: EffectActionOptions<Greeter> = {};
      // @ts-expect-error EffectLoaderOptions for R!=never requires runtime
      const _missingLoaderRuntime: EffectLoaderOptions<Greeter> = {};
      // @ts-expect-error EffectTriggerLoaderOptions for R!=never requires runtime
      const _missingTriggerRuntime: EffectTriggerLoaderOptions<Greeter> = {};
      // @ts-expect-error EffectOptionsConfig for R!=never requires runtime
      const _missingOptionsRuntime: EffectOptionsConfig<Greeter> = { debounce: 50 };
      // @ts-expect-error effectAction rejects {} when R is non-never
      effectAction(greet, {});
      // @ts-expect-error effectLoader rejects {} when R is non-never
      effectLoader(greeterItem, {});
      // @ts-expect-error effectTriggerLoader rejects {} when R is non-never
      effectTriggerLoader(greeterItem, {});
      // @ts-expect-error useEffectOptions rejects {} when R is non-never
      useEffectOptions(greeterItem, {});
      void [_missingActionRuntime, _missingLoaderRuntime, _missingTriggerRuntime, _missingOptionsRuntime];
    };
    void _typeAssertions;
  });

  test("JokiEffectError preserves typed Fail<E>, Die defects, and Interrupt causes across Promise boundaries", () => {
    const typedErr = { _tag: "NotFound" as const, id: "item-9" };
    const failError = new JokiEffectError(Cause.fail(typedErr));
    expect(failError).toBeInstanceOf(Error);
    expect(isJokiEffectError(failError)).toBe(true);
    expect(failError.kind).toBe("fail");
    expect(failError.error).toEqual(typedErr);
    expect(failError.defect).toBeUndefined();
    expect(failError.isInterrupted).toBe(false);
    expect(extractEffectError(failError)).toEqual(typedErr);
    expect(
      extractEffectError(
        failError,
        (value): value is typeof typedErr =>
          typeof value === "object" && value !== null && "_tag" in value && value._tag === "NotFound",
      ),
    ).toEqual(typedErr);
    expect(
      extractEffectError(failError, (value): value is string => typeof value === "string"),
    ).toBeNull();
    expect(extractEffectCause(failError)).toBe(failError.cause);

    const dieError = new JokiEffectError<typeof typedErr>(Cause.die("unexpected crash"));
    expect(dieError.kind).toBe("die");
    expect(dieError.error).toBeUndefined();
    expect(dieError.defect).toBe("unexpected crash");
    expect(dieError.isInterrupted).toBe(false);
    expect(extractEffectError(dieError)).toBeNull();
    expect(Cause.hasDies(extractEffectCause(dieError)!)).toBe(true);

    const interruptError = new JokiEffectError<typeof typedErr>(Cause.interrupt());
    expect(interruptError.kind).toBe("interrupt");
    expect(interruptError.error).toBeUndefined();
    expect(interruptError.isInterrupted).toBe(true);
    expect(extractEffectError(interruptError)).toBeNull();

    expect(isJokiEffectError(new Error("plain"))).toBe(false);
    expect(extractEffectCause("plain")).toBeNull();
    expect(extractEffectError("plain")).toBeNull();
  });
});

describe("JokiMenu with effectAction and useEffectAction", () => {
  test("keeps item pending until Effect succeeds and closes menu on completion", async () => {
    const gate = Deferred.makeUnsafe<void>();

    render(EffectMenuFixture, {
      props: {
        handler: () => Deferred.await(gate),
      },
    });

    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    const archive = screen.getByRole("menuitem", { name: /Archive/ });
    await userEvent.click(archive);

    expect(archive.getAttribute("data-pending")).toBe("");
    expect(archive.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByTestId("pending-archive").textContent).toBe("true");

    Deferred.doneUnsafe(gate, Effect.runSyncExit(Effect.void));
    await waitFor(() => expect(screen.queryByRole("menu", { name: "Actions" })).toBeNull());
  });

  test("delivers typed error and Cause<E> to the item error state while keeping menu open", async () => {
    render(EffectMenuFixture, {
      props: {
        handler: (): Effect.Effect<void, ArchiveDeniedError> =>
          Effect.fail({ _tag: "ArchiveDenied", reason: "locked" }),
      },
    });

    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    const archive = screen.getByRole("menuitem", { name: /Archive/ });
    await userEvent.click(archive);

    await waitFor(() => expect(archive.getAttribute("data-error")).toBe(""));
    expect(screen.getByTestId("error-archive").textContent).toBe("ArchiveDenied:locked");
    expect(screen.getByTestId("has-cause-archive").textContent).toBe("yes");
    expect(screen.getByRole("menu", { name: "Actions" })).toBeTruthy();
  });

  test("closing or unmounting the menu interrupts the running Effect fiber", async () => {
    const interrupts: string[] = [];

    const view = render(EffectMenuFixture, {
      props: {
        handler: (value: string) =>
          Effect.never.pipe(
            Effect.onInterrupt(() =>
              Effect.sync(() => {
                interrupts.push(value);
              }),
            ),
          ),
      },
    });

    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    await userEvent.click(screen.getByRole("menuitem", { name: /Archive/ }));
    expect(screen.getByRole("menuitem", { name: /Archive/ }).getAttribute("data-pending")).toBe("");

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(interrupts).toEqual(["archive"]));

    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    await userEvent.click(screen.getByRole("menuitem", { name: /Delete/ }));
    expect(screen.getByRole("menuitem", { name: /Delete/ }).getAttribute("data-pending")).toBe("");

    view.unmount();
    await waitFor(() => expect(interrupts).toEqual(["archive", "delete"]));
  });

  test("standalone effectAction interrupts on AbortSignal and surfaces JokiEffectError", async () => {
    let interrupted = false;
    const handler = effectAction(() =>
      Effect.never.pipe(
        Effect.onInterrupt(() =>
          Effect.sync(() => {
            interrupted = true;
          }),
        ),
      ),
    );
    const controller = new AbortController();
    const promise = Promise.resolve(handler("save", { signal: controller.signal }));
    controller.abort();

    await expect(promise).rejects.toSatisfy(
      (err: unknown) => isJokiEffectError(err) && err.isInterrupted,
    );
    expect(interrupted).toBe(true);
  });
});

describe("JokiCombobox and JokiSelect with useEffectOptions, effectLoader, and TestClock", () => {
  test("drives debounce deterministically via TestClock and interrupts superseded fibers on query change", async () => {
    const runtime = trackRuntime(ManagedRuntime.make(TestClock.layer()));
    const started: string[] = [];
    const interrupted: string[] = [];
    const pendingGates = new Map<string, Deferred.Deferred<AsyncOptionsPage<ComboboxItemData<string>>, SearchError>>();

    render(EffectOptionsFixture, {
      props: {
        runtime,
        debounce: "10 seconds",
        load: (query: string) =>
          Effect.suspend(() => {
            started.push(query);
            const deferred = Deferred.makeUnsafe<AsyncOptionsPage<ComboboxItemData<string>>, SearchError>();
            pendingGates.set(query, deferred);
            return Deferred.await(deferred).pipe(
              Effect.onInterrupt(() =>
                Effect.sync(() => {
                  interrupted.push(query);
                }),
              ),
            );
          }),
      },
    });

    const input = screen.getByRole<HTMLInputElement>("combobox", { name: "Search packages" });
    await userEvent.click(input);
    await userEvent.type(input, "e");

    expect(screen.getByTestId("status").textContent).toBe("loading");
    await runtime.runPromise(TestClock.adjust("5 seconds"));
    expect(started).toEqual([]);

    await userEvent.type(input, "f");
    await runtime.runPromise(TestClock.adjust("5 seconds"));
    expect(started).toEqual([]);

    await runtime.runPromise(TestClock.adjust("5 seconds"));
    await waitFor(() => expect(started).toEqual(["ef"]));

    await userEvent.type(input, "f");
    await waitFor(() => expect(interrupted).toEqual(["ef"]));

    await runtime.runPromise(TestClock.adjust("10 seconds"));
    await waitFor(() => expect(started).toEqual(["ef", "eff"]));

    Deferred.doneUnsafe(
      pendingGates.get("eff")!,
      Effect.runSyncExit(Effect.succeed([{ value: "effect", label: "Effect 4" }])),
    );

    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("idle"));
    expect(screen.getByRole("option", { name: "Effect 4" })).toBeTruthy();
  });

  test("preserves Effect.sleep debounce for queries queued during setup before mount", async () => {
    const runtime = trackRuntime(ManagedRuntime.make(TestClock.layer()));
    const started: string[] = [];

    render(EffectOptionsFixture, {
      props: {
        runtime,
        debounce: "10 seconds",
        initialQuery: "premount",
        load: (query: string) =>
          Effect.sync(() => {
            started.push(query);
            return [{ value: query, label: `Loaded ${query}` }];
          }),
      },
    });

    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("loading"));
    await runtime.runPromise(TestClock.adjust("5 seconds"));
    expect(started).toEqual([]);

    await runtime.runPromise(TestClock.adjust("5 seconds"));
    await waitFor(() => expect(started).toEqual(["premount"]));
    await waitFor(() => expect(screen.getByTestId("items").textContent).toBe("Loaded premount"));
  });

  test("exposes typed error & Cause<E>, distinguishes defects, and interrupts on unmount", async () => {
    const runtime = trackRuntime(ManagedRuntime.make(TestClock.layer()));
    const interrupted: string[] = [];

    const view = render(EffectOptionsFixture, {
      props: {
        runtime,
        debounce: 0,
        load: (query: string) => {
          if (query === "fail") {
            return Effect.fail({ _tag: "SearchError", code: 503 });
          }
          if (query === "die") {
            return Effect.die("boom");
          }
          if (query === "hang") {
            return Effect.never.pipe(
              Effect.onInterrupt(() =>
                Effect.sync(() => {
                  interrupted.push(query);
                }),
              ),
            );
          }
          return Effect.succeed([]);
        },
      },
    });

    const input = screen.getByRole<HTMLInputElement>("combobox", { name: "Search packages" });
    await userEvent.click(input);
    await userEvent.type(input, "fail");
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("error"));
    expect(screen.getByTestId("error").textContent).toBe("SearchError:503");
    expect(screen.getByTestId("cause-kind").textContent?.trim()).toBe("fail");

    await userEvent.clear(input);
    await userEvent.type(input, "die");
    await waitFor(() => expect(screen.getByTestId("cause-kind").textContent?.trim()).toBe("die"));
    expect(screen.getByTestId("error").textContent).toBe("");

    await userEvent.clear(input);
    await userEvent.type(input, "hang");
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("loading"));
    view.unmount();
    await waitFor(() => expect(interrupted).toEqual(["hang"]));
  });

  test("effectLoader on JokiSelect aborts the previous Effect fiber when the query changes under TestClock", async () => {
    const runtime = trackRuntime(ManagedRuntime.make(TestClock.layer()));
    const interrupted: string[] = [];

    render(EffectSelectFixture, {
      props: {
        runtime,
        load: (query: string): Effect.Effect<readonly SelectItemData<string>[]> =>
          Effect.sleep("10 seconds").pipe(
            Effect.as([{ value: query, label: `Result: ${query}` }]),
            Effect.onInterrupt(() =>
              Effect.sync(() => {
                interrupted.push(query);
              }),
            ),
          ),
      },
    });

    await userEvent.click(screen.getByRole("button", { name: "Framework" }));
    const searchInput = screen.getByRole<HTMLInputElement>("combobox", { name: "Filter frameworks" });

    await userEvent.type(searchInput, "v");
    await runtime.runPromise(TestClock.adjust("4 seconds"));
    expect(interrupted).toEqual([]);

    await userEvent.type(searchInput, "u");
    await waitFor(() => expect(interrupted).toEqual(["v"]));

    await runtime.runPromise(TestClock.adjust("10 seconds"));
    await waitFor(() => expect(screen.getByRole("option", { name: "Result: vu" })).toBeTruthy());
  });

  test("effectLoader standalone preserves JokiEffectError on failure", async () => {
    const isRateLimited = (value: unknown): value is { readonly code: "RATE_LIMITED" } =>
      typeof value === "object" && value !== null && "code" in value && value.code === "RATE_LIMITED";
    const load = effectLoader(() => Effect.fail({ code: "RATE_LIMITED" } as const));
    const controller = new AbortController();
    await expect(load("q", { signal: controller.signal, page: 0 })).rejects.toSatisfy(
      (err: unknown) =>
        isJokiEffectError(err) &&
        err.kind === "fail" &&
        extractEffectError(err, isRateLimited)?.code === "RATE_LIMITED",
    );
  });
});

describe("JokiTriggerMenu with effectTriggerLoader and useEffectTriggerLoader", () => {
  test("loads items from an Effect and interrupts the in-flight fiber on query change or Escape", async () => {
    const interrupted: string[] = [];
    const gates = new Map<string, Deferred.Deferred<readonly TriggerMenuItemData[]>>();

    render(EffectTriggerMenuFixture, {
      props: {
        load: (query: string) =>
          Effect.suspend(() => {
            const deferred = Deferred.makeUnsafe<readonly TriggerMenuItemData[]>();
            gates.set(query, deferred);
            return Deferred.await(deferred).pipe(
              Effect.onInterrupt(() =>
                Effect.sync(() => {
                  interrupted.push(query);
                }),
              ),
            );
          }),
      },
    });

    const composer = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Composer" });
    await userEvent.click(composer);
    await userEvent.type(composer, "@a");
    await waitFor(() => expect(gates.has("a")).toBe(true));

    await userEvent.type(composer, "d");
    await waitFor(() => expect(interrupted).toContain("a"));
    await waitFor(() => expect(gates.has("ad")).toBe(true));

    Deferred.doneUnsafe(
      gates.get("ad")!,
      Effect.runSyncExit(Effect.succeed([{ value: "ada", label: "Ada Lovelace" }])),
    );

    await waitFor(() => expect(screen.getByRole("option", { name: "Ada Lovelace" })).toBeTruthy());

    await userEvent.type(composer, "x");
    await waitFor(() => expect(gates.has("adx")).toBe(true));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(interrupted).toContain("adx"));
  });

  test("standalone effectTriggerLoader aborts fiber on signal", async () => {
    let interrupted = false;
    const loader = effectTriggerLoader(() =>
      Effect.never.pipe(
        Effect.onInterrupt(() =>
          Effect.sync(() => {
            interrupted = true;
          }),
        ),
      ),
    );
    const controller = new AbortController();
    const result = Promise.resolve(loader("q", { signal: controller.signal }));
    controller.abort();
    await expect(result).rejects.toSatisfy(
      (err: unknown) => isJokiEffectError(err) && err.isInterrupted,
    );
    expect(interrupted).toBe(true);
  });
});

describe("JokiToast with effectToast and useEffectToast", () => {
  test("transitions loading to typed success and typed error with full Cause<E>", async () => {
    const toaster = createToaster({ duration: Infinity });
    let capturedCause: Cause.Cause<{ readonly code: string }> | null = null;

    const successId = effectToast(
      Effect.succeed({ count: 3 }),
      {
        loading: "Uploading...",
        success: (value) => `Uploaded ${value.count} files`,
        error: () => "Unexpected",
      },
      { toaster },
    );

    await waitFor(() => {
      const item = toaster.toasts().find((t) => t.id === successId);
      expect(item?.type).toBe("success");
      expect(item?.title).toBe("Uploaded 3 files");
    });

    const errorId = effectToast(
      Effect.fail({ code: "QUOTA_EXCEEDED" }),
      {
        loading: "Saving...",
        error: (err, cause) => {
          capturedCause = cause;
          return `Error: ${err.code}`;
        },
      },
      { toaster },
    );

    await waitFor(() => {
      const item = toaster.toasts().find((t) => t.id === errorId);
      expect(item?.type).toBe("error");
      expect(item?.title).toBe("Error: QUOTA_EXCEEDED");
    });
    expect(capturedCause).not.toBeNull();
    expect(Cause.hasFails(capturedCause!)).toBe(true);

    const defectId = effectToast(
      Effect.die("kaboom"),
      {
        loading: "Computing...",
        defect: (defect) => `Defect: ${String(defect)}`,
      },
      { toaster },
    );

    await waitFor(() => {
      const item = toaster.toasts().find((t) => t.id === defectId);
      expect(item?.type).toBe("error");
      expect(item?.title).toBe("Defect: kaboom");
    });

    let interruptCauseSeen = false;
    const interruptId = effectToast(
      Effect.interrupt,
      {
        loading: "Working...",
        interrupt: (cause) => {
          interruptCauseSeen = Cause.hasInterruptsOnly(cause);
          return "Cancelled";
        },
      },
      { toaster },
    );

    await waitFor(() => {
      const item = toaster.toasts().find((t) => t.id === interruptId);
      expect(item?.type).toBe("default");
      expect(item?.title).toBe("Cancelled");
    });
    expect(interruptCauseSeen).toBe(true);
  });

  test("handles synchronous subscriber dismissal and replacement on reused toast ids without leaking fibers", async () => {
    const toaster = createToaster({ duration: Infinity });
    let startedAfterSyncDismiss = false;

    const stop = toaster.subscribe(() => {
      for (const item of toaster.toasts()) {
        if (item.title === "Auto-dismissed") {
          toaster.dismiss(item.id);
        }
      }
    });

    const syncId = effectToast(
      Effect.sync(() => {
        startedAfterSyncDismiss = true;
      }).pipe(Effect.andThen(Effect.never)),
      { loading: "Auto-dismissed", success: "Should not run" },
      { toaster },
    );
    stop();

    expect(toaster.toasts().some((t) => t.id === syncId)).toBe(false);
    expect(startedAfterSyncDismiss).toBe(false);

    let detachedStarted = false;
    const stopDetached = toaster.subscribe(() => {
      for (const item of toaster.toasts()) {
        if (item.title === "Auto-dismissed detached") {
          toaster.dismiss(item.id);
        }
      }
    });
    effectToast(
      Effect.sync(() => {
        detachedStarted = true;
      }),
      { loading: "Auto-dismissed detached", success: "Done" },
      { toaster, interruptOnDismiss: false },
    );
    stopDetached();
    await waitFor(() => expect(detachedStarted).toBe(true));

    let reentrantOldStarted = false;
    let reentrantNewInterrupted = false;
    const reentrantGate = Deferred.makeUnsafe<string>();
    let triggeredReentrant = false;
    const stopReentrant = toaster.subscribe(() => {
      if (triggeredReentrant) return;
      if (toaster.toasts().some((t) => t.id === "reentrant-job" && t.title === "First")) {
        triggeredReentrant = true;
        effectToast(
          Deferred.await(reentrantGate).pipe(
            Effect.onInterrupt(() =>
              Effect.sync(() => {
                reentrantNewInterrupted = true;
              }),
            ),
          ),
          { loading: "Replacement", success: (v) => `Replaced: ${v}` },
          { toaster, id: "reentrant-job" },
        );
      }
    });
    effectToast(
      Effect.sync(() => {
        reentrantOldStarted = true;
      }).pipe(Effect.andThen(Effect.never)),
      { loading: "First", success: "First done" },
      { toaster, id: "reentrant-job" },
    );
    stopReentrant();

    expect(reentrantOldStarted).toBe(false);
    expect(reentrantNewInterrupted).toBe(false);
    Deferred.doneUnsafe(reentrantGate, Effect.runSyncExit(Effect.succeed("winner")));
    await waitFor(() => {
      const item = toaster.toasts().find((t) => t.id === "reentrant-job");
      expect(item?.type).toBe("success");
      expect(item?.title).toBe("Replaced: winner");
    });
    expect(reentrantNewInterrupted).toBe(false);

    const onInterruptGate = Deferred.makeUnsafe<string>();
    let thirdInterrupted = false;
    let middleStarted = false;
    effectToast(
      Effect.never.pipe(
        Effect.onInterrupt(() =>
          Effect.sync(() => {
            effectToast(
              Deferred.await(onInterruptGate).pipe(
                Effect.onInterrupt(() =>
                  Effect.sync(() => {
                    thirdInterrupted = true;
                  }),
                ),
              ),
              { loading: "Third", success: (value) => `Third: ${value}` },
              { toaster, id: "interrupt-reentrant-job" },
            );
          }),
        ),
      ),
      { loading: "First", success: "First done" },
      { toaster, id: "interrupt-reentrant-job" },
    );

    effectToast(
      Effect.sync(() => {
        middleStarted = true;
      }).pipe(Effect.andThen(Effect.never)),
      { loading: "Middle", success: "Middle done" },
      { toaster, id: "interrupt-reentrant-job" },
    );

    await waitFor(() => {
      const item = toaster.toasts().find((t) => t.id === "interrupt-reentrant-job");
      expect(item?.title).toBe("Third");
    });
    expect(middleStarted).toBe(false);
    expect(thirdInterrupted).toBe(false);

    Deferred.doneUnsafe(onInterruptGate, Effect.runSyncExit(Effect.succeed("safe")));
    await waitFor(() => {
      const item = toaster.toasts().find((t) => t.id === "interrupt-reentrant-job");
      expect(item?.type).toBe("success");
      expect(item?.title).toBe("Third: safe");
    });
    expect(thirdInterrupted).toBe(false);

    const chainedGate = Deferred.makeUnsafe<string>();
    effectToast(
      Effect.succeed("step-1"),
      {
        loading: "Step 1",
        success: (value) => {
          effectToast(
            Deferred.await(chainedGate),
            { loading: "Step 2", success: (next) => `Chained: ${next}` },
            { toaster, id: "chained-job" },
          );
          return `Ignored: ${value}`;
        },
      },
      { toaster, id: "chained-job" },
    );

    await waitFor(() => {
      const item = toaster.toasts().find((t) => t.id === "chained-job");
      expect(item?.type).toBe("loading");
      expect(item?.title).toBe("Step 2");
    });

    Deferred.doneUnsafe(chainedGate, Effect.runSyncExit(Effect.succeed("done")));
    await waitFor(() => {
      const item = toaster.toasts().find((t) => t.id === "chained-job");
      expect(item?.type).toBe("success");
      expect(item?.title).toBe("Chained: done");
    });

    let firstInterrupted = false;
    const secondGate = Deferred.makeUnsafe<string>();
    effectToast(
      Effect.never.pipe(
        Effect.onInterrupt(() =>
          Effect.sync(() => {
            firstInterrupted = true;
          }),
        ),
      ),
      { loading: "First", success: "First done" },
      { toaster, id: "shared-job" },
    );

    effectToast(
      Deferred.await(secondGate),
      { loading: "Second", success: (value) => `Second: ${value}` },
      { toaster, id: "shared-job" },
    );

    await waitFor(() => expect(firstInterrupted).toBe(true));
    Deferred.doneUnsafe(secondGate, Effect.runSyncExit(Effect.succeed("ok")));
    await waitFor(() => {
      const item = toaster.toasts().find((t) => t.id === "shared-job");
      expect(item?.type).toBe("success");
      expect(item?.title).toBe("Second: ok");
    });
  });

  test("dismissing a loading toast interrupts the running Effect fiber unless canceled or disabled", async () => {
    const toaster = createToaster({ duration: Infinity });
    let interruptedCount = 0;

    render(EffectToastFixture, {
      props: {
        toaster,
        createEffect: () =>
          Effect.never.pipe(
            Effect.onInterrupt(() =>
              Effect.sync(() => {
                interruptedCount += 1;
              }),
            ),
          ),
        messages: {
          loading: "Syncing...",
          success: (value: string) => `Done: ${value}`,
          error: (err: { readonly code: string }) => `Err: ${err.code}`,
        },
      },
    });

    await userEvent.click(screen.getByRole("button", { name: "Run toast" }));
    await waitFor(() => expect(within(screen.getByRole("list")).getByText("Syncing...")).toBeTruthy());

    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(interruptedCount).toBe(1));
    await waitFor(() => expect(toaster.toasts()).toHaveLength(0));

    const gate = Deferred.makeUnsafe<string>();
    let canceledInterrupt = false;
    const guardedId = effectToast(
      Deferred.await(gate).pipe(
        Effect.onInterrupt(() =>
          Effect.sync(() => {
            canceledInterrupt = true;
          }),
        ),
      ),
      {
        loading: "Guarded...",
        success: (value) => `Settled: ${value}`,
      },
      {
        toaster,
        onDismiss: (details) => {
          details.cancel();
        },
      },
    );

    toaster.dismiss(guardedId);
    expect(canceledInterrupt).toBe(false);
    expect(toaster.toasts().some((t) => t.id === guardedId)).toBe(true);

    Deferred.doneUnsafe(gate, Effect.runSyncExit(Effect.succeed("ok")));
    await waitFor(() => {
      const item = toaster.toasts().find((t) => t.id === guardedId);
      expect(item?.type).toBe("success");
      expect(item?.title).toBe("Settled: ok");
    });

    let keptAliveInterrupted = false;
    const keepAliveGate = Deferred.makeUnsafe<string>();
    let finishedAfterDismiss = false;
    const detachedId = effectToast(
      Deferred.await(keepAliveGate).pipe(
        Effect.tap(() =>
          Effect.sync(() => {
            finishedAfterDismiss = true;
          }),
        ),
        Effect.onInterrupt(() =>
          Effect.sync(() => {
            keptAliveInterrupted = true;
          }),
        ),
      ),
      {
        loading: "Detached...",
        success: "Done",
      },
      { toaster, interruptOnDismiss: false },
    );

    toaster.dismiss(detachedId);
    expect(keptAliveInterrupted).toBe(false);
    Deferred.doneUnsafe(keepAliveGate, Effect.runSyncExit(Effect.succeed("done")));
    await waitFor(() => expect(finishedAfterDismiss).toBe(true));
    expect(keptAliveInterrupted).toBe(false);
  });
});

describe("@effect/atom-vue bridge with useAtomOptions", () => {
  test("bridges Atom<AsyncResult<AsyncOptionsPage<Item>, E>> across initial, waiting, success, failure, and reactive atom switching", async () => {
    const registry = AtomRegistry.make();
    const initialAtom = Atom.make<AsyncResult.AsyncResult<AsyncOptionsPage<ComboboxItemData<string>>, string>>(
      AsyncResult.initial(false),
    );
    const secondAtom = Atom.make<AsyncResult.AsyncResult<AsyncOptionsPage<ComboboxItemData<string>>, string>>(
      AsyncResult.success([{ value: "s1", label: "Second Result" }]),
    );

    const view = render(EffectAtomOptionsFixture, {
      props: {
        registry,
        getAtom: (query: string) => (query === "initial" ? initialAtom : secondAtom),
      },
    });

    expect(screen.getByTestId("atom-status").textContent).toBe("idle");
    expect(screen.getByTestId("atom-items").textContent).toBe("");

    registry.set(initialAtom, AsyncResult.initial(true));
    await waitFor(() => expect(screen.getByTestId("atom-status").textContent).toBe("loading"));
    expect(screen.getByTestId("atom-waiting").textContent).toBe("true");

    const firstSuccess = AsyncResult.success<AsyncOptionsPage<ComboboxItemData<string>>, string>({
      items: [
        { value: "a", label: "Alpha" },
        { value: "b", label: "Beta" },
      ],
      hasMore: true,
    });
    registry.set(initialAtom, firstSuccess);

    await waitFor(() => expect(screen.getByTestId("atom-status").textContent).toBe("idle"));
    expect(screen.getByTestId("atom-items").textContent).toBe("Alpha,Beta");
    expect(screen.getByTestId("atom-has-more").textContent).toBe("true");

    registry.set(initialAtom, AsyncResult.waiting(firstSuccess));
    await waitFor(() => expect(screen.getByTestId("atom-status").textContent).toBe("loading"));
    expect(screen.getByTestId("atom-items").textContent).toBe("Alpha,Beta");

    registry.set(
      initialAtom,
      AsyncResult.fail("network-timeout", {
        previousSuccess: Option.some(firstSuccess),
      }),
    );
    await waitFor(() => expect(screen.getByTestId("atom-status").textContent).toBe("error"));
    expect(screen.getByTestId("atom-error").textContent).toBe("network-timeout");
    expect(screen.getByTestId("atom-items").textContent).toBe("Alpha,Beta");

    await userEvent.click(screen.getByRole("button", { name: "Switch query" }));
    await waitFor(() => expect(screen.getByTestId("atom-items").textContent).toBe("Second Result"));
    expect(screen.getByTestId("atom-status").textContent).toBe("idle");
    expect(screen.getByTestId("atom-error").textContent).toBe("");

    view.unmount();
    registry.dispose();
  });

  test("supports keepPrevious: false, explicit registry, and useAtomValue refs", async () => {
    const registry = AtomRegistry.make();
    const atom = Atom.make<AsyncResult.AsyncResult<AsyncOptionsPage<ComboboxItemData<string>>, string>>(
      AsyncResult.fail("offline", {
        previousSuccess: Option.some(
          AsyncResult.success<AsyncOptionsPage<ComboboxItemData<string>>, string>([
            { value: "cached", label: "Cached" },
          ]),
        ),
      }),
    );

    const scope = effectScope();
    scope.run(() => {
      const fromRegistry = useAtomOptions(atom, { registry, keepPrevious: false });
      expect(fromRegistry.status).toBe("error");
      expect(fromRegistry.error).toBe("offline");
      expect(fromRegistry.items).toEqual([]);
      expect(Cause.isCause(fromRegistry.cause)).toBe(true);
    });

    scope.stop();

    const atomForRef = Atom.make<AsyncResult.AsyncResult<AsyncOptionsPage<ComboboxItemData<string>>, string>>(
      AsyncResult.success([{ value: "v", label: "Vue Atom" }]),
    );
    const view = render(EffectAtomOptionsFixture, {
      props: {
        registry,
        viaRef: true,
        getAtom: () => atomForRef,
      },
    });
    await waitFor(() => expect(screen.getByTestId("atom-items").textContent).toBe("Vue Atom"));
    view.unmount();
    registry.dispose();
  });
});
