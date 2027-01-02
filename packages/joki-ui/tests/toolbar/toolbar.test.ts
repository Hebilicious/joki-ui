import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import {
  JokiToolbarButton,
  JokiToolbarGroup,
  JokiToolbarInput,
  JokiToolbarLink,
  JokiToolbarSeparator,
} from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import ToolbarPlayground from "./fixtures/ToolbarPlayground.vue";
import ToolbarTextareaFixture from "./fixtures/ToolbarTextareaFixture.vue";

const toolbar = () => screen.getByRole("toolbar", { name: "Formatting" });
const button = (name: string) => screen.getByRole("button", { name });
const link = (name: string) => screen.getByRole("link", { name });
const textbox = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const spinbutton = (name: string) => screen.getByRole("spinbutton", { name }) as HTMLInputElement;
const focused = (el: () => Element) => waitFor(() => expect(document.activeElement).toBe(el()));

describe("JokiToolbar", () => {
  test("exposes role=toolbar, aria-orientation, separators perpendicular to toolbar, and named groups", () => {
    render(ToolbarPlayground);
    expect(toolbar().getAttribute("aria-orientation")).toBe("horizontal");
    expect(toolbar().getAttribute("data-orientation")).toBe("horizontal");

    const separators = within(toolbar()).getAllByRole("separator");
    expect(separators).toHaveLength(2);
    for (const sep of separators) {
      expect(sep.getAttribute("aria-orientation")).toBe("vertical");
      expect(sep.getAttribute("data-orientation")).toBe("vertical");
    }

    expect(within(toolbar()).getByRole("group", { name: "History" })).toBeTruthy();
  });

  test("single tab stop: Tab enters on first item, leaves toolbar, Shift+Tab returns, and remembers last focused item", async () => {
    render(ToolbarPlayground);
    expect(toolbar().querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    expect(button("Left").getAttribute("tabindex")).toBe("-1");

    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    await focused(() => button("Bold"));

    await userEvent.keyboard("{Tab}");
    await focused(() => button("Unlock"));

    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await focused(() => button("Bold"));

    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    await focused(() => button("Center"));

    await userEvent.keyboard("{Tab}");
    await focused(() => button("Unlock"));

    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await focused(() => button("Center"));
  });

  test("ArrowRight/ArrowLeft walk through toggle groups, buttons, menu trigger, inputs, and link, wrapping at ends", async () => {
    render(ToolbarPlayground);
    button("Bold").focus();

    const walkOrder = [
      () => button("Italic"),
      () => button("Left"),
      () => button("Center"),
      () => button("Undo"),
      () => button("Redo"),
      () => button("Spellcheck"),
      () => button("Font"),
      () => textbox("Comment"),
      () => spinbutton("Font size"),
      () => link("Help"),
    ];

    for (const next of walkOrder) {
      await userEvent.keyboard("{ArrowRight}");
      await focused(next);
    }

    await userEvent.keyboard("{ArrowRight}");
    await focused(() => button("Bold"));

    await userEvent.keyboard("{ArrowLeft}");
    await focused(() => link("Help"));

    await userEvent.keyboard("{Home}");
    await focused(() => button("Bold"));

    await userEvent.keyboard("{End}");
    await focused(() => link("Help"));
  });

  test("arrows never toggle pressed state; Space and Enter activate toggles and buttons", async () => {
    const view = render(ToolbarPlayground);
    button("Bold").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused(() => button("Italic"));
    expect(button("Italic").getAttribute("aria-pressed")).toBe("false");

    await userEvent.keyboard(" ");
    expect(button("Italic").getAttribute("aria-pressed")).toBe("true");
    expect(view.emitted("action")).toEqual([["style:bold,italic"]]);

    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await focused(() => button("Center"));
    expect(button("Center").getAttribute("aria-pressed")).toBe("false");

    await userEvent.keyboard("{Enter}");
    expect(button("Center").getAttribute("aria-pressed")).toBe("true");
    expect(view.emitted("action")).toEqual([["style:bold,italic"], ["align:center"]]);

    await userEvent.click(button("Undo"));
    expect(view.emitted("action")?.at(-1)).toEqual(["undo"]);
  });

  test("non-button JokiToolbarButton gets role=button and activates on Enter and Space", async () => {
    const view = render(ToolbarPlayground, { props: { buttonAs: "div" } });
    const undo = button("Undo");
    expect(undo.tagName).toBe("DIV");
    expect(undo.getAttribute("role")).toBe("button");
    undo.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(view.emitted("action")).toEqual([["undo"], ["undo"]]);
  });

  test("right-to-left swaps ArrowLeft and ArrowRight including input caret entry/exit", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    host.dir = "rtl";
    try {
      render(ToolbarPlayground, { container: host });
      button("Bold").focus();

      await userEvent.keyboard("{ArrowLeft}");
      await focused(() => button("Italic"));

      await userEvent.keyboard("{ArrowRight}");
      await focused(() => button("Bold"));

      const comment = textbox("Comment");
      button("Font").focus();
      await userEvent.keyboard("{ArrowLeft}");
      await focused(() => comment);
      expect(comment.selectionStart).toBe(5);
      expect(comment.selectionEnd).toBe(5);

      await userEvent.keyboard("{ArrowRight}");
      await focused(() => comment);
      expect(comment.selectionStart).toBe(4);

      await userEvent.keyboard("{ArrowLeft}");
      await focused(() => comment);
      expect(comment.selectionStart).toBe(5);

      await userEvent.keyboard("{ArrowLeft}");
      await focused(() => spinbutton("Font size"));
    } finally {
      host.remove();
    }
  });

  test("input inside toolbar keeps internal arrows, Home, End, and Shift selection, leaving only at text edges", async () => {
    const view = render(ToolbarPlayground, { props: { initialComment: "hello" } });
    const comment = textbox("Comment");

    button("Font").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused(() => comment);
    expect(comment.selectionStart).toBe(5);

    await userEvent.keyboard("{ArrowLeft}");
    await focused(() => comment);
    expect(comment.selectionStart).toBe(4);

    await userEvent.keyboard("{Home}");
    await focused(() => comment);
    await userEvent.keyboard("{End}");
    await focused(() => comment);

    comment.setSelectionRange(2, 2);
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
    await focused(() => comment);
    expect(comment.selectionStart).toBe(2);
    expect(comment.selectionEnd).toBe(3);

    await userEvent.keyboard("{ArrowRight}");
    await focused(() => comment);

    comment.setSelectionRange(0, 0);
    await userEvent.keyboard("{ArrowLeft}");
    await focused(() => button("Font"));

    spinbutton("Font size").focus();
    await userEvent.keyboard("{ArrowLeft}");
    await focused(() => comment);
    expect(comment.selectionStart).toBe(0);

    await userEvent.keyboard("{ArrowLeft}");
    await focused(() => button("Font"));

    await userEvent.keyboard("{ArrowRight}");
    await focused(() => comment);
    await userEvent.type(comment, "!");
    expect(view.emitted("commentChange")?.at(-1)).toEqual(["hello!"]);

    const sizeInput = spinbutton("Font size");
    sizeInput.focus();
    await userEvent.keyboard("{ArrowUp}");
    await focused(() => sizeInput);
    expect(sizeInput.value).toBe("15");
  });

  test("menu trigger inside toolbar opens with ArrowDown, closes on Escape/selection back to trigger, and arrows move past it", async () => {
    const view = render(ToolbarPlayground);
    const font = button("Font");
    expect(font.getAttribute("aria-haspopup")).toBe("menu");

    font.focus();
    await userEvent.keyboard("{ArrowDown}");
    const menu = await waitFor(() => screen.getByRole("menu", { name: "Font" }));
    expect(menu).toBeTruthy();
    await focused(() => screen.getByRole("menuitem", { name: "Sans" }));

    await userEvent.keyboard("{ArrowRight}");
    await focused(() => screen.getByRole("menuitem", { name: "Sans" }));

    await userEvent.keyboard("{Escape}");
    await focused(() => font);

    await userEvent.keyboard("{ArrowRight}");
    await focused(() => textbox("Comment"));

    await userEvent.click(font);
    const serif = await waitFor(() => screen.getByRole("menuitem", { name: "Serif" }));
    await userEvent.click(serif);
    expect(view.emitted("action")?.at(-1)).toEqual(["font:Serif"]);
    await focused(() => font);
  });

  test("vertical orientation uses ArrowUp/ArrowDown, ignores Left/Right, and rotates separators horizontally", async () => {
    render(ToolbarPlayground, { props: { orientation: "vertical", includeInputs: false } });
    expect(toolbar().getAttribute("aria-orientation")).toBe("vertical");
    expect(within(toolbar()).getAllByRole("separator")[0]!.getAttribute("aria-orientation")).toBe("horizontal");
    expect(within(toolbar()).getByRole("group", { name: "Text style" }).getAttribute("data-orientation")).toBe(
      "vertical",
    );

    button("Bold").focus();
    await userEvent.keyboard("{ArrowDown}");
    await focused(() => button("Italic"));

    await userEvent.keyboard("{ArrowRight}");
    await focused(() => button("Italic"));

    await userEvent.keyboard("{ArrowUp}");
    await focused(() => button("Bold"));
  });

  test("loop=false stops at both ends", async () => {
    render(ToolbarPlayground, { props: { loop: false, includeInputs: false } });
    button("Bold").focus();
    await userEvent.keyboard("{ArrowLeft}");
    await focused(() => button("Bold"));

    await userEvent.keyboard("{End}");
    await focused(() => link("Help"));
    await userEvent.keyboard("{ArrowRight}");
    await focused(() => link("Help"));
  });

  test("disabled button stays focusable by default and does nothing; focusableWhenDisabled=false skips disabled items", async () => {
    const focusableView = render(ToolbarPlayground, { props: { includeInputs: true, inputDisabled: true } });
    const redo = button("Redo");
    expect(redo.getAttribute("aria-disabled")).toBe("true");
    expect(redo.hasAttribute("disabled")).toBe(false);
    expect(redo.getAttribute("data-disabled")).toBe("");

    redo.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await userEvent.click(redo, { force: true });
    expect(focusableView.emitted("action")).toBeUndefined();

    const comment = textbox("Comment");
    expect(comment.getAttribute("aria-disabled")).toBe("true");
    expect(comment.hasAttribute("readonly")).toBe(true);
    expect(comment.hasAttribute("disabled")).toBe(false);
    comment.focus();
    await userEvent.type(comment, "x");
    expect(comment.value).toBe("hello");
    focusableView.unmount();

    render(ToolbarPlayground, {
      props: {
        includeInputs: true,
        inputDisabled: true,
        linkDisabled: true,
        focusableWhenDisabled: false,
      },
    });
    expect(button("Redo").hasAttribute("disabled")).toBe(true);
    expect(textbox("Comment").hasAttribute("disabled")).toBe(true);
    expect(link("Help").getAttribute("tabindex")).toBe("-1");

    button("Undo").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused(() => button("Spellcheck"));

    button("Font").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused(() => spinbutton("Font size"));
    await userEvent.keyboard("{ArrowRight}");
    await focused(() => button("Bold"));
  });

  test("disabled toolbar and ancestor disabled fieldset keep one tab stop and block activation", async () => {
    const disabledView = render(ToolbarPlayground, { props: { disabled: true, includeInputs: false } });
    expect(toolbar().getAttribute("data-disabled")).toBe("");
    expect(button("Bold").getAttribute("aria-disabled")).toBe("true");
    expect(button("Undo").getAttribute("aria-disabled")).toBe("true");
    expect(button("Font").getAttribute("aria-disabled")).toBe("true");
    expect(link("Help").getAttribute("aria-disabled")).toBe("true");

    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    await focused(() => button("Bold"));
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowRight}");
    await focused(() => button("Italic"));
    expect(disabledView.emitted("action")).toBeUndefined();

    button("Font").focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.queryByRole("menu", { name: "Font" })).toBeNull();
    disabledView.unmount();

    const fieldsetView = render(ToolbarPlayground, { props: { fieldsetDisabled: true, includeInputs: false } });
    await waitFor(() => expect(toolbar().getAttribute("data-disabled")).toBe(""));
    await userEvent.click(button("Undo"), { force: true });
    expect(fieldsetView.emitted("action")).toBeUndefined();
  });

  test("disabled group propagates to buttons, toggles, toggle groups, menu triggers, and links, and unlocks dynamically", async () => {
    const view = render(ToolbarPlayground, { props: { locked: true, includeInputs: false } });
    for (const name of ["Bold", "Italic", "Spellcheck", "Undo", "Font"]) {
      expect(button(name).getAttribute("aria-disabled")).toBe("true");
    }
    const help = link("Help");
    expect(help.getAttribute("aria-disabled")).toBe("true");
    expect(help.getAttribute("data-disabled")).toBe("");

    await userEvent.click(button("Italic"), { force: true });
    await userEvent.click(button("Undo"), { force: true });
    await userEvent.click(button("Font"), { force: true });
    await userEvent.click(help, { force: true });
    expect(view.emitted("action")).toBeUndefined();
    expect(screen.queryByRole("menu", { name: "Font" })).toBeNull();

    await userEvent.click(button("Unlock"));
    for (const name of ["Bold", "Italic", "Spellcheck", "Undo", "Font"]) {
      expect(button(name).hasAttribute("aria-disabled")).toBe(false);
    }
    expect(help.hasAttribute("aria-disabled")).toBe(false);

    await userEvent.click(button("Italic"));
    await userEvent.click(button("Undo"));
    expect(view.emitted("action")).toEqual([["style:bold,italic"], ["undo"]]);
  });

  test("exposed focus() focuses the toolbar's current tab stop", async () => {
    render(ToolbarPlayground, { props: { includeInputs: false } });

    await userEvent.click(button("Focus toolbar"));
    await focused(() => button("Bold"));

    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await focused(() => button("Left"));

    await userEvent.click(button("Focus toolbar"));
    await focused(() => button("Left"));
  });

  test.each([
    { name: "JokiToolbarButton", component: JokiToolbarButton },
    { name: "JokiToolbarLink", component: JokiToolbarLink },
    { name: "JokiToolbarInput", component: JokiToolbarInput },
    { name: "JokiToolbarGroup", component: JokiToolbarGroup },
    { name: "JokiToolbarSeparator", component: JokiToolbarSeparator },
  ])("$name rendered outside JokiToolbar throws a helpful error", ({ name, component }) => {
    expect(() => render(component)).toThrow(`<${name}> must be used inside <JokiToolbar>`);
  });

  test.each([
    { label: "horizontal", props: { includeInputs: false } },
    { label: "vertical", props: { orientation: "vertical" as const, includeInputs: false, includeMenu: false } },
    { label: "disabled", props: { disabled: true, includeInputs: false } },
    { label: "with inputs", props: { includeInputs: true } },
  ])("$label toolbar passes the WAI-ARIA toolbar pattern check in both directions", async ({ props }) => {
    await checkPatternInBothDirections("toolbar", async (container) => {
      render(ToolbarPlayground, { container, props });
    });
  });
});

describe("JokiToolbar on the server", () => {
  test("renders SSR HTML with role=toolbar, orientations, and one tab stop (skipping disabled first item)", async () => {
    const page = document.createElement("div");
    page.innerHTML = await renderToHtml("./fixtures/ToolbarPlayground.vue", {
      orientation: "vertical",
      includeInputs: false,
      disableFirstItem: true,
    });

    const bar = page.querySelector('[role="toolbar"]')!;
    expect(bar.getAttribute("aria-orientation")).toBe("vertical");
    expect(bar.getAttribute("data-orientation")).toBe("vertical");

    const separators = [...bar.querySelectorAll('[role="separator"]')];
    expect(separators[0]!.getAttribute("aria-orientation")).toBe("horizontal");

    const tabStops = [...bar.querySelectorAll('[tabindex="0"]')];
    expect(tabStops).toHaveLength(1);
    expect(tabStops[0]!.textContent?.trim()).toBe("Italic");
  });

  test("hydrates without mismatch and responds to roving arrows and actions", async () => {
    const props = { includeInputs: true, initialComment: "draft" };
    const html = await renderToHtml("./fixtures/ToolbarPlayground.vue", props);
    const { container } = await hydrate(ToolbarPlayground, { html, props });

    const bold = within(container).getByRole("button", { name: "Bold" });
    bold.focus();
    await userEvent.keyboard("{ArrowRight}");
    const italic = within(container).getByRole("button", { name: "Italic" });
    await waitFor(() => expect(document.activeElement).toBe(italic));
    await userEvent.keyboard(" ");
    expect(italic.getAttribute("aria-pressed")).toBe("true");
  });

  test("JokiToolbarInput with as='textarea' renders SSR inner text without a value attribute and hydrates cleanly", async () => {
    const props = { defaultValue: "Draft note" };
    const html = await renderToHtml("./fixtures/ToolbarTextareaFixture.vue", props);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const ssrTextarea = doc.querySelector("textarea")!;
    expect(ssrTextarea.hasAttribute("value")).toBe(false);
    expect(ssrTextarea.textContent).toBe("Draft note");

    const { container } = await hydrate(ToolbarTextareaFixture, { html, props });
    const textarea = container.querySelector<HTMLTextAreaElement>("textarea")!;
    expect(textarea.hasAttribute("value")).toBe(false);
    expect(textarea.value).toBe("Draft note");
  });
});
