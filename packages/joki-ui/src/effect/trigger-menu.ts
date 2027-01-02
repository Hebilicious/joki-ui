import * as Effect from "effect/Effect";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import type {
  TriggerMenuItemData,
  TriggerItemsLoader,
} from "../trigger-menu/trigger-context.js";
import { runEffectWithSignal } from "./error.js";
import { getDefaultRuntime, resolveRuntime, type JokiRuntimeSource } from "./runtime.js";

export type EffectTriggerItemsLoader<
  Item extends TriggerMenuItemData = TriggerMenuItemData,
  E = unknown,
  R = never,
> = (query: string, context: { readonly signal: AbortSignal }) => Effect.Effect<readonly Item[], E, R>;

export type EffectTriggerLoaderOptions<R = never, ER = never> = [R] extends [never]
  ? { readonly runtime?: ManagedRuntime.ManagedRuntime<never, ER> | undefined }
  : { readonly runtime: ManagedRuntime.ManagedRuntime<R, ER> };

function createTriggerLoader<Item extends TriggerMenuItemData, E, R, ER>(
  runtime: ManagedRuntime.ManagedRuntime<R, ER>,
  load: EffectTriggerItemsLoader<Item, E, R>,
): TriggerItemsLoader<Item> {
  return (query, context) =>
    runEffectWithSignal(
      runtime,
      Effect.suspend(() => load(query, context)),
      context.signal,
    );
}

export function effectTriggerLoader<Item extends TriggerMenuItemData, E = unknown, ER = never>(
  load: EffectTriggerItemsLoader<Item, E, never>,
  options?: EffectTriggerLoaderOptions<never, ER>,
): TriggerItemsLoader<Item>;
export function effectTriggerLoader<Item extends TriggerMenuItemData, E, R, ER = never>(
  load: EffectTriggerItemsLoader<Item, E, R>,
  options: EffectTriggerLoaderOptions<R, ER>,
): TriggerItemsLoader<Item>;
export function effectTriggerLoader<Item extends TriggerMenuItemData, E, R = never, ER = never>(
  load: EffectTriggerItemsLoader<Item, E, R>,
  options?: {
    readonly runtime?:
      | ManagedRuntime.ManagedRuntime<R, ER>
      | ManagedRuntime.ManagedRuntime<never, ER>
      | undefined;
  },
): TriggerItemsLoader<Item> {
  const runtime = (options?.runtime ?? getDefaultRuntime()) as ManagedRuntime.ManagedRuntime<R, ER>;
  return createTriggerLoader(runtime, load);
}

export function useEffectTriggerLoader<Item extends TriggerMenuItemData, E = unknown, R = never, ER = never>(
  load: EffectTriggerItemsLoader<Item, E, R>,
  options: { readonly runtime: JokiRuntimeSource<R, ER> },
): TriggerItemsLoader<Item>;
export function useEffectTriggerLoader<Item extends TriggerMenuItemData, E = unknown, ER = never>(
  load: EffectTriggerItemsLoader<Item, E, never>,
  options?: { readonly runtime?: JokiRuntimeSource<never, ER> | undefined },
): TriggerItemsLoader<Item>;
export function useEffectTriggerLoader<Item extends TriggerMenuItemData, E = unknown, R = never, ER = never>(
  load: EffectTriggerItemsLoader<Item, E, R>,
  options?: { readonly runtime?: JokiRuntimeSource<R, ER> | JokiRuntimeSource<never, ER> | undefined },
): TriggerItemsLoader<Item> {
  return createTriggerLoader(resolveRuntime(options?.runtime as JokiRuntimeSource<R, ER> | undefined), load);
}
