import { describe, expect, test } from "vite-plus/test";
import { createActor } from "xstate";

import { listboxMachine } from "../../src/select/listbox-machine.js";

// Committing, and filtering away the active option, are tested through JokiSelect in select.test.ts. These are the
// machine's rules that no Select test reaches.

function listbox() {
  const committed: number[] = [];
  const actor = createActor(listboxMachine, { input: { commit: (index) => committed.push(index) } });
  actor.start();
  return { actor, committed, active: () => actor.getSnapshot().context.active };
}

describe("listboxMachine", () => {
  test("filtering keeps an active option that is still enabled", () => {
    const { actor, active } = listbox();
    actor.send({ type: "OPEN", index: 2 });
    actor.send({ type: "OPTIONS_CHANGED", enabled: [0, 2] });
    expect(active()).toBe(2);
  });

  test("a closed listbox ignores moves and commits", () => {
    const { actor, committed, active } = listbox();
    actor.send({ type: "MOVE", index: 2 });
    actor.send({ type: "COMMIT" });
    expect(committed).toEqual([]);
    expect(active()).toBe(-1);
  });

  test("blocking closes an open listbox and rejects subsequent opens and commits", () => {
    const { actor, committed, active } = listbox();
    actor.send({ type: "OPEN", index: 1 });
    actor.send({ type: "SET_BLOCKED", blocked: true });
    expect(actor.getSnapshot().matches("closed")).toBe(true);
    expect(active()).toBe(-1);

    actor.send({ type: "OPEN", index: 2 });
    actor.send({ type: "COMMIT" });
    expect(actor.getSnapshot().matches("closed")).toBe(true);
    expect(committed).toEqual([]);

    actor.send({ type: "SET_BLOCKED", blocked: false });
    actor.send({ type: "OPEN", index: 2 });
    actor.send({ type: "COMMIT" });
    expect(committed).toEqual([2]);
  });
});
