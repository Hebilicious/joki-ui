import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { families, libraries } from "../src/libraries.ts";

/** joki-ui's exports, read from its entry: importing its components needs the Vapor compiler. */
function jokiExports(): Set<string> {
  const index = readFileSync(new URL("../../joki-ui/src/index.ts", import.meta.url), "utf8");
  return new Set([...index.matchAll(/export \{ default as (\w+) \}/g)].map((match) => match[1] ?? ""));
}

describe.each(libraries)("$name", (library) => {
  test("exports every part that the comparison imports", async () => {
    const available = library.vapor ? jokiExports() : new Set(Object.keys(await import(library.source)));
    const missing = families.flatMap((family) => library.exports[family]).filter((name) => !available.has(name));
    expect(missing).toEqual([]);
  });
});
