import * as Cause from "effect/Cause";
import type * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import type * as ManagedRuntime from "effect/ManagedRuntime";
import * as Result from "effect/Result";

const JOKI_EFFECT_ERROR_SYMBOL = Symbol.for("joki-ui/effect/JokiEffectError");

export type JokiEffectErrorKind = "fail" | "die" | "interrupt";

function classifyCause<E>(cause: Cause.Cause<E>): JokiEffectErrorKind {
  if (Cause.hasFails(cause)) return "fail";
  if (Cause.hasDies(cause)) return "die";
  return "interrupt";
}

function formatCauseMessage<E>(cause: Cause.Cause<E>): string {
  const pretty = Cause.pretty(cause);
  if (pretty.length > 0) return pretty;
  const squashed = Cause.squash(cause);
  return squashed instanceof Error ? squashed.message : String(squashed);
}

export class JokiEffectError<E = unknown> extends Error {
  readonly [JOKI_EFFECT_ERROR_SYMBOL] = true as const;
  override readonly cause: Cause.Cause<E>;
  readonly kind: JokiEffectErrorKind;
  readonly error: E | undefined;
  readonly defect: unknown;
  readonly isInterrupted: boolean;

  constructor(cause: Cause.Cause<E>) {
    super(formatCauseMessage(cause));
    this.name = "JokiEffectError";
    this.cause = cause;
    this.kind = classifyCause(cause);
    const foundError = Cause.findError(cause);
    this.error = Result.isSuccess(foundError) ? foundError.success : undefined;
    const foundDefect = Cause.findDefect(cause);
    this.defect = Result.isSuccess(foundDefect) ? foundDefect.success : undefined;
    this.isInterrupted = Cause.hasInterruptsOnly(cause);
  }
}

export function isJokiEffectError(value: unknown): value is JokiEffectError<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    JOKI_EFFECT_ERROR_SYMBOL in value &&
    value[JOKI_EFFECT_ERROR_SYMBOL] === true &&
    "cause" in value &&
    Cause.isCause(value.cause)
  );
}

export function extractEffectCause<E>(value: JokiEffectError<E> | Cause.Cause<E>): Cause.Cause<E>;
export function extractEffectCause(value: unknown): Cause.Cause<unknown> | null;
export function extractEffectCause(value: unknown): Cause.Cause<unknown> | null {
  if (isJokiEffectError(value)) return value.cause;
  if (Cause.isCause(value)) return value;
  return null;
}

export function extractEffectError<E>(value: JokiEffectError<E> | Cause.Cause<E>): E | null;
export function extractEffectError<E>(value: unknown, predicate: (error: unknown) => error is E): E | null;
export function extractEffectError(value: unknown): unknown;
export function extractEffectError<E>(
  value: unknown,
  predicate?: (error: unknown) => error is E,
): unknown {
  const cause = extractEffectCause(value);
  if (cause === null) return null;
  const found = Cause.findError(cause);
  if (!Result.isSuccess(found)) return null;
  if (predicate !== undefined) {
    return predicate(found.success) ? found.success : null;
  }
  return found.success;
}

export async function runEffectWithSignal<A, E, R, ER>(
  runtime: ManagedRuntime.ManagedRuntime<R, ER>,
  effect: Effect.Effect<A, E, R>,
  signal?: AbortSignal,
): Promise<A> {
  if (signal?.aborted) {
    throw new JokiEffectError<E | ER>(Cause.interrupt());
  }
  const exit = await runtime.runPromiseExit(effect, signal === undefined ? undefined : { signal });
  if (Exit.isSuccess(exit)) {
    return exit.value;
  }
  throw new JokiEffectError<E | ER>(exit.cause);
}
