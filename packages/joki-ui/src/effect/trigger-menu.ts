import * as Effect from "effect/Effect";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import type {
  JokiTriggerMenuItemData,
  TriggerItemsLoader,
} from "../trigger-menu/trigger-menu-machine.js";
import { runEffectWithSignal } from "./error.js";
import { getDefaultRuntime, resolveRuntime, type JokiRuntimeSource } from "./runtime.js";

export type EffectTriggerItemsLoader<
  Item extends JokiTriggerMenuItemData = JokiTriggerMenuItemData,
  E = unknown,
  R = never,
> = (query: string, context: { readonly signal: AbortSignal }) => Effect.Effect<readonly Item[], E, R>;

export interface EffectTriggerLoaderOptions<R = never, ER = never> {
  readonly runtime?: ManagedRuntime.ManagedRuntime<R, ER> | undefined;
}

function createTriggerLoader<Item extends JokiTriggerMenuItemData, E, R, ER>(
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

export function effectTriggerLoader<Item extends JokiTriggerMenuItemData, E>(
  load: EffectTriggerItemsLoader<Item, E, never>,
): TriggerItemsLoader<Item>;
export function effectTriggerLoader<Item extends JokiTriggerMenuItemData, E, R, ER>(
  load: EffectTriggerItemsLoader<Item, E, R>,
  options: { readonly runtime: ManagedRuntime.ManagedRuntime<R, ER> },
): TriggerItemsLoader<Item>;
export function effectTriggerLoader<Item extends JokiTriggerMenuItemData, E, R = never, ER = never>(
  load: EffectTriggerItemsLoader<Item, E, R>,
  options?: EffectTriggerLoaderOptions<R, ER>,
): TriggerItemsLoader<Item> {
  const runtime = (options?.runtime ?? getDefaultRuntime()) as ManagedRuntime.ManagedRuntime<R, ER>;
  return createTriggerLoader(runtime, load);
}

export function useEffectTriggerLoader<Item extends JokiTriggerMenuItemData, E = unknown, R = never, ER = never>(
  load: EffectTriggerItemsLoader<Item, E, R>,
  options: { readonly runtime: JokiRuntimeSource<R, ER> },
): TriggerItemsLoader<Item>;
export function useEffectTriggerLoader<Item extends JokiTriggerMenuItemData, E = unknown>(
  load: EffectTriggerItemsLoader<Item, E, never>,
  options?: { readonly runtime?: undefined },
): TriggerItemsLoader<Item>;
export function useEffectTriggerLoader<Item extends JokiTriggerMenuItemData, E = unknown, R = never, ER = never>(
  load: EffectTriggerItemsLoader<Item, E, R>,
  options?: { readonly runtime?: JokiRuntimeSource<R, ER> | undefined },
): TriggerItemsLoader<Item> {
  return createTriggerLoader(resolveRuntime(options?.runtime), load);
}
