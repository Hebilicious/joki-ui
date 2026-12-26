import { render, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";
import type { TokenInsert, TriggerDefinition, TriggerMenuSelectDetails } from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import AdapterTriggerMenuFixture from "./fixtures/AdapterTriggerMenuFixture.vue";
import type { DemoItem } from "./fixtures/demo-data.js";
import { createHarnessEditor } from "./fixtures/harness-editor.js";

const TRIGGERS: readonly TriggerDefinition<DemoItem>[] = [
  {
    char: "@",
    items: [
      { value: "alice", label: "Alice" },
      { value: "bob", label: "Bob" },
    ],
  },
  {
    char: "#",
    type: "file",
    items: [
      { value: "readme", label: "README.md" },
      { value: "pkg", label: "package.json" },
    ],
  },
  {
    char: "/",
    boundary: "start",
    items: [
      { value: "send", label: "send", after: "submit" },
      { value: "draft", label: "draft", after: "compose" },
    ],
  },
];

describe("JokiTriggerMenu with TextEditorAdapter", () => {
  test("binds via injected TEXT_EDITOR, anchors at rectAt, manages ARIA without aria-expanded, and inserts tokens with data.trigger", async () => {
    const harness = createHarnessEditor({ tokens: true });
    const view = render(AdapterTriggerMenuFixture, {
      props: { mode: "injected", adapter: harness.adapter, triggers: TRIGGERS },
    });
    harness.mount(view.container);
    await nextTick();

    expect(harness.element.getAttribute("aria-autocomplete")).toBe("list");
    expect(harness.element.getAttribute("aria-haspopup")).toBe("listbox");
    expect(harness.element.hasAttribute("aria-expanded")).toBe(false);
    expect(harness.element.hasAttribute("aria-controls")).toBe(false);
    expect(harness.element.getAttribute("data-state")).toBe("empty");

    harness.element.focus();
    harness.setRect({ x: 220, y: 110, width: 0, height: 22 });

    harness.setText("hi @a", { user: false });
    await nextTick();
    expect(screen.queryByRole("listbox")).toBeNull();

    harness.setText("hi ", { user: false });
    harness.setComposing(true);
    harness.setText("hi @al", { user: true });
    await nextTick();
    expect(screen.queryByRole("listbox")).toBeNull();
    harness.setComposing(false);
    await waitFor(() =>
      expect(screen.queryAllByRole("option").map((el) => el.textContent?.trim())).toEqual(["Alice"]),
    );

    harness.setText("hi @", { user: true });
    await waitFor(() => expect(screen.queryAllByRole("option")).toHaveLength(2));

    const listbox = screen.getByRole("listbox", { name: "Prompt" });
    expect(harness.element.getAttribute("aria-controls")).toBe(listbox.id);
    expect(harness.element.hasAttribute("aria-expanded")).toBe(false);
    expect(harness.element.getAttribute("data-state")).toBe("filled");

    await waitFor(() => {
      const box = listbox.getBoundingClientRect();
      expect(Math.abs(box.left - 220)).toBeLessThanOrEqual(2);
      expect(box.top).toBeGreaterThanOrEqual(130);
    });

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(harness.element.getAttribute("aria-activedescendant")).toBe(screen.getByRole("option", { name: "Bob" }).id),
    );

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(harness.editorEnters).toHaveLength(0);
    expect(harness.replacements[0]).toEqual({
      range: { start: 3, end: 4 },
      content: {
        type: "mention",
        value: "bob",
        label: "Bob",
        data: { trigger: "@" },
      },
      options: undefined,
    });

    await userEvent.keyboard("{Enter}");
    expect(harness.editorEnters).toHaveLength(1);

    harness.setText("check #re", { user: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(harness.replacements[1]).toEqual({
      range: { start: 6, end: 9 },
      content: {
        type: "file",
        value: "readme",
        label: "README.md",
        data: { trigger: "#" },
      },
      options: undefined,
    });

    await view.rerender({ showMenu: false });
    await nextTick();
    expect(harness.element.hasAttribute("aria-autocomplete")).toBe(false);
    expect(harness.element.hasAttribute("aria-haspopup")).toBe(false);
    expect(harness.element.hasAttribute("aria-controls")).toBe(false);
    harness.dispose();
  });

  test("binds via explicit editor prop, forwards pending promises from onSelect, handles after: submit, and honors combobox aria-expanded", async () => {
    const harness = createHarnessEditor({ tokens: true, role: "combobox" });
    let resolvePending!: (patch: Partial<TokenInsert>) => void;
    const pendingPromise = new Promise<Partial<TokenInsert>>((resolve) => {
      resolvePending = resolve;
    });

    const view = render(AdapterTriggerMenuFixture, {
      props: {
        mode: "prop",
        adapter: harness.adapter,
        triggers: TRIGGERS,
        onSelect: (item: DemoItem) => (item.value === "alice" ? pendingPromise : undefined),
      },
    });
    harness.mount(view.container);
    await nextTick();

    expect(harness.element.getAttribute("aria-expanded")).toBe("false");
    harness.element.focus();
    harness.setText("@al", { user: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());
    expect(harness.element.getAttribute("aria-expanded")).toBe("true");

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(harness.element.getAttribute("aria-expanded")).toBe("false");
    expect(harness.replacements[0]?.options?.pending).toBe(pendingPromise);
    resolvePending({ label: "Alice Resolved" });
    await pendingPromise;

    harness.setText("/se", { user: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());
    await userEvent.keyboard("{Tab}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(harness.submits).toHaveLength(0);

    harness.setText("/se", { user: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(harness.submits).toHaveLength(1);
    expect(harness.submits[0]).toBeInstanceOf(KeyboardEvent);

    harness.setText("@al", { user: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());
    harness.setCaret(0);
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());

    harness.dispose();
  });

  test("custom details.insert(token) forwards pending promises, closed ShadowRoot keydown works, and native field precedence hands off cleanly", async () => {
    const customPending = Promise.resolve<Partial<TokenInsert>>({ label: "Custom Resolved" });
    const harness = createHarnessEditor({ tokens: true });
    const host = document.createElement("div");
    const closedShadow = host.attachShadow({ mode: "closed" });

    const view = render(AdapterTriggerMenuFixture, {
      props: {
        mode: "prop",
        adapter: harness.adapter,
        triggers: TRIGGERS,
        onSelect: (item: DemoItem, details: TriggerMenuSelectDetails<DemoItem>) => {
          details.insert({ type: "custom", value: item.value, label: `Custom ${item.label}` });
          return customPending;
        },
      },
    });
    view.container.prepend(host);
    harness.mount(closedShadow);
    await nextTick();

    harness.element.focus();
    harness.setText("@", { user: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(harness.element.getAttribute("aria-activedescendant")).toBe(screen.getByRole("option", { name: "Bob" }).id),
    );
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(harness.replacements[0]).toEqual({
      range: { start: 0, end: 1 },
      content: { type: "custom", value: "bob", label: "Custom Bob" },
      options: { pending: customPending },
    });

    await view.rerender({ showInput: true });
    await nextTick();
    expect(harness.element.hasAttribute("aria-autocomplete")).toBe(false);
    const nativeField = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Native" });
    nativeField.focus();
    await userEvent.keyboard("@al");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());

    await view.rerender({ showInput: false });
    await nextTick();
    expect(harness.element.getAttribute("aria-autocomplete")).toBe("list");
    harness.element.focus();
    harness.setText("@bo", { user: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());

    harness.dispose();
    host.remove();
  });

  test("handles async details.insert(token) after preventDefault and keyboard/focus events inside a same-origin iframe", async () => {
    const iframe = document.createElement("iframe");
    document.body.append(iframe);
    const iframeDoc = iframe.contentDocument!;
    const iframeWin: unknown = iframe.contentWindow;
    if (
      iframeWin === null ||
      typeof iframeWin !== "object" ||
      !("KeyboardEvent" in iframeWin) ||
      !("FocusEvent" in iframeWin) ||
      !("PointerEvent" in iframeWin) ||
      typeof iframeWin.KeyboardEvent !== "function" ||
      typeof iframeWin.FocusEvent !== "function" ||
      typeof iframeWin.PointerEvent !== "function"
    ) {
      throw new Error("expected iframe window with KeyboardEvent, FocusEvent, and PointerEvent constructors");
    }
    const IframeKeyboardEvent = iframeWin.KeyboardEvent as typeof KeyboardEvent;
    const IframeFocusEvent = iframeWin.FocusEvent as typeof FocusEvent;
    const IframePointerEvent = iframeWin.PointerEvent as typeof PointerEvent;
    const harness = createHarnessEditor({ tokens: true, doc: iframeDoc });
    const replacementHarness = createHarnessEditor({ tokens: true });
    let resolveAsyncInsert!: () => void;
    const asyncInsertDone = new Promise<void>((resolve) => {
      resolveAsyncInsert = resolve;
    });
    const lateInserts: (() => void)[] = [];
    let selectCount = 0;

    const view = render(AdapterTriggerMenuFixture, {
      props: {
        mode: "prop",
        adapter: harness.adapter,
        triggers: TRIGGERS,
        onSelect: (item: DemoItem, details: TriggerMenuSelectDetails<DemoItem>) => {
          selectCount += 1;
          details.preventDefault();
          if (selectCount === 1) {
            void Promise.resolve().then(() => {
              details.insert({ type: "async", value: item.value, label: `Async ${item.label}` });
              resolveAsyncInsert();
            });
          } else {
            lateInserts.push(() => details.insert({ type: "stale", value: item.value, label: "Stale" }));
          }
        },
      },
    });
    harness.mount(iframeDoc.body);
    await nextTick();

    harness.element.focus();
    harness.setText("@", { user: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());

    harness.element.dispatchEvent(new IframeKeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    await waitFor(() =>
      expect(harness.element.getAttribute("aria-activedescendant")).toBe(screen.getByRole("option", { name: "Bob" }).id),
    );
    harness.element.dispatchEvent(new IframeKeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await asyncInsertDone;
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(harness.replacements[0]).toEqual({
      range: { start: 0, end: 1 },
      content: { type: "async", value: "bob", label: "Async Bob" },
      options: undefined,
    });

    harness.setText("@", { user: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());
    harness.element.dispatchEvent(new IframeFocusEvent("focusout", { bubbles: true, relatedTarget: null }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());

    const iframeOutside = iframeDoc.createElement("button");
    iframeDoc.body.append(iframeOutside);
    harness.setText("@", { user: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());
    iframeOutside.dispatchEvent(new IframePointerEvent("pointerdown", { bubbles: true }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());

    harness.setText("@", { user: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());
    screen.getByRole("button", { name: "After" }).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());

    harness.setText("@", { user: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());
    harness.element.dispatchEvent(new IframeKeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await view.rerender({ adapter: replacementHarness.adapter });
    await nextTick();
    expect(lateInserts).toHaveLength(1);
    lateInserts[0]!();
    expect(replacementHarness.replacements).toHaveLength(0);

    view.unmount();
    harness.dispose();
    replacementHarness.dispose();
    iframe.remove();
  });

  test("passes the trigger-menu WAI-ARIA pattern check on a contenteditable role=textbox host in both directions", async () => {
    const cleanups: (() => void)[] = [];
    try {
      await checkPatternInBothDirections("trigger-menu", async (container) => {
        const harness = createHarnessEditor({ tokens: true });
        cleanups.push(() => harness.dispose());
        render(AdapterTriggerMenuFixture, {
          container,
          props: { mode: "injected", adapter: harness.adapter, triggers: TRIGGERS },
        });
        harness.mount(container);
        await nextTick();
        harness.element.focus();
        harness.setText("@", { user: true });
        await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeNull());
      });
    } finally {
      for (const cleanup of cleanups) cleanup();
    }
  });
});
