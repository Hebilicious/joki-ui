import { cleanup, render, screen, waitFor } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as ManagedRuntime from "effect/ManagedRuntime";
import * as TestClock from "effect/testing/TestClock";
import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { nextTick } from "vue";
import type { AsyncOptionsContext, AsyncOptionsPage, JokiComboboxItem } from "../../src/index.js";
import { effectOptionsModel } from "./effect-options.model.js";
import EffectOptionsFixture, { type SearchError } from "./fixtures/EffectOptionsFixture.vue";

interface PendingRun {
  readonly query: string;
  readonly page: number;
  readonly deferred: Deferred.Deferred<AsyncOptionsPage<JokiComboboxItem<string>>, SearchError>;
}

interface OptionsObservation {
  readonly status: string;
  readonly items: readonly string[];
  readonly hasMore: boolean;
  readonly error: string;
}

function createEffectOptionsSut() {
  return createSut(effectOptionsModel, {
    create: () => {
      const runtime = ManagedRuntime.make(TestClock.layer());
      let activeRun: PendingRun | null = null;
      const staleRuns: PendingRun[] = [];
      let interrupts = 0;

      const view = render(EffectOptionsFixture, {
        props: {
          runtime,
          debounce: "10 seconds",
          load: (query: string, { page }: AsyncOptionsContext) =>
            Effect.suspend(() => {
              const run: PendingRun = {
                query,
                page,
                deferred: Deferred.makeUnsafe<AsyncOptionsPage<JokiComboboxItem<string>>, SearchError>(),
              };
              activeRun = run;
              return Deferred.await(run.deferred).pipe(
                Effect.onInterrupt(() =>
                  Effect.sync(() => {
                    interrupts += 1;
                    if (activeRun === run) activeRun = null;
                    staleRuns.push(run);
                  }),
                ),
              );
            }),
        },
      });

      const input = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Search packages" });
      const flushMicrotasks = async () => {
        await Promise.resolve();
        await Promise.resolve();
        await nextTick();
      };

      const setQuery = async (value: string) => {
        const el = input();
        if (el.value === value) return;
        const previousRun = activeRun;
        const beforeInterrupts = interrupts;
        await userEvent.click(el);
        await userEvent.clear(el);
        await userEvent.type(el, value);
        if (previousRun !== null) {
          await waitFor(() => {
            expect(activeRun).not.toBe(previousRun);
            expect(interrupts).toBe(beforeInterrupts + 1);
          });
        }
        await flushMicrotasks();
      };

      return {
        events: {
          QUERY_A: async () => {
            await setQuery("a");
          },
          QUERY_B: async () => {
            await setQuery("b");
          },
          ADVANCE_DEBOUNCE: async () => {
            await runtime.runPromise(TestClock.adjust("10 seconds"));
            await waitFor(() => expect(activeRun).not.toBeNull());
            await flushMicrotasks();
          },
          RESOLVE_ACTIVE: async () => {
            await waitFor(() => expect(activeRun).not.toBeNull());
            const run = activeRun!;
            activeRun = null;
            const label = `${run.query}:p${run.page}`;
            Deferred.doneUnsafe(
              run.deferred,
              Effect.runSyncExit(
                Effect.succeed<AsyncOptionsPage<JokiComboboxItem<string>>>({
                  items: [{ value: label, label }],
                  hasMore: run.page === 0,
                }),
              ),
            );
            await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("idle"));
          },
          FAIL_ACTIVE: async () => {
            await waitFor(() => expect(activeRun).not.toBeNull());
            const run = activeRun!;
            activeRun = null;
            Deferred.doneUnsafe(
              run.deferred,
              Effect.runSyncExit(Effect.fail<SearchError>({ _tag: "SearchError", code: 503 })),
            );
            await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("error"));
          },
          RESOLVE_STALE: async () => {
            const stale = staleRuns.shift();
            if (stale === undefined) return;
            Deferred.doneUnsafe(
              stale.deferred,
              Effect.runSyncExit(Effect.succeed([{ value: "stale", label: "STALE" }])),
            );
            await flushMicrotasks();
          },
          LOAD_MORE: async () => {
            await userEvent.click(screen.getByRole("button", { name: "Load more" }));
            await flushMicrotasks();
          },
          RELOAD: async () => {
            const previousRun = activeRun;
            const beforeInterrupts = interrupts;
            await userEvent.click(screen.getByRole("button", { name: "Reload" }));
            await waitFor(() => expect(activeRun).not.toBeNull());
            if (previousRun !== null) {
              await waitFor(() => {
                expect(activeRun).not.toBe(previousRun);
                expect(interrupts).toBe(beforeInterrupts + 1);
              });
            }
            await flushMicrotasks();
          },
          CANCEL: async () => {
            const previousRun = activeRun;
            const beforeInterrupts = interrupts;
            await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
            if (previousRun !== null) {
              await waitFor(() => {
                expect(activeRun).toBeNull();
                expect(interrupts).toBe(beforeInterrupts + 1);
              });
            }
            await flushMicrotasks();
          },
        },
        read: (): OptionsObservation => ({
          status: screen.getByTestId("status").textContent ?? "",
          items: (screen.getByTestId("items").textContent ?? "").split(",").filter(Boolean),
          hasMore: screen.getByTestId("has-more").textContent === "true",
          error: screen.getByTestId("error").textContent ?? "",
        }),
        dispose: async () => {
          view.unmount();
          await runtime.dispose();
          cleanup();
        },
      };
    },
    projectModel: (snapshot): OptionsObservation => ({
      status:
        snapshot.matches("debouncing") || snapshot.matches("fetching")
          ? "loading"
          : snapshot.matches("error")
            ? "error"
            : "idle",
      items: snapshot.context.items,
      hasMore: snapshot.context.hasMore,
      error: snapshot.context.errorCode === null ? "" : `SearchError:${snapshot.context.errorCode}`,
    }),
  });
}

describe("useEffectOptions model-based tests", () => {
  test("covers debounce, query replacement, cancellation, pagination failure/retry, and late settlement", async () => {
    const { coverage } = await testPaths(effectOptionsModel, {
      cover: {
        requirements: {
          "query debounces, resolves page 0, fails page 1, retries page 1 to completion": [
            ({ event }) => event.type === "QUERY_A",
            ({ event }) => event.type === "ADVANCE_DEBOUNCE",
            ({ event }) => event.type === "RESOLVE_ACTIVE",
            ({ event }) => event.type === "LOAD_MORE",
            ({ event }) => event.type === "FAIL_ACTIVE",
            ({ event }) => event.type === "LOAD_MORE",
            ({ event }) => event.type === "RESOLVE_ACTIVE",
          ],
          "query replacement interrupts active fiber and suppresses late stale settlement": [
            ({ event }) => event.type === "QUERY_A",
            ({ event }) => event.type === "ADVANCE_DEBOUNCE",
            ({ event }) => event.type === "QUERY_B",
            ({ event }) => event.type === "RESOLVE_STALE",
            ({ event }) => event.type === "ADVANCE_DEBOUNCE",
            ({ event }) => event.type === "RESOLVE_ACTIVE",
          ],
          "cancel interrupts active fetch and reload restarts immediately without debounce": [
            ({ event }) => event.type === "QUERY_A",
            ({ event }) => event.type === "ADVANCE_DEBOUNCE",
            ({ event }) => event.type === "CANCEL",
            ({ event }) => event.type === "RESOLVE_STALE",
            ({ event }) => event.type === "RELOAD",
            ({ event }) => event.type === "RESOLVE_ACTIVE",
          ],
        },
      },
      sut: createEffectOptionsSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of queries, TestClock debounce, loadMore, reload, cancel, errors, and stale settlements match the model", async () => {
    const { coverage } = await propertyTest(effectOptionsModel, {
      seed: 2029,
      numRuns: 10,
      maxCommands: 8,
      events: {
        QUERY_A: { generate: fc.constant({}), offModel: "unsendable" },
        QUERY_B: { generate: fc.constant({}), offModel: "unsendable" },
        ADVANCE_DEBOUNCE: { generate: fc.constant({}), offModel: "unsendable" },
        RESOLVE_ACTIVE: { generate: fc.constant({}), offModel: "unsendable" },
        FAIL_ACTIVE: { generate: fc.constant({}), offModel: "unsendable" },
        RESOLVE_STALE: { generate: fc.constant({}), offModel: "ignored" },
        LOAD_MORE: { generate: fc.constant({}), offModel: "ignored" },
        RELOAD: { generate: fc.constant({}), offModel: "unsendable" },
        CANCEL: { generate: fc.constant({}), offModel: "ignored" },
      },
      sut: createEffectOptionsSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
