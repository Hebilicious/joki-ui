import * as Effect from "effect/Effect";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import type { MenuActionContext, MenuActionHandler } from "../menu/menu-context.js";
import { runEffectWithSignal } from "./error.js";
import { getDefaultRuntime, resolveRuntime, type JokiRuntimeSource } from "./runtime.js";

export type EffectMenuActionHandler<E = unknown, R = never> = (
  value: string,
  context: MenuActionContext,
) => Effect.Effect<unknown, E, R>;

export type EffectActionOptions<R = never, ER = never> = [R] extends [never]
  ? { readonly runtime?: ManagedRuntime.ManagedRuntime<never, ER> | undefined }
  : { readonly runtime: ManagedRuntime.ManagedRuntime<R, ER> };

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

export function effectAction<E, ER = never>(
  handler: EffectMenuActionHandler<E, never>,
  options?: EffectActionOptions<never, ER>,
): MenuActionHandler;
export function effectAction<E, R, ER = never>(
  handler: EffectMenuActionHandler<E, R>,
  options: EffectActionOptions<R, ER>,
): MenuActionHandler;
export function effectAction<E, R = never, ER = never>(
  handler: EffectMenuActionHandler<E, R>,
  options?: {
    readonly runtime?:
      | ManagedRuntime.ManagedRuntime<R, ER>
      | ManagedRuntime.ManagedRuntime<never, ER>
      | undefined;
  },
): MenuActionHandler {
  const runtime = (options?.runtime ?? getDefaultRuntime()) as ManagedRuntime.ManagedRuntime<R, ER>;
  return createActionHandler(runtime, handler);
}

export function useEffectAction<E, R, ER>(
  handler: EffectMenuActionHandler<E, R>,
  options: { readonly runtime: JokiRuntimeSource<R, ER> },
): MenuActionHandler;
export function useEffectAction<E, ER = never>(
  handler: EffectMenuActionHandler<E, never>,
  options?: { readonly runtime?: JokiRuntimeSource<never, ER> | undefined },
): MenuActionHandler;
export function useEffectAction<E, R = never, ER = never>(
  handler: EffectMenuActionHandler<E, R>,
  options?: { readonly runtime?: JokiRuntimeSource<R, ER> | JokiRuntimeSource<never, ER> | undefined },
): MenuActionHandler {
  return createActionHandler(resolveRuntime(options?.runtime as JokiRuntimeSource<R, ER> | undefined), handler);
}
