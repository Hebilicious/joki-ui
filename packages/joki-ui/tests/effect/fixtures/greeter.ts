import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";
import { createJokiRuntimeContext } from "../../../src/effect/index.js";

export class Greeter extends Context.Service<
  Greeter,
  {
    readonly greet: (name: string) => Effect.Effect<string>;
  }
>()("Greeter") {}

export const GreeterRuntime = createJokiRuntimeContext<Greeter>("Greeter");
