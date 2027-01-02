import { hydrate, render, renderToHtml, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test, vi } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import ControlledTextarea from "./fixtures/ControlledTextarea.vue";
import SsrTextareaFixture from "./fixtures/SsrTextareaFixture.vue";
import TextareaFixture from "./fixtures/TextareaFixture.vue";
import UndefinedModelTextarea from "./fixtures/UndefinedModelTextarea.vue";

function describedText(el: Element): string {
  const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  return ids
    .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
}

function heightOf(el: HTMLElement): number {
  return Math.round(el.getBoundingClientRect().height);
}

describe("JokiTextarea with JokiField", () => {
  test("the label names the textarea, the description describes it, validation and focus() wire through useFieldControl", async () => {
    const view = render(TextareaFixture, { props: { required: true } });
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" });

    expect(textarea.tagName).toBe("TEXTAREA");
    expect(textarea.name).toBe("notes");
    expect(textarea.hasAttribute("data-required")).toBe(true);
    expect(textarea.hasAttribute("data-filled")).toBe(false);
    await waitFor(() => expect(describedText(textarea)).toBe("Add any extra details."));

    await userEvent.click(screen.getByText("Notes"));
    expect(document.activeElement).toBe(textarea);
    await waitFor(() => expect(textarea.hasAttribute("data-focused")).toBe(true));

    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(textarea.getAttribute("aria-invalid")).toBe("true"));
    expect(describedText(textarea)).toBe("Add any extra details. Notes are required.");

    await userEvent.click(screen.getByRole("button", { name: "Write multiline" }));
    await waitFor(() => expect(textarea.hasAttribute("aria-invalid")).toBe(false));
    expect(textarea.hasAttribute("data-filled")).toBe(true);
    expect(textarea.hasAttribute("data-valid")).toBe(true);

    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.click(screen.getByRole("button", { name: "Focus textarea" }));
    expect(document.activeElement).toBe(textarea);

    await view.rerender({ disabled: true, required: true });
    await waitFor(() => expect(textarea.disabled).toBe(true));
    expect(textarea.hasAttribute("data-disabled")).toBe(true);
  });
});

describe("JokiTextarea autoResize", () => {
  test("grows with its text and shrinks back", async () => {
    render(TextareaFixture, { props: { autoResize: true } });
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" });
    const baseHeight = heightOf(textarea);

    await userEvent.click(textarea);
    await userEvent.keyboard("Line 1{Enter}Line 2{Enter}Line 3{Enter}Line 4{Enter}Line 5");
    await waitFor(() => expect(heightOf(textarea)).toBeGreaterThan(baseHeight + 40));
    const grownHeight = heightOf(textarea);

    await userEvent.clear(textarea);
    await waitFor(() => expect(heightOf(textarea)).toBeLessThan(grownHeight - 40));
    expect(heightOf(textarea)).toBeLessThanOrEqual(baseHeight + 2);
  });

  test("stops at its max height and scrolls", async () => {
    render(TextareaFixture, { props: { autoResize: true, maxHeight: "90px" } });
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" });

    await userEvent.click(textarea);
    await userEvent.keyboard("1{Enter}2{Enter}3{Enter}4{Enter}5{Enter}6{Enter}7{Enter}8{Enter}9{Enter}10");
    await waitFor(() => {
      expect(heightOf(textarea)).toBeLessThanOrEqual(90);
      expect(textarea.scrollHeight).toBeGreaterThan(textarea.clientHeight);
    });
    textarea.scrollTop = 40;
    expect(textarea.scrollTop).toBeGreaterThan(0);
  });

  test("shrinks back when a reset empties it (controlled and uncontrolled)", async () => {
    const view = render(TextareaFixture, { props: { autoResize: true, controlled: true } });
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" });
    const baseHeight = heightOf(textarea);

    await userEvent.click(textarea);
    await userEvent.keyboard("One{Enter}Two{Enter}Three{Enter}Four");
    await waitFor(() => expect(heightOf(textarea)).toBeGreaterThan(baseHeight + 30));
    expect(textarea.hasAttribute("data-filled")).toBe(true);

    const form = screen.getByTestId<HTMLFormElement>("textarea-form");
    const prevent = (event: Event) => event.preventDefault();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    form.addEventListener("reset", prevent);
    try {
      form.reset();
      vi.runAllTimers();
      await nextTick();
      expect(textarea.value).toBe("One\nTwo\nThree\nFour");
    } finally {
      form.removeEventListener("reset", prevent);
      vi.useRealTimers();
    }

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => {
      expect(textarea.value).toBe("");
      expect(screen.getByTestId("model-value").textContent).toBe("");
      expect(textarea.hasAttribute("data-filled")).toBe(false);
      expect(heightOf(textarea)).toBeLessThanOrEqual(baseHeight + 2);
    });

    view.unmount();

    render(TextareaFixture, { props: { autoResize: true, controlled: false, defaultValue: "Draft" } });
    const uncontrolled = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" });
    const defaultHeight = heightOf(uncontrolled);

    await userEvent.click(uncontrolled);
    await userEvent.keyboard("{Enter}Line 2{Enter}Line 3{Enter}Line 4");
    await waitFor(() => expect(heightOf(uncontrolled)).toBeGreaterThan(defaultHeight + 30));

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => {
      expect(uncontrolled.value).toBe("Draft");
      expect(uncontrolled.hasAttribute("data-filled")).toBe(true);
      expect(heightOf(uncontrolled)).toBeLessThanOrEqual(defaultHeight + 2);
    });
  });

  test("follows text written from code (v-model and direct DOM value)", async () => {
    render(TextareaFixture, { props: { autoResize: true, controlled: true } });
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" });
    const baseHeight = heightOf(textarea);

    await userEvent.click(screen.getByRole("button", { name: "Write multiline" }));
    await waitFor(() => expect(heightOf(textarea)).toBeGreaterThan(baseHeight + 40));

    await userEvent.click(screen.getByRole("button", { name: "Clear from code" }));
    await waitFor(() => expect(heightOf(textarea)).toBeLessThanOrEqual(baseHeight + 2));

    textarea.value = "A\nB\nC\nD\nE";
    await waitFor(() => expect(heightOf(textarea)).toBeGreaterThan(baseHeight + 40));
  });

  test("JS fallback grows, shrinks, caps at max-height, follows code writes and reset when field-sizing is unsupported", async () => {
    const originalSupports = CSS.supports.bind(CSS);
    const spy = vi.spyOn(CSS, "supports").mockImplementation((...args: Parameters<typeof CSS.supports>) => {
      if (args[0] === "field-sizing") return false;
      return originalSupports(...args);
    });
    const styleSheet = document.createElement("style");
    styleSheet.textContent = "textarea { field-sizing: fixed !important; }";
    document.head.appendChild(styleSheet);

    try {
      const view = render(TextareaFixture, { props: { autoResize: true, maxHeight: "96px", controlled: true } });
      const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" });
      const baseHeight = heightOf(textarea);

      await userEvent.click(screen.getByRole("button", { name: "Write multiline" }));
      await waitFor(() => {
        expect(textarea.style.height).toMatch(/^\d+(\.\d+)?px$/);
        expect(heightOf(textarea)).toBeGreaterThan(baseHeight + 30);
      });
      expect(heightOf(textarea)).toBeLessThanOrEqual(96);

      textarea.value = "1\n2\n3\n4\n5\n6\n7\n8\n9\n10";
      await waitFor(() => {
        expect(heightOf(textarea)).toBeLessThanOrEqual(96);
        expect(textarea.scrollHeight).toBeGreaterThan(textarea.clientHeight);
      });

      await userEvent.click(screen.getByRole("button", { name: "Reset" }));
      await waitFor(() => {
        expect(textarea.value).toBe("");
        expect(heightOf(textarea)).toBeLessThanOrEqual(baseHeight + 2);
      });

      await view.rerender({ autoResize: false, maxHeight: "96px", controlled: true });
      await waitFor(() => expect(textarea.style.height).toBe(""));
    } finally {
      styleSheet.remove();
      spy.mockRestore();
    }
  });
});

describe("JokiTextarea controlled editing edge cases", () => {
  test("v-model.trim keeps whitespace while typing and parent transforms preserve mid-text caret position", async () => {
    const trimmed = shallowRef("hello");
    const trimView = render(
      withProps(ControlledTextarea, () => ({
        modelValue: trimmed.value,
        modelModifiers: { trim: true },
        "onUpdate:modelValue": (next: string) => {
          trimmed.value = next.trim();
        },
      })),
    );
    const trimEl = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
    expect(trimEl.hasAttribute("modelmodifiers")).toBe(false);
    await userEvent.click(trimEl);
    trimEl.setSelectionRange(trimEl.value.length, trimEl.value.length);
    await userEvent.keyboard(" world");
    await nextTick();
    expect(trimmed.value).toBe("hello world");
    expect(trimEl.value).toBe("hello world");
    await userEvent.keyboard("{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}");
    await nextTick();
    expect(trimmed.value).toBe("hello");
    expect(trimEl.value).toBe("hello ");
    trimView.unmount();

    const upper = shallowRef("AC");
    const upperView = render(
      withProps(ControlledTextarea, () => ({
        modelValue: upper.value,
        "onUpdate:modelValue": (next: string) => {
          upper.value = next.toUpperCase();
        },
      })),
    );
    const upperEl = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
    upperEl.focus();
    upperEl.setSelectionRange(1, 1);
    await userEvent.keyboard("b");
    await waitFor(() => expect(upperEl.value).toBe("ABC"));
    expect(upperEl.selectionStart).toBe(2);
    upperView.unmount();

    const capped = shallowRef("abc");
    render(
      withProps(ControlledTextarea, () => ({
        modelValue: capped.value,
        "onUpdate:modelValue": (next: string) => {
          capped.value = next.slice(0, 3);
        },
      })),
    );
    const cappedEl = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
    cappedEl.focus();
    cappedEl.setSelectionRange(1, 1);
    await userEvent.keyboard("X");
    await waitFor(() => expect(cappedEl.value).toBe("aXb"));
    expect(cappedEl.selectionStart).toBe(2);
  });

  test("mount does not overwrite a controlled model on CRLF normalization or SSR leading newline", async () => {
    const crlfUpdates: string[] = [];
    const crlf = shallowRef("a\r\nb");
    const crlfView = render(
      withProps(ControlledTextarea, () => ({
        modelValue: crlf.value,
        "onUpdate:modelValue": (next: string) => {
          crlfUpdates.push(next);
          crlf.value = next;
        },
      })),
    );
    await nextTick();
    expect(crlfUpdates).toEqual([]);
    expect(crlf.value).toBe("a\r\nb");
    crlfView.unmount();

    const html = await renderToHtml("./fixtures/SsrTextareaFixture.vue", { initialText: "\nleading" });
    await hydrate(SsrTextareaFixture, { html, props: { initialText: "\nleading" } });
    expect(screen.getByTestId("ssr-model").textContent).toBe("\nleading");
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Summary" }).value).toBe("\nleading");
  });

  test("composing while uncontrolled does not block subsequent controlled modelValue updates", async () => {
    const model = shallowRef<string | undefined>(undefined);
    render(
      withProps(ControlledTextarea, () => ({
        modelValue: model.value,
        "onUpdate:modelValue": (next: string) => {
          model.value = next;
        },
      })),
    );
    const el = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
    el.focus();
    el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    el.value = "kana";
    el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "kana" }));
    await nextTick();

    model.value = "loaded from server";
    await waitFor(() => expect(el.value).toBe("loaded from server"));
  });
});

describe("JokiTextarea submit shortcuts and IME composition", () => {
  test("without a submit shortcut, Enter starts a new line and does not submit", async () => {
    render(TextareaFixture, { props: { submitOn: "none" } });
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" });

    await userEvent.click(textarea);
    await userEvent.keyboard("hello{Enter}world");
    expect(textarea.value).toBe("hello\nworld");
    expect(screen.getByTestId("form-submits").textContent).toBe("0");
  });

  test("with enter, Enter submits the form and Shift+Enter starts a new line", async () => {
    render(TextareaFixture, { props: { submitOn: "enter" } });
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" });

    await userEvent.click(textarea);
    await userEvent.keyboard("hello{Shift>}{Enter}{/Shift}world");
    expect(textarea.value).toBe("hello\nworld");
    expect(screen.getByTestId("form-submits").textContent).toBe("0");

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByTestId("form-submits").textContent).toBe("1"));
    expect(textarea.value).toBe("hello\nworld");
    expect(screen.getByTestId("form-data").textContent).toContain("notes=hello");
  });

  test("with enter and an @submit handler, Enter invokes @submit instead of form.requestSubmit()", async () => {
    render(TextareaFixture, { props: { submitOn: "enter", withSubmitHandler: true } });
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" });

    await userEvent.click(textarea);
    await userEvent.keyboard("ship it{Enter}");
    await waitFor(() => expect(screen.getByTestId("handler-submits").textContent).toBe("ship it"));
    expect(screen.getByTestId("form-submits").textContent).toBe("0");
    expect(textarea.value).toBe("ship it");
  });

  test("without a form or @submit handler, submitOn leaves Enter alone to add a new line", async () => {
    render(TextareaFixture, { props: { submitOn: "enter", withForm: false, withSubmitHandler: false } });
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Standalone notes" });

    await userEvent.click(textarea);
    await userEvent.keyboard("line 1{Enter}line 2");
    expect(textarea.value).toBe("line 1\nline 2");
  });

  test("with mod+enter, Enter starts a new line and Ctrl+Enter or Meta+Enter submits", async () => {
    render(TextareaFixture, { props: { submitOn: "mod+enter" } });
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" });

    await userEvent.click(textarea);
    await userEvent.keyboard("first{Enter}second");
    expect(textarea.value).toBe("first\nsecond");
    expect(screen.getByTestId("form-submits").textContent).toBe("0");

    await userEvent.keyboard("{Control>}{Shift>}{Enter}{/Shift}{/Control}");
    expect(screen.getByTestId("form-submits").textContent).toBe("0");

    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => expect(screen.getByTestId("form-submits").textContent).toBe("1"));

    await userEvent.keyboard("{Meta>}{Enter}{/Meta}");
    await waitFor(() => expect(screen.getByTestId("form-submits").textContent).toBe("2"));
  });

  test("Enter while an input method composes does not submit", async () => {
    render(TextareaFixture, { props: { submitOn: "enter" } });
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" });
    textarea.focus();

    const composing = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
      isComposing: true,
    });
    textarea.dispatchEvent(composing);
    expect(composing.defaultPrevented).toBe(false);
    expect(screen.getByTestId("form-submits").textContent).toBe("0");

    const safariPostComposition = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
      isComposing: false,
      keyCode: 229,
    });
    textarea.dispatchEvent(safariPostComposition);
    expect(safariPostComposition.defaultPrevented).toBe(false);
    expect(screen.getByTestId("form-submits").textContent).toBe("0");
  });
});

describe("JokiTextarea SSR and hydration", () => {
  test("server HTML renders textarea text content, field wiring, and field-sizing, and hydrates without mismatches", async () => {
    const html = await renderToHtml("./fixtures/SsrTextareaFixture.vue", {
      initialText: "Initial note",
      invalid: true,
    });

    const doc = new DOMParser().parseFromString(html, "text/html");
    const label = doc.querySelector("label");
    const textarea = doc.querySelector("textarea");
    expect(textarea).toBeTruthy();
    expect(label?.getAttribute("for")).toBeTruthy();
    expect(label?.getAttribute("for")).toBe(textarea?.id);
    expect(textarea?.getAttribute("name")).toBe("summary");
    expect(textarea?.hasAttribute("value")).toBe(false);
    expect(textarea?.textContent).toBe("Initial note");
    expect(textarea?.getAttribute("aria-invalid")).toBe("true");
    expect(textarea?.hasAttribute("data-filled")).toBe(true);
    expect(textarea?.getAttribute("style")).toContain("field-sizing");

    await hydrate(SsrTextareaFixture, {
      html,
      props: { initialText: "Initial note", invalid: true },
    });

    const hydrated = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Summary" });
    expect(hydrated.value).toBe("Initial note");
    await waitFor(() => expect(describedText(hydrated)).toBe("Keep it brief. Summary is required."));

    await userEvent.click(hydrated);
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => expect(screen.getByTestId("ssr-submitted").textContent).toBe("1"));

    await userEvent.keyboard("{Enter}Second line");
    expect(screen.getByTestId("ssr-model").textContent).toBe("Initial note\nSecond line");
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => {
      expect(hydrated.value).toBe("Initial note");
      expect(screen.getByTestId("ssr-model").textContent).toBe("Initial note");
    });
  });

  test("controlled hydration adopts text typed into the server-rendered textarea before mount", async () => {
    const html = await renderToHtml("./fixtures/SsrTextareaFixture.vue", { initialText: "" });

    await hydrate(SsrTextareaFixture, {
      html,
      props: { initialText: "" },
      beforeHydrate: (container) => {
        const preHydration = container.querySelector("textarea")!;
        preHydration.value = "Typed before JS loaded";
      },
    });

    const hydrated = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Summary" });
    expect(hydrated.value).toBe("Typed before JS loaded");
    await waitFor(() => expect(screen.getByTestId("ssr-model").textContent).toBe("Typed before JS loaded"));
  });

  test("typing in JokiTextarea with v-model starting as ref<string>() updates the bound ref", async () => {
    render(UndefinedModelTextarea);
    const bio = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Bio" });
    await userEvent.click(bio);
    await userEvent.type(bio, "Hello");
    await waitFor(() => expect(screen.getByTestId("undef-textarea-value").textContent).toBe("Hello"));
  });
});
