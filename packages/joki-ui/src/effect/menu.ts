import * as Effect from "effect/Effect";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import type { MenuActionContext, MenuActionHandler } from "../menu/menu-action-machine.js";
import { runEffectWithSignal } from "./error.js";
import { getDefaultRuntime, resolveRuntime, type JokiRuntimeSource } from "./runtime.js";

export type EffectMenuActionHandler<E = unknown, R = never> = (
  value: string,
  context: MenuActionContext,
) => Effect.Effect<unknown, E, R>;

export interface EffectActionOptions<R = never, ER = never> {
  readonly runtime?: ManagedRuntime.ManagedRuntime<R, ER> | undefined;
}

function createActionHandler<E, R, ER>(
  runtime: ManagedRuntime.ManagedRuntime<R, ER>,
  handler: EffectMenuActionHandler<E, R>,
): MenuActionHandler {
  return (value, context) =>
    runEffectWithSignal(
      runtime,
      Effect.suspend(() => handler(value, context)),
      context.signal,
    );
}

export function effectAction<E>(handler: EffectMenuActionHandler<E, never>): MenuActionHandler;
export function effectAction<E, R, ER>(
  handler: EffectMenuActionHandler<E, R>,
  options: { readonly runtime: ManagedRuntime.ManagedRuntime<R, ER> },
): MenuActionHandler;
export function effectAction<E, R = never, ER = never>(
  handler: EffectMenuActionHandler<E, R>,
  options?: EffectActionOptions<R, ER>,
): MenuActionHandler {
  const runtime = (options?.runtime ?? getDefaultRuntime()) as ManagedRuntime.ManagedRuntime<R, ER>;
  return createActionHandler(runtime, handler);
}

export function useEffectAction<E, R, ER>(
  handler: EffectMenuActionHandler<E, R>,
  options: { readonly runtime: JokiRuntimeSource<R, ER> },
): MenuActionHandler;
export function useEffectAction<E>(
  handler: EffectMenuActionHandler<E, never>,
  options?: { readonly runtime?: undefined },
): MenuActionHandler;
export function useEffectAction<E, R = never, ER = never>(
  handler: EffectMenuActionHandler<E, R>,
  options?: { readonly runtime?: JokiRuntimeSource<R, ER> | undefined },
): MenuActionHandler {
  return createActionHandler(resolveRuntime(options?.runtime), handler);
}
