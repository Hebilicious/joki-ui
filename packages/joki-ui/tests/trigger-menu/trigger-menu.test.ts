import {
  fireEvent,
  hydrate,
  render,
  renderToHtml,
  screen,
  waitFor,
} from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";

import {
  JokiTriggerMenuContent,
  JokiTriggerMenuEmpty,
  JokiTriggerMenuInput,
  JokiTriggerMenuItem,
  JokiTriggerMenuList,
  JokiTriggerMenuStatus,
  type TriggerMenuOpenChangeDetails,
  type TriggerMenuSelectDetails,
} from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { confirmCompositionWithEnter } from "../shared/support/input-method.ts";
import { ISSUES, type DemoItem } from "./fixtures/demo-data.js";
import SsrTriggerMenuFixture from "./fixtures/SsrTriggerMenuFixture.vue";
import TriggerMenuFixture from "./fixtures/TriggerMenuFixture.vue";

const textbox = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
const combobox = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Message" });
const listbox = () => screen.getByRole("listbox", { name: "Message" });
const queryListbox = () => screen.queryByRole("listbox");
const options = () => screen.queryAllByRole("option");
const option = (name: string) => screen.getByRole("option", { name });
const openOutput = () => screen.getByLabelText("Open");
const selectedOutput = () => screen.getByLabelText("Selected");

function highlightedText(): string | null {
  return document.querySelector('[role="option"][data-highlighted]')?.textContent?.trim() ?? null;
}

describe("JokiTriggerMenu opening and filtering", () => {
  test("typing a trigger opens the top-layer listbox with every item and filters as you type", async () => {
    render(TriggerMenuFixture);
    const field = textbox();
    field.focus();
    await userEvent.keyboard("hi @");

    await waitFor(() => expect(queryListbox()).not.toBeNull());
    expect(listbox().matches(":popover-open")).toBe(true);
    expect(options().map((el) => el.textContent?.trim())).toEqual([
      "Alice Smith",
      "Bob Jones",
      "Carol White",
      "Dan Brown",
      "José García",
      "山田太郎",
    ]);
    expect(openOutput().textContent).toBe("true:input-change");

    await userEvent.keyboard("car");
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["Carol White"]));
  });

  test("queries match Unicode letters and ignore accents, and IME commits filter without Enter choosing", async () => {
    render(TriggerMenuFixture);
    const field = textbox();
    field.focus();

    await userEvent.keyboard("@jose");
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["José García"]));

    await userEvent.clear(field);
    await userEvent.keyboard("hi @");
    await waitFor(() => expect(queryListbox()).not.toBeNull());

    fireEvent.compositionStart(field);
    confirmCompositionWithEnter(field, "isComposing");
    confirmCompositionWithEnter(field, "safari-keycode-229");
    field.value = "hi @山田";
    field.setSelectionRange(6, 6);
    fireEvent.compositionEnd(field);

    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["山田太郎"]));
  });

  test("a trigger mid-word or followed by a space does not open, and start boundary ignores leading space", async () => {
    render(TriggerMenuFixture);
    const field = textbox();
    field.focus();

    await userEvent.keyboard("mail@a");
    await nextTick();
    expect(queryListbox()).toBeNull();

    await userEvent.clear(field);
    await userEvent.keyboard("@ a");
    await nextTick();
    expect(queryListbox()).toBeNull();

    await userEvent.clear(field);
    await userEvent.keyboard(" /m");
    await nextTick();
    expect(queryListbox()).toBeNull();

    await userEvent.clear(field);
    await userEvent.keyboard("/m");
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["model"]));
  });

  test("the listbox opens at the trigger caret position and stays there as the query grows", async () => {
    render(TriggerMenuFixture);
    const field = textbox();
    field.focus();
    await userEvent.keyboard("hello world @");
    await waitFor(() => expect(queryListbox()).not.toBeNull());

    await waitFor(() => {
      const box = listbox().getBoundingClientRect();
      const fieldBox = field.getBoundingClientRect();
      expect(box.left).toBeGreaterThan(fieldBox.left + 40);
    });
    const before = listbox().getBoundingClientRect();

    await userEvent.keyboard("al");
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["Alice Smith"]));
    const after = listbox().getBoundingClientRect();
    expect(Math.abs(after.left - before.left)).toBeLessThanOrEqual(2);
  });

  test("pasting a trigger opens the list, while focusing or moving the caret into an existing match does not", async () => {
    render(TriggerMenuFixture, { props: { initialValue: "hi @al" } });
    const field = textbox();
    screen.getByRole("button", { name: "After" }).focus();
    field.focus();
    field.setSelectionRange(6, 6);
    await nextTick();
    expect(queryListbox()).toBeNull();

    await userEvent.clear(field);
    await userEvent.keyboard("@al and more");
    await waitFor(() => expect(queryListbox()).toBeNull());
    for (let i = 0; i < 9; i += 1) {
      await userEvent.keyboard("{ArrowLeft}");
    }
    await nextTick();
    expect(queryListbox()).toBeNull();

    await userEvent.clear(field);
    field.value = "hi @al";
    field.setSelectionRange(6, 6);
    fireEvent.input(field, { inputType: "insertFromPaste", data: "hi @al" });
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["Alice Smith"]));
  });

  test("JokiTriggerMenuEmpty keeps the menu open even on a cold paste with zero matches", async () => {
    render(TriggerMenuFixture, { props: { showEmpty: true } });
    const field = textbox();
    field.focus();
    field.value = "@zz";
    field.setSelectionRange(3, 3);
    fireEvent.input(field, { inputType: "insertFromPaste", data: "@zz" });
    await waitFor(() => {
      const empty = listbox().querySelector('[role="status"]');
      expect(empty?.textContent?.trim()).toBe("No matches");
      expect(empty?.hasAttribute("data-empty")).toBe(false);
    });
  });

  test("controlled open=false keeps the menu closed when typing a trigger", async () => {
    const view = render(TriggerMenuFixture, { props: { controlledOpen: false } });
    const field = textbox();
    field.focus();
    await userEvent.keyboard("@al");
    await nextTick();
    expect(queryListbox()).toBeNull();
    expect(openOutput().textContent).toBe("true:input-change");

    await view.rerender({ controlledOpen: true });
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["Alice Smith"]));
  });

  test("openChange fires before update:open and cancel() prevents open and close transitions", async () => {
    const events: string[] = [];
    let cancelOpen = true;
    let cancelClose = false;

    const view = render(TriggerMenuFixture, {
      props: {
        onOpenChangeHook: (open: boolean, details: TriggerMenuOpenChangeDetails) => {
          events.push(`openChange:${open}:${details.reason}:${details.trigger}:${details.canceled}`);
          if (open && cancelOpen) {
            details.cancel();
            events.push(`canceled:${details.canceled}`);
          } else if (!open && cancelClose) {
            details.cancel();
            events.push(`canceled:${details.canceled}`);
          }
        },
        onUpdateOpenHook: (open: boolean) => {
          events.push(`update:open:${open}`);
        },
      },
    });

    const field = textbox();
    field.focus();
    await userEvent.keyboard("@");
    await nextTick();
    expect(queryListbox()).toBeNull();
    expect(events).toEqual(["openChange:true:input-change:@:false", "canceled:true"]);

    events.length = 0;
    cancelOpen = false;
    await userEvent.keyboard("a");
    await waitFor(() => expect(queryListbox()).not.toBeNull());
    expect(events).toEqual(["openChange:true:input-change:@:false", "update:open:true"]);

    events.length = 0;
    cancelClose = true;
    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(queryListbox()).not.toBeNull();
    expect(events).toEqual(["openChange:false:escape-key:null:false", "canceled:true"]);

    events.length = 0;
    cancelClose = false;
    await userEvent.keyboard("l");
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["Alice Smith"]));
    expect(events).toEqual([]);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(queryListbox()).toBeNull());
    expect(events).toEqual(["openChange:false:escape-key:null:false", "update:open:false"]);

    events.length = 0;
    cancelClose = true;
    await userEvent.clear(field);
    await userEvent.keyboard("@al");
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["Alice Smith"]));
    events.length = 0;

    await userEvent.keyboard("z");
    await nextTick();
    expect(queryListbox()).not.toBeNull();
    expect(options()).toHaveLength(0);
    await userEvent.keyboard("{Enter}");
    await nextTick();
    expect(field.value).toBe("@alz");
    expect(events).toEqual(["openChange:false:input-change:null:false", "canceled:true"]);

    events.length = 0;
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["Alice Smith"]));

    await userEvent.click(screen.getByRole("button", { name: "After" }));
    await nextTick();
    expect(queryListbox()).not.toBeNull();
    expect(document.activeElement).toBe(field);
    expect(events).toEqual(["openChange:false:outside-press:null:false", "canceled:true"]);

    events.length = 0;
    await userEvent.keyboard(" ");
    await nextTick();
    expect(queryListbox()).not.toBeNull();
    expect(options()).toHaveLength(0);
    await userEvent.keyboard("{Enter}");
    await nextTick();
    expect(field.value).toBe("@al ");
    expect(events).toEqual(["openChange:false:input-change:null:false", "canceled:true"]);

    await view.rerender({
      peopleItems: [{ value: "alice", label: "Alice Smith" }],
    });
    await nextTick();
    expect(options()).toHaveLength(0);
    await userEvent.keyboard("{Enter}");
    await nextTick();
    expect(field.value).toBe("@al ");
  });

  test("unmounting JokiTriggerMenuEmpty while empty proposes close and hides the menu", async () => {
    const view = render(TriggerMenuFixture, { props: { showEmpty: true } });
    const field = textbox();
    field.focus();
    await userEvent.keyboard("@zz");
    await waitFor(() => expect(queryListbox()).not.toBeNull());
    expect(options()).toHaveLength(0);

    await view.rerender({ showEmpty: false });
    await waitFor(() => expect(queryListbox()).toBeNull());
    expect(openOutput().textContent).toBe("false:input-change");
  });

  test("controlled open=true keeps menu open on outside click, blur, and Escape until owner updates open (preserving delayed Escape dismiss)", async () => {
    const events: string[] = [];
    let cancelNext = false;
    const view = render(TriggerMenuFixture, {
      props: {
        controlledOpen: true,
        onOpenChangeHook: (open: boolean, details: TriggerMenuOpenChangeDetails) => {
          events.push(`openChange:${open}:${details.reason}`);
          if (cancelNext) details.cancel();
        },
        onUpdateOpenHook: (open: boolean) => {
          events.push(`update:open:${open}`);
        },
      },
    });

    const field = textbox();
    field.focus();
    await userEvent.keyboard("@al");
    await waitFor(() => expect(queryListbox()).not.toBeNull());
    events.length = 0;

    await userEvent.click(screen.getByRole("button", { name: "After" }));
    await nextTick();
    expect(queryListbox()).not.toBeNull();
    expect(events).toContain("openChange:false:outside-press");
    expect(events).toContain("update:open:false");

    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
    events.length = 0;

    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(queryListbox()).not.toBeNull();
    expect(events).toEqual(["openChange:false:escape-key", "update:open:false"]);

    events.length = 0;
    cancelNext = true;
    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(queryListbox()).not.toBeNull();
    expect(events).toEqual(["openChange:false:escape-key"]);

    events.length = 0;
    cancelNext = false;
    await userEvent.keyboard("{Escape}");
    await nextTick();
    await nextTick();
    events.length = 0;
    await view.rerender({ controlledOpen: false });
    await waitFor(() => expect(queryListbox()).toBeNull());
    expect(events).toEqual([]);

    await view.rerender({ controlledOpen: undefined });
    await userEvent.keyboard("i");
    await nextTick();
    expect(queryListbox()).toBeNull();
  });
});

describe("JokiTriggerMenu choosing and undo", () => {
  test("Enter inserts the highlighted match with a space, Tab accepts while keeping focus, and mid-text insertion preserves suffix", async () => {
    render(TriggerMenuFixture);
    const field = textbox();
    field.focus();
    await userEvent.keyboard("hi @car");
    await waitFor(() => expect(highlightedText()).toBe("Carol White"));

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(field.value).toBe("hi @Carol White "));
    expect(queryListbox()).toBeNull();
    expect(selectedOutput().textContent).toBe("@:carol");
    expect(document.activeElement).toBe(field);

    await userEvent.clear(field);
    await userEvent.keyboard("@bo");
    await waitFor(() => expect(queryListbox()).not.toBeNull());
    await userEvent.keyboard("{Tab}");
    await waitFor(() => expect(field.value).toBe("@Bob Jones "));
    expect(document.activeElement).toBe(field);

    field.value = "hi  there";
    field.setSelectionRange(3, 3);
    await userEvent.keyboard("@al");
    await waitFor(() => expect(queryListbox()).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(field.value).toBe("hi @Alice Smith  there"));
  });

  test("arrow keys move the highlight and wrap, and a disabled item cannot be chosen", async () => {
    render(TriggerMenuFixture);
    const field = textbox();
    field.focus();
    await userEvent.keyboard("@");
    await waitFor(() => expect(highlightedText()).toBe("Alice Smith"));

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(highlightedText()).toBe("Bob Jones"));
    expect(field.getAttribute("aria-activedescendant")).toBe(option("Bob Jones").id);
    expect(option("Bob Jones").getAttribute("data-highlighted")).toBe("");
    expect(option("Bob Jones").getAttribute("aria-selected")).toBe("true");
    expect(option("Bob Jones").hasAttribute("data-state")).toBe(false);
    expect(option("Alice Smith").hasAttribute("data-state")).toBe(false);

    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    await waitFor(() => expect(highlightedText()).toBe("山田太郎"));

    await userEvent.keyboard("dan");
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["Dan Brown"]));
    expect(highlightedText()).toBeNull();
    await userEvent.keyboard("{Enter}");
    await nextTick();
    expect(field.value).toBe("@dan");
    expect(queryListbox()).not.toBeNull();
    await userEvent.keyboard("{Tab}");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "After" })));
  });

  test("clicking an item inserts it and keeps focus and caret in the field", async () => {
    render(TriggerMenuFixture);
    const field = textbox();
    field.focus();
    await userEvent.keyboard("hi @");
    await waitFor(() => expect(queryListbox()).not.toBeNull());

    await userEvent.click(option("Bob Jones"));
    await waitFor(() => expect(field.value).toBe("hi @Bob Jones "));
    expect(document.activeElement).toBe(field);
    await userEvent.keyboard("x");
    await waitFor(() => expect(field.value).toBe("hi @Bob Jones x"));
  });

  test("Undo restores the typed query after choosing in both uncontrolled and controlled fields", async () => {
    const uncontrolled = render(TriggerMenuFixture);
    const field = textbox();
    field.focus();
    await userEvent.keyboard("hi @al");
    await waitFor(() => expect(queryListbox()).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(field.value).toBe("hi @Alice Smith "));

    await userEvent.keyboard("{Control>}z{/Control}");
    await waitFor(() => expect(field.value).toBe("hi @al"));
    uncontrolled.unmount();

    render(TriggerMenuFixture, { props: { controlled: true } });
    const controlledField = textbox();
    controlledField.focus();
    await userEvent.keyboard("hi #DEM-12");
    await waitFor(() => expect(queryListbox()).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => {
      expect(controlledField.value).toBe("hi #DEM-12 ");
      expect(screen.getByTestId("model-value").textContent).toBe("hi #DEM-12 ");
    });
    await userEvent.keyboard("{Control>}z{/Control}");
    await waitFor(() => expect(controlledField.value).toBe("hi #DEM-12"));
  });

  test("select details allow custom insertion and preventDefault", async () => {
    render(TriggerMenuFixture, {
      props: {
        onSelectHook: (item: DemoItem, details: TriggerMenuSelectDetails<DemoItem>) => {
          details.insert(`[${item.value}] `);
        },
      },
    });
    const field = textbox();
    field.focus();
    await userEvent.keyboard("see @al");
    await waitFor(() => expect(queryListbox()).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(field.value).toBe("see [alice] "));
  });
});

describe("JokiTriggerMenu dismissing and reopening", () => {
  test("Escape dismisses the match, keeps it closed through edits, and Ctrl+Space reopens it", async () => {
    render(TriggerMenuFixture);
    const field = textbox();
    field.focus();
    await userEvent.keyboard("@al");
    await waitFor(() => expect(queryListbox()).not.toBeNull());

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(queryListbox()).toBeNull());
    expect(field.value).toBe("@al");
    expect(document.activeElement).toBe(field);
    expect(openOutput().textContent).toBe("false:escape-key");

    await userEvent.keyboard("{ArrowLeft}{ArrowRight}ice");
    await nextTick();
    expect(queryListbox()).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "After" }));
    await userEvent.click(field);
    await userEvent.keyboard("{End}{Backspace}");
    await nextTick();
    expect(queryListbox()).toBeNull();

    await userEvent.keyboard("{Control>} {/Control}");
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["Alice Smith"]));
    expect(openOutput().textContent).toBe("true:shortcut");
    expect(screen.getByLabelText("Query").textContent).toBe("alic:shortcut");
  });

  test("a new trigger after a dismissed one opens, and deleting and retyping the trigger opens it again", async () => {
    render(TriggerMenuFixture);
    const field = textbox();
    field.focus();
    await userEvent.keyboard("@al");
    await waitFor(() => expect(queryListbox()).not.toBeNull());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(queryListbox()).toBeNull());

    await userEvent.keyboard(" @bo");
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["Bob Jones"]));

    await userEvent.clear(field);
    await userEvent.keyboard("@");
    await waitFor(() => expect(queryListbox()).not.toBeNull());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(queryListbox()).toBeNull());
    await userEvent.keyboard("{Backspace}@");
    await waitFor(() => expect(queryListbox()).not.toBeNull());
  });

  test("moving the caret out of the match or clicking outside closes the list", async () => {
    render(TriggerMenuFixture);
    const field = textbox();
    field.focus();
    await userEvent.keyboard("hi @al");
    await waitFor(() => expect(queryListbox()).not.toBeNull());

    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}");
    await waitFor(() => expect(queryListbox()).toBeNull());
    expect(openOutput().textContent).toBe("false:caret-move");

    await userEvent.clear(field);
    await userEvent.keyboard("@al");
    await waitFor(() => expect(queryListbox()).not.toBeNull());

    await userEvent.click(screen.getByRole("button", { name: "After" }));
    await waitFor(() => expect(queryListbox()).toBeNull());
  });
});

describe("JokiTriggerMenu async options", () => {
  test("a newer query aborts the older load and only the latest results land", async () => {
    const requests: { query: string; signal: AbortSignal; resolve: (items: readonly DemoItem[]) => void }[] = [];
    const loader = (query: string, { signal }: { readonly signal: AbortSignal }) =>
      new Promise<readonly DemoItem[]>((resolve) => {
        requests.push({ query, signal, resolve });
      });

    render(TriggerMenuFixture, { props: { issueLoader: loader } });
    const field = textbox();
    field.focus();
    await userEvent.keyboard("#e");
    await waitFor(() => expect(requests.some((r) => r.query === "e")).toBe(true));
    expect(listbox().getAttribute("aria-busy")).toBe("true");

    const reqE = requests.find((r) => r.query === "e")!;
    await userEvent.keyboard("{Backspace}d");
    await waitFor(() => expect(requests.some((r) => r.query === "d")).toBe(true));
    expect(reqE.signal.aborted).toBe(true);

    const reqD = requests.find((r) => r.query === "d")!;
    reqE.resolve(ISSUES.filter((item) => item.label.includes("e")));
    await nextTick();
    expect(options()).toHaveLength(0);

    reqD.resolve(ISSUES.filter((item) => item.label === "design"));
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["design"]));
    expect(listbox().hasAttribute("aria-busy")).toBe(false);
  });

  test("Escape aborts an in-flight load and late resolution does not reopen", async () => {
    let captured: { signal: AbortSignal; resolve: (items: readonly DemoItem[]) => void } | undefined;
    const loader = (_query: string, { signal }: { readonly signal: AbortSignal }) =>
      new Promise<readonly DemoItem[]>((resolve) => {
        captured = { signal, resolve };
      });

    render(TriggerMenuFixture, { props: { issueLoader: loader } });
    const field = textbox();
    field.focus();
    await userEvent.keyboard("#d");
    await waitFor(() => expect(captured).toBeDefined());

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(queryListbox()).toBeNull());
    expect(captured!.signal.aborted).toBe(true);

    captured!.resolve(ISSUES);
    await nextTick();
    expect(queryListbox()).toBeNull();
  });

  test("loader rejection enters error status cleanly and Ctrl+Space retries the same query", async () => {
    let attempts = 0;
    const loader = (query: string) => {
      if (query === "d") {
        attempts += 1;
        if (attempts === 1) return Promise.reject(new Error("network"));
      }
      return Promise.resolve(ISSUES.filter((item) => item.label === "design"));
    };
    render(TriggerMenuFixture, { props: { issueLoader: loader, showEmpty: true } });
    const field = textbox();
    field.focus();
    await userEvent.keyboard("#d");
    await waitFor(() => expect(screen.getByTestId("async-status").textContent).toBe("error"));

    await userEvent.keyboard("{Control>} {/Control}");
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["design"]));
    expect(screen.getByTestId("async-status").textContent).toBe("idle");
  });

  test("loader rejection without JokiTriggerMenuEmpty stays open without closing when openChange cancels", async () => {
    const closedEvents: string[] = [];
    let visibleBeforeCancel = false;
    const loader = () => Promise.reject(new Error("network"));
    render(TriggerMenuFixture, {
      props: {
        issueLoader: loader,
        showEmpty: false,
        onOpenChangeHook: (open: boolean, details: TriggerMenuOpenChangeDetails) => {
          if (!open) {
            const box = queryListbox();
            visibleBeforeCancel = box !== null && !box.hasAttribute("hidden");
            closedEvents.push(details.reason);
            details.cancel();
          }
        },
      },
    });
    const field = textbox();
    field.focus();
    await userEvent.keyboard("#");
    await waitFor(() => expect(screen.getByTestId("async-status").textContent).toBe("error"));
    await waitFor(() => expect(closedEvents).toEqual(["input-change"]));
    expect(visibleBeforeCancel).toBe(true);
    expect(queryListbox()).not.toBeNull();
    expect(listbox().hasAttribute("hidden")).toBe(false);
  });

  test("canceled close on invalidated async match aborts in-flight load and ignores late resolution", async () => {
    let captured: { signal: AbortSignal; resolve: (items: readonly DemoItem[]) => void } | undefined;
    const loader = (_query: string, { signal }: { readonly signal: AbortSignal }) =>
      new Promise<readonly DemoItem[]>((resolve) => {
        captured = { signal, resolve };
      });

    render(TriggerMenuFixture, {
      props: {
        issueLoader: loader,
        onOpenChangeHook: (open: boolean, details: TriggerMenuOpenChangeDetails) => {
          if (!open) details.cancel();
        },
      },
    });
    const field = textbox();
    field.focus();
    await userEvent.keyboard("#d");
    await waitFor(() => expect(captured).toBeDefined());

    await userEvent.keyboard(" ");
    await nextTick();
    expect(captured!.signal.aborted).toBe(true);
    expect(queryListbox()).not.toBeNull();

    captured!.resolve(ISSUES);
    await nextTick();
    expect(options()).toHaveLength(0);
    await userEvent.keyboard("{Enter}");
    await nextTick();
    expect(field.value).toBe("#d ");
  });
});

describe("JokiTriggerMenu input variants, SSR, hydration, and WAI-ARIA pattern", () => {
  test("works with <input>, JokiTriggerMenuList wrapper, and JokiField SSR + hydration", async () => {
    const view = render(TriggerMenuFixture, { props: { as: "input", useListWrapper: true } });
    const input = combobox();
    expect(input.getAttribute("aria-expanded")).toBe("false");
    input.focus();
    await userEvent.keyboard("@bo");
    await waitFor(() => expect(options().map((el) => el.textContent?.trim())).toEqual(["Bob Jones"]));
    expect(input.getAttribute("aria-expanded")).toBe("true");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(input.value).toBe("@Bob Jones "));
    expect(input.getAttribute("aria-expanded")).toBe("false");
    view.unmount();

    const html = await renderToHtml("./fixtures/SsrTriggerMenuFixture.vue");
    expect(html).toContain("Description");
    expect(html).toContain("Draft");
    expect(html).not.toContain('role="listbox"');

    const hydrated = await hydrate(SsrTriggerMenuFixture, { html });
    const descField = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Description" });
    descField.focus();
    descField.setSelectionRange(descField.value.length, descField.value.length);
    await userEvent.keyboard(" #DEM-12");
    await waitFor(() => expect(screen.getByRole("listbox", { name: "Description" })).toBeTruthy());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(descField.value).toBe("Draft #DEM-12 "));
    hydrated.unmount();
  });

  test.each([
    { as: "textarea" as const, controlled: false, acceptUpdate: true, preEdit: "Draft typed", expected: "Draft typed" },
    { as: "textarea" as const, controlled: false, acceptUpdate: true, preEdit: "", expected: "" },
    { as: "textarea" as const, controlled: true, acceptUpdate: true, preEdit: "Draft typed", expected: "Draft typed" },
    { as: "textarea" as const, controlled: true, acceptUpdate: true, preEdit: "", expected: "" },
    { as: "textarea" as const, controlled: true, acceptUpdate: false, preEdit: "Draft rejected", expected: "Draft" },
    { as: "input" as const, controlled: false, acceptUpdate: true, preEdit: "Draft typed", expected: "Draft typed" },
    { as: "input" as const, controlled: false, acceptUpdate: true, preEdit: "", expected: "" },
    { as: "input" as const, controlled: true, acceptUpdate: true, preEdit: "Draft typed", expected: "Draft typed" },
    { as: "input" as const, controlled: true, acceptUpdate: false, preEdit: "Draft rejected", expected: "Draft" },
  ])(
    "JokiTriggerMenuInput ($as, controlled=$controlled, accept=$acceptUpdate) adopts pre-hydration edit '$preEdit' -> '$expected'",
    async ({ as, controlled, acceptUpdate, preEdit, expected }) => {
      const html = await renderToHtml("./fixtures/SsrTriggerMenuFixture.vue", {
        as,
        controlled,
        acceptUpdate,
        initialValue: "Draft",
      });
      const hydrated = await hydrate(SsrTriggerMenuFixture, {
        html,
        props: { as, controlled, acceptUpdate, initialValue: "Draft" },
        beforeHydrate(container) {
          const el = container.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea")!;
          el.value = preEdit;
        },
      });
      const el = hydrated.container.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea")!;
      await waitFor(() => expect(el.value).toBe(expected));
      if (acceptUpdate) {
        expect(screen.getByTestId("ssr-model").textContent).toBe(expected);
      } else {
        expect(screen.getByTestId("ssr-model").textContent).toBe("Draft");
      }
      hydrated.unmount();
    },
  );

  test("parts rendered outside JokiTriggerMenu throw a clear error", () => {
    expect(() => render(JokiTriggerMenuInput)).toThrow("<JokiTriggerMenuInput> must be used inside <JokiTriggerMenu>");
    expect(() => render(JokiTriggerMenuContent)).toThrow(
      "<JokiTriggerMenuContent> must be used inside <JokiTriggerMenu>",
    );
    expect(() => render(JokiTriggerMenuList)).toThrow("<JokiTriggerMenuList> must be used inside <JokiTriggerMenu>");
    expect(() => render(JokiTriggerMenuItem, { props: { index: 0 } })).toThrow(
      "<JokiTriggerMenuItem> must be used inside <JokiTriggerMenu>",
    );
    expect(() => render(JokiTriggerMenuEmpty)).toThrow("<JokiTriggerMenuEmpty> must be used inside <JokiTriggerMenu>");
    expect(() => render(JokiTriggerMenuStatus)).toThrow(
      "<JokiTriggerMenuStatus> must be used inside <JokiTriggerMenu>",
    );
  });

  test("passes the trigger-menu WAI-ARIA pattern check for <textarea> and <input> in both directions", async () => {
    await checkPatternInBothDirections("trigger-menu", async (container) => {
      render(TriggerMenuFixture, { container });
      const field = textbox();
      field.focus();
      await userEvent.keyboard("@");
      await waitFor(() => expect(queryListbox()).not.toBeNull());
    });

    await checkPatternInBothDirections("trigger-menu", async (container) => {
      render(TriggerMenuFixture, { container, props: { as: "input" } });
      const field = combobox();
      field.focus();
      await userEvent.keyboard("@");
      await waitFor(() => expect(queryListbox()).not.toBeNull());
    });
  });
});
