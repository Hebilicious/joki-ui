import { cleanup, render, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";
import {
  JokiTokenInputEditor,
  JokiTokenInputToken,
  JokiTokenInputTokenRemove,
  createTokenInputController,
  toText,
  type Token,
  type TokenInputValue,
  type TokenInputValueChangeDetails,
  type TokenInsert,
} from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import ExternalTriggerMenuFixture from "./fixtures/ExternalTriggerMenuFixture.vue";
import TokenInputFieldFixture from "./fixtures/TokenInputFieldFixture.vue";
import TokenInputFixture from "./fixtures/TokenInputFixture.vue";

const START_VALUE = "Summarize [@a.ts](file:src/a.ts) please";
const MOD = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent) ? "Meta" : "Control";
const WORD_BACKSPACE = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)
  ? "{Alt>}{Backspace}{/Alt}"
  : "{Control>}{Backspace}{/Control}";

const editor = () => screen.getByRole<HTMLElement>("textbox", { name: "Prompt" });
const listbox = () => screen.queryByRole("listbox", { name: "Prompt" });
const chips = () => [...document.querySelectorAll<HTMLElement>("[data-joki-token]")];
const hosts = () => [...document.querySelectorAll<HTMLElement>("[data-joki-token-host]")];
const submitted = () => screen.getByRole("status", { name: "Submitted" });
const lastAction = () => screen.getByRole("status", { name: "LastAction" });
const announcer = () => document.querySelector<HTMLElement>('[role="status"][aria-live="polite"]');

function formText(formId = "main-form"): string {
  const form = document.getElementById(formId) as HTMLFormElement;
  return String(new FormData(form).get("prompt") ?? "");
}

function caretToEnd(el: HTMLElement = editor()): void {
  el.focus();
  const sel = document.getSelection()!;
  sel.selectAllChildren(el);
  sel.collapseToEnd();
}

function caretToStart(el: HTMLElement = editor()): void {
  el.focus();
  document.getSelection()!.collapse(el, 0);
}

afterEach(() => {
  cleanup();
});

describe("JokiTokenInput value", () => {
  test("renders text and tokens, each token as one chip", async () => {
    render(TokenInputFixture, { props: { initialText: START_VALUE } });
    await nextTick();
    expect(editor().getAttribute("aria-multiline")).toBe("true");
    await waitFor(() => expect(chips().map((el) => el.textContent?.trim())).toEqual(["a.ts ×"]));
    expect(editor().textContent).toContain("Summarize");
    expect(formText()).toBe(START_VALUE);
  });

  test("tokens it starts with show their rendered content once, and read as their label and kind", async () => {
    render(TokenInputFixture, {
      props: { initialText: "[@a.ts](file:src/a.ts) and [@b.ts](file:src/b.ts)" },
    });
    await waitFor(() => expect(hosts()).toHaveLength(2));
    expect(hosts().map((el) => el.textContent?.replace(/\s+/g, " ").trim())).toEqual([
      "a.ts × file",
      "b.ts × file",
    ]);
    for (const host of hosts()) {
      const remove = host.querySelector("[data-joki-token-remove]");
      expect(remove?.getAttribute("aria-hidden")).toBe("true");
    }
    expect(formText()).toBe("[@a.ts](file:src/a.ts) and [@b.ts](file:src/b.ts)");
  });

  test("tokens and their remove parts mark a read-only or disabled input", async () => {
    const view = render(TokenInputFixture, { props: { initialText: START_VALUE, readonly: true } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    const remove = () => document.querySelector<HTMLElement>("[data-joki-token-remove]")!;
    expect(chips()[0]?.hasAttribute("data-readonly")).toBe(true);
    expect(remove().hasAttribute("data-readonly")).toBe(true);
    expect(remove().hasAttribute("data-disabled")).toBe(false);

    await view.rerender({ initialText: START_VALUE, readonly: false, disabled: true });
    await waitFor(() => expect(remove().hasAttribute("data-disabled")).toBe(true));
    expect(remove().hasAttribute("data-readonly")).toBe(false);
  });

  test("is empty with a placeholder until something is typed", async () => {
    render(TokenInputFixture);
    expect(editor().getAttribute("aria-placeholder")).toBe("Ask anything");
    expect(editor().getAttribute("data-state")).toBe("empty");
    editor().focus();
    await userEvent.keyboard("hi");
    await waitFor(() => expect(editor().getAttribute("data-state")).toBe("filled"));
    expect(lastAction().textContent).toBe("input-change:hi");
  });

  test("typing after a token goes after it", async () => {
    render(TokenInputFixture, { props: { initialText: "[@a.ts](file:src/a.ts)" } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    caretToEnd();
    await userEvent.keyboard("x");
    await waitFor(() => expect(formText()).toBe("[@a.ts](file:src/a.ts)x"));
  });

  test("Shift+Enter starts a new line", async () => {
    render(TokenInputFixture);
    editor().focus();
    await userEvent.keyboard("one{Shift>}{Enter}{/Shift}two");
    await waitFor(() => expect(formText()).toBe("one\ntwo"));
  });
});

describe("JokiTokenInput tokens", () => {
  test("@ opens the menu inside the input, and choosing inserts a token and a space", async () => {
    render(TokenInputFixture);
    editor().focus();
    await userEvent.keyboard("see @b");
    await waitFor(() => expect(listbox()).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(chips().map((el) => el.textContent?.trim())).toEqual(["b.ts ×"]));
    expect(formText()).toBe("see [@b.ts](file:src/b.ts) ");
    await userEvent.keyboard("now");
    await waitFor(() => expect(formText()).toBe("see [@b.ts](file:src/b.ts) now"));
  });

  test("a controlled input takes tokens from its menu and keeps typing in order", async () => {
    render(TokenInputFixture, { props: { controlled: true } });
    editor().focus();
    await userEvent.keyboard("see @b");
    await waitFor(() => expect(listbox()).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("now");
    await waitFor(() => expect(chips().map((el) => el.textContent?.trim())).toEqual(["b.ts ×"]));
    expect(formText()).toBe("see [@b.ts](file:src/b.ts) now");
    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await waitFor(() => expect(formText()).toBe("see [@b.ts](file:src/b.ts) "));
  });

  test("Enter in an open menu chooses and does not submit", async () => {
    render(TokenInputFixture);
    editor().focus();
    await userEvent.keyboard("@a");
    await waitFor(() => expect(listbox()).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(chips()).toHaveLength(1));
    expect(submitted().textContent).toBe("");
  });

  test("one Backspace removes a whole token, and says so", async () => {
    render(TokenInputFixture, { props: { initialText: "x [@a.ts](file:src/a.ts)" } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    caretToEnd();
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(chips()).toHaveLength(0));
    expect(formText()).toBe("x ");
    await waitFor(() => expect(announcer()?.textContent?.trim()).toBe("Removed file a.ts"));
  });

  test("Backspace removes tokens one by one, with no keystroke spent on anchors", async () => {
    render(TokenInputFixture, {
      props: { initialText: "[@a.ts](file:src/a.ts)[@b.ts](file:src/b.ts)" },
    });
    await waitFor(() => expect(chips()).toHaveLength(2));
    caretToEnd();
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(chips().map((el) => el.textContent?.trim())).toEqual(["a.ts ×"]));
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(chips()).toHaveLength(0));
  });

  test("Delete removes the token after the caret", async () => {
    render(TokenInputFixture, { props: { initialText: "[@a.ts](file:src/a.ts)x" } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    caretToStart();
    await userEvent.keyboard("{Delete}");
    await waitFor(() => expect(formText()).toBe("x"));
  });

  test("the caret crosses a token with one arrow press each way, including in RTL", async () => {
    render(TokenInputFixture, { props: { initialText: "ab[@a.ts](file:src/a.ts)cd" } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    caretToEnd();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}|");
    await waitFor(() => expect(formText()).toBe("ab|[@a.ts](file:src/a.ts)cd"));
    await userEvent.keyboard("{ArrowRight}^");
    await waitFor(() => expect(formText()).toBe("ab|[@a.ts](file:src/a.ts)^cd"));

    cleanup();
    render(TokenInputFixture, { props: { initialText: "ab[@a.ts](file:src/a.ts)cd", dir: "rtl" } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    caretToEnd();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}|");
    await waitFor(() => expect(formText()).toBe("ab|[@a.ts](file:src/a.ts)cd"));
    await userEvent.keyboard("{ArrowLeft}^");
    await waitFor(() => expect(formText()).toBe("ab|[@a.ts](file:src/a.ts)^cd"));
  });

  test("the caret can sit between two adjacent tokens", async () => {
    render(TokenInputFixture, {
      props: { initialText: "[@a.ts](file:src/a.ts)[@b.ts](file:src/b.ts)" },
    });
    await waitFor(() => expect(chips()).toHaveLength(2));
    caretToEnd();
    await userEvent.keyboard("{ArrowLeft}+");
    await waitFor(() => expect(formText()).toBe("[@a.ts](file:src/a.ts)+[@b.ts](file:src/b.ts)"));
  });

  test("clicking past a final token and typing lands after it", async () => {
    render(TokenInputFixture, { props: { initialText: "ab [@a.ts](file:src/a.ts)" } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    const el = editor();
    const box = el.getBoundingClientRect();
    await userEvent.click(el, { position: { x: Math.max(10, box.width - 6), y: box.height / 2 } });
    await userEvent.keyboard("z");
    await waitFor(() => expect(formText()).toBe("ab [@a.ts](file:src/a.ts)z"));
  });

  test("word deletion stops at a token", async () => {
    render(TokenInputFixture, { props: { initialText: "one [@a.ts](file:src/a.ts)two three" } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    caretToEnd();
    await userEvent.keyboard(WORD_BACKSPACE);
    await waitFor(() => expect(formText()).toBe("one [@a.ts](file:src/a.ts)two "));
    await userEvent.keyboard(WORD_BACKSPACE);
    await waitFor(() => expect(formText()).toBe("one [@a.ts](file:src/a.ts)"));
    await userEvent.keyboard(WORD_BACKSPACE);
    await waitFor(() => expect(formText()).toBe("one "));
  });

  test("the remove button removes its token and keeps focus", async () => {
    render(TokenInputFixture, { props: { initialText: START_VALUE } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    editor().focus();
    await userEvent.click(screen.getByText("×"));
    await waitFor(() => expect(chips()).toHaveLength(0));
    expect(document.activeElement).toBe(editor());
    expect(lastAction().textContent).toBe("remove-press:Summarize  please");
  });

  test("with tokenDeletion select, the first Backspace selects the token and the second removes it", async () => {
    render(TokenInputFixture, {
      props: { initialText: "x [@a.ts](file:src/a.ts)", tokenDeletion: "select" },
    });
    await waitFor(() => expect(chips()).toHaveLength(1));
    caretToEnd();
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(chips()[0]?.getAttribute("data-state")).toBe("selected"));
    expect(hosts()[0]?.getAttribute("data-state")).toBe("selected");
    expect(chips()).toHaveLength(1);
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(chips()).toHaveLength(0));
  });

  test("with tokenDeletion revert, Backspace turns the token back into text and the menu opens on it", async () => {
    render(TokenInputFixture, { props: { tokenDeletion: "revert" } });
    editor().focus();
    await userEvent.keyboard("@b");
    await waitFor(() => expect(listbox()).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(chips()).toHaveLength(1));
    await userEvent.keyboard("{Backspace}{Backspace}");
    await waitFor(() => expect(formText()).toBe("@b.ts"));
    await waitFor(() => expect(listbox()).not.toBeNull());
  });
});

describe("JokiTokenInput history and pending tokens", () => {
  test("Undo and Redo step through edits, a token insertion on its own", async () => {
    render(TokenInputFixture);
    editor().focus();
    await userEvent.keyboard("see @b");
    await waitFor(() => expect(listbox()).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(formText()).toBe("see [@b.ts](file:src/b.ts) "));
    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await waitFor(() => expect(formText()).toBe("see @b"));
    expect(lastAction().textContent).toBe("undo:see @b");
    await userEvent.keyboard(`{${MOD}>}{Shift>}z{/Shift}{/${MOD}}`);
    await waitFor(() => expect(formText()).toBe("see [@b.ts](file:src/b.ts) "));
  });

  test("Undo brings back a removed token", async () => {
    render(TokenInputFixture, { props: { initialText: "x [@a.ts](file:src/a.ts)" } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    caretToEnd();
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(chips()).toHaveLength(0));
    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await waitFor(() => expect(chips().map((el) => el.textContent?.trim())).toEqual(["a.ts ×"]));
  });

  test("a pending token shows loading, then settles without an undo step", async () => {
    let settle!: (patch: Partial<TokenInsert>) => void;
    const deferred = new Promise<Partial<TokenInsert>>((resolve) => {
      settle = resolve;
    });
    render(TokenInputFixture, { props: { pendingDeferred: deferred } });
    editor().focus();
    await userEvent.keyboard("x @a");
    await waitFor(() => expect(listbox()).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(chips()[0]?.hasAttribute("data-pending")).toBe(true));

    settle({ label: "Loaded" });
    await waitFor(() => {
      expect(chips()[0]?.hasAttribute("data-pending")).toBe(false);
      expect(chips()[0]?.textContent).toContain("Loaded");
    });

    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await waitFor(() => expect(chips()).toHaveLength(0));
    await userEvent.keyboard(`{${MOD}>}{Shift>}z{/Shift}{/${MOD}}`);
    await waitFor(() => {
      expect(chips()).toHaveLength(1);
      expect(chips()[0]?.hasAttribute("data-pending")).toBe(false);
    });
  });

  test("a pending token whose load fails is removed", async () => {
    let fail!: (err: Error) => void;
    const deferred = new Promise<Partial<TokenInsert>>((_resolve, reject) => {
      fail = reject;
    });
    render(TokenInputFixture, { props: { pendingDeferred: deferred } });
    editor().focus();
    await userEvent.keyboard("@a");
    await waitFor(() => expect(listbox()).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(chips()).toHaveLength(1));

    fail(new Error("offline"));
    await waitFor(() => expect(chips()).toHaveLength(0));
  });

  test("a pending token removed while loading comes back settled on undo", async () => {
    const file: Token = { type: "file", value: "src/a.ts", label: "a.ts" };
    const controller = createTokenInputController();
    render(TokenInputFixture, { props: { controller } });
    await nextTick();

    let settle!: () => void;
    const loaded = new Promise<void>((resolve) => {
      settle = resolve;
    });
    controller.insert(file, { resolve: loaded });
    const [pendingToken] = controller.getValue().filter((s): s is Token => typeof s !== "string");
    expect(pendingToken?.status).toBe("pending");
    controller.removeToken(pendingToken!.id!);
    settle();
    await loaded;
    await Promise.resolve();
    controller.undo();
    const [restored] = controller.getValue().filter((s): s is Token => typeof s !== "string");
    expect(restored?.id).toBe(pendingToken?.id);
    expect(restored?.status).toBeUndefined();
  });

  test("a repeated id names one token, so updating or removing it touches only that one", async () => {
    const file: Token = { type: "file", value: "src/a.ts", label: "a.ts" };
    const controller = createTokenInputController();
    render(TokenInputFixture, {
      props: {
        controller,
        defaultValue: [{ ...file, id: "a" }, " ", { ...file, id: "a" }],
      },
    });
    await nextTick();
    const ids = controller
      .getValue()
      .filter((s): s is Token => typeof s !== "string")
      .map((t) => t.id);
    expect(new Set(ids).size).toBe(2);
    controller.updateToken("a", { label: "b.ts" });
    expect(
      controller
        .getValue()
        .filter((s): s is Token => typeof s !== "string")
        .map((t) => t.label),
    ).toEqual(["b.ts", "a.ts"]);
    controller.removeToken("a");
    expect(controller.getValue().filter((s): s is Token => typeof s !== "string")).toHaveLength(1);
  });

  test("a token that fails to load leaves a supplied token with the id it would have generated", async () => {
    const file: Token = { type: "file", value: "src/a.ts", label: "a.ts" };
    const probe = createTokenInputController();
    render(TokenInputFixture, { props: { controller: probe, defaultValue: [file] } });
    await nextTick();
    const generated = probe.getValue().filter((s): s is Token => typeof s !== "string")[0]!.id!;
    const next = `t${Number(generated.slice(1)) + 1}`;
    cleanup();

    const controller = createTokenInputController();
    render(TokenInputFixture, {
      props: {
        controller,
        defaultValue: [{ ...file, label: "b.ts", id: next }],
      },
    });
    await nextTick();
    const failed = Promise.reject(new Error("offline"));
    controller.insert(file, { at: "end", resolve: failed });
    await failed.catch(() => {});
    await nextTick();
    expect(
      controller
        .getValue()
        .filter((s): s is Token => typeof s !== "string")
        .map((t) => t.label),
    ).toEqual(["b.ts"]);
  });

  test("a loading token inserted with an existing id settles itself, not the other token", async () => {
    const file: Token = { type: "file", value: "src/a.ts", label: "a.ts" };
    const controller = createTokenInputController();
    render(TokenInputFixture, {
      props: {
        controller,
        defaultValue: [{ ...file, label: "b.ts", id: "a" }],
      },
    });
    await nextTick();
    const failed = Promise.reject(new Error("offline"));
    controller.insert({ ...file, id: "a" }, { at: "end", resolve: failed });
    await failed.catch(() => {});
    await nextTick();
    expect(
      controller
        .getValue()
        .filter((s): s is Token => typeof s !== "string")
        .map((t) => t.label),
    ).toEqual(["b.ts"]);
  });

  test("a loading token settles itself when valueChange replaces the value synchronously", async () => {
    const file: Token = { type: "file", value: "src/a.ts", label: "a.ts" };
    let replaced = false;
    const controller = createTokenInputController();
    render(TokenInputFixture, {
      props: {
        controller,
        onValueChangeSpy: () => {
          if (replaced) return;
          replaced = true;
          controller.setValue([{ ...file, label: "b.ts", id: "b" }]);
        },
      },
    });
    await nextTick();
    const failed = Promise.reject(new Error("offline"));
    controller.insert(file, { at: "end", resolve: failed });
    await failed.catch(() => {});
    await nextTick();
    expect(
      controller
        .getValue()
        .filter((s): s is Token => typeof s !== "string")
        .map((t) => t.label),
    ).toEqual(["b.ts"]);
  });

  test("late pending settlement or rejection after id reuse leaves replacement untouched, updateToken preserves pending settlement, and unmount suppresses late emissions", async () => {
    const fileA: Token = { type: "file", value: "src/a.ts", label: "a.ts", id: "dup" };
    const replacement: Token = { type: "file", value: "src/other.ts", label: "other.ts", id: "dup" };
    const changes: string[] = [];
    const controller = createTokenInputController();
    render(TokenInputFixture, {
      props: {
        controller,
        onValueChangeSpy: (value: TokenInputValue, details: TokenInputValueChangeDetails) => {
          changes.push(`${details.reason}:${toText(value)}`);
        },
      },
    });
    await nextTick();

    let rejectFirst!: (err: Error) => void;
    const firstPending = new Promise<Partial<TokenInsert>>((_resolve, reject) => {
      rejectFirst = reject;
    });
    controller.insert(fileA, { resolve: firstPending });
    controller.removeToken("dup");
    controller.insert(replacement);

    rejectFirst(new Error("offline"));
    await firstPending.catch(() => {});
    await nextTick();
    expect(
      controller
        .getValue()
        .filter((s): s is Token => typeof s !== "string")
        .map((t) => t.label),
    ).toEqual(["other.ts"]);

    let resolveSecond!: (patch: Partial<TokenInsert>) => void;
    const secondPending = new Promise<Partial<TokenInsert>>((resolve) => {
      resolveSecond = resolve;
    });
    controller.clear();
    controller.insert(fileA, { resolve: secondPending });
    controller.removeToken("dup");
    controller.insert(replacement);

    resolveSecond({ label: "Stale" });
    await secondPending;
    await nextTick();
    expect(
      controller
        .getValue()
        .filter((s): s is Token => typeof s !== "string")
        .map((t) => t.label),
    ).toEqual(["other.ts"]);

    let resolveEdited!: (patch: Partial<TokenInsert>) => void;
    const editedPending = new Promise<Partial<TokenInsert>>((resolve) => {
      resolveEdited = resolve;
    });
    controller.clear();
    controller.insert({ type: "file", value: "src/e.ts", label: "e.ts", id: "ed" }, { resolve: editedPending });
    expect(controller.updateToken("ed", { label: "e.ts" })).toBe(false);
    controller.updateToken("ed", { label: "Draft" });
    resolveEdited({});
    await editedPending;
    await nextTick();
    const [settledEdited] = controller.getValue().filter((s): s is Token => typeof s !== "string");
    expect(settledEdited?.label).toBe("Draft");
    expect(settledEdited?.status).toBeUndefined();

    let resolveNoop!: (patch: Partial<TokenInsert>) => void;
    const noopPending = new Promise<Partial<TokenInsert>>((resolve) => {
      resolveNoop = resolve;
    });
    controller.clear();
    controller.insert({ type: "file", value: "src/n.ts", label: "n.ts", id: "noop" }, { resolve: noopPending });
    expect(controller.updateToken("noop", { label: "n.ts" })).toBe(false);
    resolveNoop({ label: "SettledNoop" });
    await noopPending;
    await nextTick();
    const [settledNoop] = controller.getValue().filter((s): s is Token => typeof s !== "string");
    expect(settledNoop?.label).toBe("SettledNoop");
    expect(settledNoop?.status).toBeUndefined();

    let resolveAfterUnmount!: (patch: Partial<TokenInsert>) => void;
    const unmountPending = new Promise<Partial<TokenInsert>>((resolve) => {
      resolveAfterUnmount = resolve;
    });
    controller.insert({ type: "file", value: "src/u.ts", label: "u.ts" }, { resolve: unmountPending });
    const changesBeforeUnmount = changes.length;
    cleanup();
    resolveAfterUnmount({ label: "Ghost" });
    await unmountPending;
    await nextTick();
    expect(changes).toHaveLength(changesBeforeUnmount);
  });

  test("controlled parent accepting cloned arrays keeps undo history and rejecting edits excludes them from undo", async () => {
    const view = render(TokenInputFixture, {
      props: {
        initialText: "start",
        controlled: true,
        cloneControlledUpdates: true,
        rejectControlledUpdates: true,
      },
    });
    await nextTick();
    caretToEnd();
    await userEvent.keyboard("X");
    await waitFor(() => expect(formText()).toBe("start"));

    await view.rerender({
      initialText: "start",
      controlled: true,
      cloneControlledUpdates: true,
      rejectControlledUpdates: false,
    });
    await nextTick();
    caretToEnd();
    await userEvent.keyboard("Y");
    await waitFor(() => expect(formText()).toBe("startY"));

    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await waitFor(() => expect(formText()).toBe("start"));
  });

  test("internal drag move preserves pending token identity and revert trigger, while drag copy clears pending status", async () => {
    const controller = createTokenInputController();
    render(TokenInputFixture, { props: { controller, tokenDeletion: "revert" } });
    await nextTick();

    let settle!: (patch: Partial<TokenInsert>) => void;
    const pending = new Promise<Partial<TokenInsert>>((resolve) => {
      settle = resolve;
    });
    controller.setValue(["end"]);
    controller.insert(
      { type: "file", value: "src/a.ts", label: "a.ts", data: { trigger: "@" } },
      { at: { start: 0, end: 0 }, resolve: pending },
    );
    await waitFor(() => expect(chips()).toHaveLength(1));

    const el = editor();
    el.focus();
    const sel = document.getSelection()!;
    const range = document.createRange();
    range.setStart(el, 0);
    range.setEnd(el, 2);
    sel.removeAllRanges();
    sel.addRange(range);

    const copyTransfer = new DataTransfer();
    el.dispatchEvent(new DragEvent("dragstart", { dataTransfer: copyTransfer, bubbles: true, cancelable: true }));
    el.dispatchEvent(
      new DragEvent("drop", {
        dataTransfer: copyTransfer,
        ctrlKey: true,
        clientX: 9999,
        clientY: 9999,
        bubbles: true,
        cancelable: true,
      }),
    );
    el.dispatchEvent(new DragEvent("dragend", { bubbles: true }));
    await waitFor(() => expect(chips()).toHaveLength(2));
    expect(chips()[0]?.hasAttribute("data-pending")).toBe(true);
    expect(chips()[1]?.hasAttribute("data-pending")).toBe(false);

    controller.undo();
    await waitFor(() => expect(chips()).toHaveLength(1));

    const moveRange = document.createRange();
    moveRange.setStart(el, 0);
    moveRange.setEnd(el, 2);
    sel.removeAllRanges();
    sel.addRange(moveRange);
    const dataTransfer = new DataTransfer();
    el.dispatchEvent(new DragEvent("dragstart", { dataTransfer, bubbles: true, cancelable: true }));
    el.dispatchEvent(new DragEvent("drop", { dataTransfer, clientX: 9999, clientY: 9999, bubbles: true, cancelable: true }));
    el.dispatchEvent(new DragEvent("dragend", { bubbles: true }));

    await waitFor(() => expect(formText()).toBe(" end[@a.ts](file:src/a.ts)"));
    expect(chips()[0]?.hasAttribute("data-pending")).toBe(true);

    settle({ label: "Settled" });
    await waitFor(() => {
      expect(chips()[0]?.hasAttribute("data-pending")).toBe(false);
      expect(chips()[0]?.textContent).toContain("Settled");
    });

    caretToEnd();
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(formText()).toBe(" end@Settled"));
  });
});

describe("JokiTokenInput clipboard", () => {
  test("copying tokens into plain text and back keeps them", async () => {
    render(TokenInputFixture, {
      props: { initialText: "[@a.ts](file:src/a.ts) and [@b.ts](file:src/b.ts)" },
    });
    await waitFor(() => expect(chips()).toHaveLength(2));
    const el = editor();
    el.focus();
    document.getSelection()!.selectAllChildren(el);

    const copyData = new DataTransfer();
    el.dispatchEvent(new ClipboardEvent("copy", { clipboardData: copyData, bubbles: true, cancelable: true }));
    const plain = copyData.getData("text/plain");
    expect(plain).toBe("[@a.ts](file:src/a.ts) and [@b.ts](file:src/b.ts)");

    const scratch = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Scratch" });
    scratch.value = plain;
    expect(scratch.value).toBe("[@a.ts](file:src/a.ts) and [@b.ts](file:src/b.ts)");

    el.focus();
    document.getSelection()!.selectAllChildren(el);
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(chips()).toHaveLength(0));

    const pasteData = new DataTransfer();
    pasteData.setData("text/plain", scratch.value);
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: pasteData, bubbles: true, cancelable: true }));

    await waitFor(() => expect(chips().map((c) => c.textContent?.trim())).toEqual(["a.ts ×", "b.ts ×"]));
    expect(lastAction().textContent).toBe("paste:[@a.ts](file:src/a.ts) and [@b.ts](file:src/b.ts)");
  });

  test("copy writes codec text and HTML with the tokens", async () => {
    render(TokenInputFixture, { props: { initialText: "hi [@a.ts](file:src/a.ts)" } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    const el = editor();
    el.focus();
    document.getSelection()!.selectAllChildren(el);
    const event = new ClipboardEvent("copy", {
      clipboardData: new DataTransfer(),
      bubbles: true,
      cancelable: true,
    });
    el.dispatchEvent(event);
    expect(event.clipboardData?.getData("text/plain")).toBe("hi [@a.ts](file:src/a.ts)");
    expect(event.clipboardData?.getData("text/html")).toContain('data-joki-tokens="hi [@a.ts](file:src/a.ts)"');
  });

  test("pasting codec text makes tokens", async () => {
    render(TokenInputFixture);
    const el = editor();
    el.focus();
    const transfer = new DataTransfer();
    transfer.setData("text/plain", "use [@b.ts](file:src/b.ts)");
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true }));
    await waitFor(() => expect(chips().map((c) => c.textContent?.trim())).toEqual(["b.ts ×"]));
    expect(formText()).toBe("use [@b.ts](file:src/b.ts)");
  });

  test("with copy label, plain text gets what people read", async () => {
    render(TokenInputFixture, { props: { initialText: "hi [@a.ts](file:src/a.ts)", copy: "label" } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    const el = editor();
    el.focus();
    document.getSelection()!.selectAllChildren(el);
    const event = new ClipboardEvent("copy", {
      clipboardData: new DataTransfer(),
      bubbles: true,
      cancelable: true,
    });
    el.dispatchEvent(event);
    expect(event.clipboardData?.getData("text/plain")).toBe("hi a.ts");
  });
});

describe("JokiTokenInput submit and IME", () => {
  test("Enter submits the codec text", async () => {
    render(TokenInputFixture, { props: { initialText: START_VALUE } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    caretToEnd();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(submitted().textContent).toBe(START_VALUE));
  });

  test("with mod+enter, Enter is a new line and Cmd or Ctrl+Enter submits", async () => {
    render(TokenInputFixture, { props: { submitShortcut: "mod+enter" } });
    editor().focus();
    await userEvent.keyboard("a{Enter}b");
    expect(submitted().textContent).toBe("");
    await userEvent.keyboard(`{${MOD}>}{Enter}{/${MOD}}`);
    await waitFor(() => expect(submitted().textContent).toBe("a\nb"));
  });

  test("a form submits the codec text under the input name", async () => {
    render(TokenInputFixture, { props: { initialText: START_VALUE, useFormSubmit: true } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(submitted().textContent).toBe(START_VALUE));
  });

  test("Enter submits the form the input form attribute names, not the one it is in", async () => {
    render(TokenInputFixture, { props: { initialText: START_VALUE, otherForm: true } });
    await waitFor(() => expect(chips()).toHaveLength(1));
    editor().focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(submitted().textContent).toBe(`other:${START_VALUE}`));
  });

  test("Enter while an input method composes does not submit", async () => {
    render(TokenInputFixture);
    const el = editor();
    el.focus();
    el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true }));
    expect(submitted().textContent).toBe("");
    el.textContent = "日本";
    el.dispatchEvent(new CompositionEvent("compositionend", { data: "日本", bubbles: true }));
    await waitFor(() => expect(el.textContent).toContain("日本"));
    expect(submitted().textContent).toBe("");
  });
});

describe("JokiTokenInput slot toggling, controller, JokiField, WAI-ARIA, and error guards", () => {
  test("toggling the #token slot switches between custom chip rendering and default host label", async () => {
    const view = render(TokenInputFixture, {
      props: { initialText: "Open [@routes.ts](file:routes.ts)", useTokenSlot: true },
    });
    await waitFor(() => expect(chips()).toHaveLength(1));
    expect(hosts().map((el) => el.textContent?.replace(/\s+/g, " ").trim())).toEqual(["routes.ts × file"]);

    await view.rerender({ initialText: "Open [@routes.ts](file:routes.ts)", useTokenSlot: false });
    await waitFor(() => expect(chips()).toHaveLength(0));
    expect(hosts().map((el) => el.textContent?.replace(/\s+/g, " ").trim())).toEqual(["routes.ts file"]);

    await view.rerender({ initialText: "Open [@routes.ts](file:routes.ts)", useTokenSlot: true });
    await waitFor(() => expect(chips()).toHaveLength(1));
    expect(hosts().map((el) => el.textContent?.replace(/\s+/g, " ").trim())).toEqual(["routes.ts × file"]);
  });

  test("external JokiTriggerMenu binds via createTokenInputController().editor", async () => {
    const controller = createTokenInputController();
    render(ExternalTriggerMenuFixture, { props: { controller } });
    await nextTick();
    editor().focus();
    await userEvent.keyboard("@a");
    await waitFor(() => expect(listbox()).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(controller.getText()).toBe("[@a.ts](file:src/a.ts) "));
  });

  test("integrates with JokiField label, description, disabled, and required validation", async () => {
    const view = render(TokenInputFieldFixture, { props: { required: true } });
    await nextTick();
    const el = editor();
    expect(el.hasAttribute("aria-labelledby")).toBe(true);
    expect(el.hasAttribute("aria-describedby")).toBe(true);
    expect(el.getAttribute("aria-required")).toBe("true");

    await userEvent.click(screen.getByText("Prompt"));
    expect(document.activeElement).toBe(el);

    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByText("Prompt is required")).toBeTruthy());
    expect(el.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(el);

    await userEvent.keyboard("hello");
    await waitFor(() => expect(el.getAttribute("aria-invalid")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByLabelText("FormSubmitted").textContent).toBe("yes"));

    await view.rerender({ disabled: true, required: true });
    await waitFor(() => expect(el.getAttribute("aria-disabled")).toBe("true"));
    expect(el.getAttribute("contenteditable")).toBe("false");
  });

  test("satisfies WAI-ARIA trigger-menu pattern in both directions", async () => {
    await checkPatternInBothDirections("trigger-menu", async (container) => {
      render(TokenInputFixture, { container });
      await nextTick();
      editor().focus();
      await userEvent.keyboard("@");
      await waitFor(() => expect(listbox()).not.toBeNull());
    });
  });

  test("parts throw descriptive errors when rendered outside JokiTokenInput", () => {
    expect(() => render(JokiTokenInputEditor)).toThrow("<JokiTokenInputEditor> must be used inside <JokiTokenInput>");
    expect(() => render(JokiTokenInputToken)).toThrow("<JokiTokenInputToken> must be used inside <JokiTokenInput>");
    expect(() => render(JokiTokenInputTokenRemove)).toThrow(
      "<JokiTokenInputTokenRemove> must be used inside <JokiTokenInput>",
    );
  });

  test("cancelable valueChange rejects edits and restores editor DOM", async () => {
    const blocked: string[] = [];
    render(TokenInputFixture, {
      props: {
        initialText: "keep",
        onValueChangeSpy: (value: TokenInputValue, details: TokenInputValueChangeDetails) => {
          if (toText(value).includes("!")) {
            blocked.push(details.reason);
            details.cancel();
          }
        },
      },
    });
    await nextTick();
    caretToEnd();
    await userEvent.keyboard("!");
    await nextTick();
    expect(blocked).toEqual(["input-change"]);
    expect(formText()).toBe("keep");
    expect(editor().textContent).toBe("keep");
  });
});
