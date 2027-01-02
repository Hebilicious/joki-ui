import { hydrate, render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";

import {
  JokiOtpInputGroup,
  JokiOtpInputSeparator,
  JokiOtpInputSlot,
} from "../../src/index.js";
import {
  accessibleName,
  danglingReferences,
  focusables,
  tabStops,
} from "../shared/support/pattern-dom.ts";
import OtpInputForm from "./fixtures/OtpInputForm.vue";
import SsrOtpInputFixture from "./fixtures/SsrOtpInputFixture.vue";

const textbox = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Verification code" });
const root = () => screen.getByTestId("otp-root");
const slots = () => screen.getAllByTestId("otp-slot");
const shownCode = () => slots().map((slot) => slot.textContent?.trim() ?? "").join("");

function describedText(el: Element): string {
  const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  return ids
    .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
}

function dispatchPaste(target: HTMLInputElement, text: string): void {
  const clipboardData = new DataTransfer();
  clipboardData.setData("text/plain", text);
  const event = new ClipboardEvent("paste", {
    bubbles: true,
    cancelable: true,
    clipboardData,
  });
  target.dispatchEvent(event);
}

async function pressSlotMouse(index: number): Promise<void> {
  const slot = slots()[index]!;
  const box = slot.getBoundingClientRect();
  const clientX = box.left + box.width / 2;
  const clientY = box.top + box.height / 2;
  const input = textbox();
  input.dispatchEvent(
    new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType: "mouse", clientX, clientY }),
  );
  input.dispatchEvent(
    new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0, clientX, clientY }),
  );
  input.dispatchEvent(
    new MouseEvent("mouseup", { bubbles: true, cancelable: true, button: 0, clientX, clientY }),
  );
  input.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, clientX, clientY }),
  );
  await nextTick();
}

describe("JokiOtpInput typing, pattern, completion, and slot states", () => {
  test("typing fills slots in order, ignores disallowed chars, updates data-state, and completes on full code", async () => {
    render(OtpInputForm);
    const input = textbox();

    expect(root().getAttribute("data-state")).toBe("empty");
    expect(root().hasAttribute("data-filled")).toBe(false);
    expect(getComputedStyle(root()).getPropertyValue("--joki-otp-input-length").trim()).toBe("6");
    expect(getComputedStyle(slots()[2]!).getPropertyValue("--joki-otp-input-index").trim()).toBe("2");

    input.focus();
    await userEvent.keyboard("1a2 3");
    await waitFor(() => expect(shownCode()).toBe("123"));
    expect(input.value).toBe("123");
    expect(root().getAttribute("data-state")).toBe("partial");
    expect(root().hasAttribute("data-filled")).toBe(true);
    expect(screen.getByTestId("last-change").textContent).toBe("123:input-change");
    expect(screen.getByTestId("complete-count").textContent).toBe("0");

    await userEvent.keyboard("456");
    await waitFor(() => expect(shownCode()).toBe("123456"));
    expect(root().getAttribute("data-state")).toBe("complete");
    expect(screen.getByTestId("last-complete").textContent).toBe("123456:input-change");
    expect(screen.getByTestId("complete-count").textContent).toBe("1");
  });

  test("typing a whole code with no waits fills every slot", async () => {
    render(OtpInputForm);
    const input = textbox();
    input.focus();
    await userEvent.type(input, "987654");
    await waitFor(() => expect(shownCode()).toBe("987654"));
    expect(input.value).toBe("987654");
  });

  test("active slot reflects where typing goes, draws a fake caret while empty, and clears on blur", async () => {
    render(OtpInputForm);
    const input = textbox();

    input.focus();
    await userEvent.keyboard("12");
    await waitFor(() => expect(slots()[2]!.getAttribute("data-state")).toBe("active"));
    expect(slots()[2]!.hasAttribute("data-fake-caret")).toBe(true);
    expect(slots()[1]!.getAttribute("data-state")).toBe("idle");
    expect(slots()[1]!.hasAttribute("data-filled")).toBe(true);

    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(slots()[1]!.getAttribute("data-state")).toBe("active"));
    expect(slots()[1]!.hasAttribute("data-fake-caret")).toBe(false);
    expect(slots()[2]!.getAttribute("data-state")).toBe("idle");

    input.blur();
    await waitFor(() =>
      expect(slots().every((slot) => slot.getAttribute("data-state") === "idle")).toBe(true),
    );
  });

  test("supports alphanumeric, letters, and custom RegExp patterns with lowercase inputmode/autocomplete forwarded only to inner input", async () => {
    const view = render(OtpInputForm);
    const digitInput = textbox();
    expect(digitInput.getAttribute("autocomplete")).toBe("one-time-code");
    expect(digitInput.getAttribute("inputmode")).toBe("numeric");
    expect(digitInput.getAttribute("minlength")).toBe("6");
    expect(digitInput.getAttribute("maxlength")).toBe("6");
    expect(digitInput.getAttribute("autocorrect")).toBe("off");
    expect(digitInput.getAttribute("autocapitalize")).toBe("off");
    expect(digitInput.getAttribute("spellcheck")).toBe("false");
    view.unmount();

    const customAttrsView = render(OtpInputForm, { props: { autocomplete: "off", inputmode: "tel" } });
    expect(screen.getByTestId("otp-root").hasAttribute("autocomplete")).toBe(false);
    expect(screen.getByTestId("otp-root").hasAttribute("inputmode")).toBe(false);
    expect(textbox().getAttribute("autocomplete")).toBe("off");
    expect(textbox().getAttribute("inputmode")).toBe("tel");
    customAttrsView.unmount();

    const view2 = render(OtpInputForm, { props: { pattern: "alphanumeric", length: 4 } });
    const alphaInput = textbox();
    expect(alphaInput.getAttribute("inputmode")).toBe("text");
    alphaInput.focus();
    await userEvent.keyboard("a1-B2");
    await waitFor(() => expect(shownCode()).toBe("a1B2"));
    view2.unmount();

    render(OtpInputForm, { props: { pattern: /[A-F0-9]/gi, length: 4 } });
    const hexInput = textbox();
    hexInput.focus();
    await userEvent.keyboard("aGz9f0");
    await waitFor(() => expect(shownCode()).toBe("a9f0"));
  });

  test("mask renders bullet or custom character in filled slots while keeping raw value and type=text", async () => {
    const view = render(OtpInputForm, { props: { mask: true, length: 4 } });
    const input = textbox();
    expect(input.type).toBe("text");
    input.focus();
    await userEvent.keyboard("12");
    await waitFor(() => expect(shownCode()).toBe("••"));
    expect(input.value).toBe("12");
    expect(slots()[0]!.hasAttribute("data-masked")).toBe(true);
    expect(slots()[2]!.hasAttribute("data-masked")).toBe(false);
    view.unmount();

    render(OtpInputForm, { props: { mask: "*", length: 4 } });
    const input2 = textbox();
    input2.focus();
    await userEvent.keyboard("98");
    await waitFor(() => expect(shownCode()).toBe("**"));
    expect(input2.value).toBe("98");
  });
});

describe("JokiOtpInput deletion, navigation, RTL, and pointer slot selection", () => {
  test("Backspace deletes last char; ArrowLeft/Home/End navigate slots; typing replaces selected slot", async () => {
    render(OtpInputForm);
    const input = textbox();
    input.focus();

    await userEvent.keyboard("1234");
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(shownCode()).toBe("123"));

    await userEvent.keyboard("4");
    await userEvent.keyboard("{ArrowLeft}");
    await userEvent.keyboard("9");
    await waitFor(() => expect(shownCode()).toBe("1239"));

    await userEvent.keyboard("{Home}");
    await waitFor(() => expect([input.selectionStart, input.selectionEnd]).toEqual([0, 1]));
    await userEvent.keyboard("7");
    await waitFor(() => expect(shownCode()).toBe("7239"));

    await userEvent.keyboard("{End}");
    await waitFor(() => expect([input.selectionStart, input.selectionEnd]).toEqual([4, 4]));
    await userEvent.keyboard("5");
    await waitFor(() => expect(shownCode()).toBe("72395"));
  });

  test("pressing a filled slot lets you retype it, and Backspace+type in a middle slot keeps trailing characters in place", async () => {
    render(OtpInputForm);
    const input = textbox();
    input.focus();
    await userEvent.keyboard("123456");
    await waitFor(() => expect(shownCode()).toBe("123456"));

    await pressSlotMouse(2);
    expect(document.activeElement).toBe(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 3]);
    await userEvent.keyboard("9");
    await waitFor(() => expect(shownCode()).toBe("129456"));

    await pressSlotMouse(2);
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(shownCode()).toBe("12456"));
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]);
    await userEvent.keyboard("8");
    await waitFor(() => expect(shownCode()).toBe("128456"));
  });

  test("touch pointer keeps native mousedown un-prevented for OS paste menu and selects slot on click", async () => {
    render(OtpInputForm);
    const input = textbox();
    input.focus();
    await userEvent.keyboard("123456");

    const box = slots()[1]!.getBoundingClientRect();
    const clientX = box.left + box.width / 2;
    const clientY = box.top + box.height / 2;

    input.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType: "touch", clientX, clientY }),
    );
    const mousedown = new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0, clientX, clientY });
    input.dispatchEvent(mousedown);
    expect(mousedown.defaultPrevented).toBe(false);

    input.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, clientX, clientY }));
    await waitFor(() => expect([input.selectionStart, input.selectionEnd]).toEqual([1, 2]));
  });

  test("RTL fills slots from the first and swaps ArrowRight/ArrowLeft", async () => {
    render(OtpInputForm, { props: { dir: "rtl" } });
    const input = textbox();
    input.focus();

    await userEvent.keyboard("1234");
    await waitFor(() => expect(shownCode()).toBe("1234"));

    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(slots()[3]!.getAttribute("data-state")).toBe("active"));
    await userEvent.keyboard("9");
    await waitFor(() => expect(shownCode()).toBe("1239"));
  });
});

describe("JokiOtpInput paste, undo, Unicode digits, and IME composition", () => {
  test("pasting a dashed code fills every slot, partial paste splices, invalid paste is ignored, and undo restores previous code", async () => {
    render(OtpInputForm);
    const input = textbox();
    input.focus();

    await userEvent.keyboard("12");
    await waitFor(() => expect(shownCode()).toBe("12"));

    dispatchPaste(input, "Your code is 123456");
    await nextTick();
    expect(shownCode()).toBe("12");

    dispatchPaste(input, "34");
    await waitFor(() => expect(shownCode()).toBe("1234"));
    expect(screen.getByTestId("last-change").textContent).toBe("1234:paste");

    dispatchPaste(input, "654-321");
    await waitFor(() => expect(shownCode()).toBe("654321"));
    expect(screen.getByTestId("last-complete").textContent).toBe("654321:paste");

    await userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");
    await waitFor(() => expect(shownCode()).toBe("1234"));
    expect(screen.getByTestId("last-change").textContent).toBe("1234:undo");
  });

  test("full-width, Arabic-Indic, and Persian digits normalize to ASCII digits", async () => {
    render(OtpInputForm);
    const input = textbox();
    input.focus();

    dispatchPaste(input, "１２３");
    await waitFor(() => expect(shownCode()).toBe("123"));

    dispatchPaste(input, "٤٨٢");
    await waitFor(() => expect(shownCode()).toBe("123482"));

    dispatchPaste(input, "۴۸۲-۹۰۱");
    await waitFor(() => expect(shownCode()).toBe("482901"));
  });

  test("IME composition defers rollback until compositionend and normalizes full-width digits or reverts invalid text", async () => {
    render(OtpInputForm);
    const input = textbox();
    input.focus();

    input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "１２３");
    input.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true, data: "１２３" }));
    expect(input.value).toBe("１２３");

    input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "１２３" }));
    await waitFor(() => expect(shownCode()).toBe("123"));
    expect(input.value).toBe("123");

    input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "123あい");
    input.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true, data: "あい" }));
    expect(input.value).toBe("123あい");

    input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "あい" }));
    await waitFor(() => expect(input.value).toBe("123"));
    expect(shownCode()).toBe("123");
  });
});

describe("JokiOtpInput controlled mode, cancelable valueChange, controller, and expose", () => {
  test("controlled OTP input keeps the caret where a character was deleted or typed and honors rejection", async () => {
    const view = render(OtpInputForm, { props: { controlled: true } });
    const input = textbox();
    input.focus();

    await userEvent.keyboard("4829");
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}{Backspace}");
    await waitFor(() => expect(input.value).toBe("489"));
    await waitFor(() => expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]));

    await userEvent.keyboard("7");
    await waitFor(() => expect(input.value).toBe("4879"));
    await waitFor(() => expect([input.selectionStart, input.selectionEnd]).toEqual([3, 4]));
    expect(screen.getByTestId("model-value").textContent).toBe("4879");

    await userEvent.click(screen.getByRole("button", { name: "Set model" }));
    await waitFor(() => expect(shownCode()).toBe("998877"));
    view.unmount();

    render(OtpInputForm, { props: { controlled: true, rejectControlled: true, initialModel: "12" } });
    const rejectedInput = textbox();
    rejectedInput.focus();
    await userEvent.keyboard("3");
    await waitFor(() => expect(rejectedInput.value).toBe("12"));
  });

  test("canceled valueChange keeps the code on typing and fires only once on a canceled paste", async () => {
    const view = render(OtpInputForm, { props: { cancelChar: "5" } });
    const input = textbox();
    input.focus();
    await userEvent.keyboard("12345");
    await waitFor(() => expect(shownCode()).toBe("1234"));

    const beforePasteCount = Number(screen.getByTestId("change-count").textContent);
    dispatchPaste(input, "555555");
    await nextTick();
    expect(input.value).toBe("1234");
    expect(shownCode()).toBe("1234");
    expect(Number(screen.getByTestId("change-count").textContent)).toBe(beforePasteCount + 1);
    view.unmount();

    render(OtpInputForm, { props: { controlled: true, cancelChar: "5" } });
    const controlledInput = textbox();
    controlledInput.focus();
    await userEvent.keyboard("12345");
    await waitFor(() => expect(shownCode()).toBe("1234"));
    expect(screen.getByTestId("model-value").textContent).toBe("1234");

    const beforeControlledPaste = Number(screen.getByTestId("change-count").textContent);
    dispatchPaste(controlledInput, "654321");
    await nextTick();
    expect(controlledInput.value).toBe("1234");
    expect(screen.getByTestId("model-value").textContent).toBe("1234");
    expect(Number(screen.getByTestId("change-count").textContent)).toBe(beforeControlledPaste + 1);
  });

  test("controller and exposed methods fill, complete, clear, read, and focus the code", async () => {
    render(OtpInputForm);
    const input = textbox();

    await userEvent.click(screen.getByRole("button", { name: "Fill code" }));
    await waitFor(() => expect(shownCode()).toBe("654321"));
    expect(screen.getByTestId("last-complete").textContent).toBe("654321:imperative");

    await userEvent.click(screen.getByRole("button", { name: "Read expose" }));
    expect(screen.getByTestId("exposed-read").textContent).toBe("654321");

    await userEvent.click(screen.getByRole("button", { name: "Clear code" }));
    await waitFor(() => expect(shownCode()).toBe(""));

    await userEvent.click(screen.getByRole("button", { name: "Expose set" }));
    await waitFor(() => expect(shownCode()).toBe("112233"));

    await userEvent.click(screen.getByRole("button", { name: "Expose focus" }));
    expect(document.activeElement).toBe(input);

    await userEvent.click(screen.getByRole("button", { name: "Expose clear" }));
    await waitFor(() => expect(shownCode()).toBe(""));
  });
});

describe("JokiOtpInput form submission, validation, reset, disabled, readonly, and JokiField", () => {
  test("form submits a full code under its name, including via external form id", async () => {
    const view = render(OtpInputForm);
    const input = textbox();
    input.focus();
    await userEvent.keyboard("123456");
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(screen.getByTestId("submitted").textContent).toBe("123456");
    view.unmount();

    render(OtpInputForm, { props: { externalForm: true } });
    const extInput = textbox();
    extInput.focus();
    await userEvent.keyboard("654321");
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(screen.getByTestId("submitted").textContent).toBe("654321");
  });

  test("partial default code fails validation; typed partial code is tooShort without patternMismatch; incomplete Enter lets typing carry on", async () => {
    const view = render(OtpInputForm, { props: { defaultValue: "12" } });
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(screen.getByTestId("submitted").textContent).toBe("");
    expect(textbox().validity.valid).toBe(false);
    view.unmount();

    render(OtpInputForm);
    const input = textbox();
    input.focus();
    await userEvent.keyboard("12");
    await waitFor(() => expect(shownCode()).toBe("12"));
    await waitFor(() =>
      expect({
        tooShort: input.validity.tooShort,
        patternMismatch: input.validity.patternMismatch,
      }).toEqual({ tooShort: true, patternMismatch: false }),
    );

    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("submitted").textContent).toBe("");

    await userEvent.keyboard("3456");
    await waitFor(() => expect(shownCode()).toBe("123456"));
    expect(input.validity.valid).toBe(true);
  });

  test("form reset returns to defaultValue without firing complete, and controlled without defaultValue keeps value on reset", async () => {
    const view = render(OtpInputForm, { props: { defaultValue: "123456" } });
    const input = textbox();
    input.focus();
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(shownCode()).toBe("12345"));

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(shownCode()).toBe("123456"));
    expect(screen.getByTestId("last-change").textContent).toBe("123456:reset");
    expect(screen.getByTestId("complete-count").textContent).toBe("0");
    view.unmount();

    render(OtpInputForm, { props: { controlled: true, initialModel: "4242" } });
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await nextTick();
    await waitFor(() => expect(textbox().value).toBe("4242"));
    expect(shownCode()).toBe("4242");
  });

  test("disabled (prop, field, fieldset) blocks input while readonly is focusable, submitted, and blocks edits", async () => {
    const view = render(OtpInputForm, { props: { disabled: true } });
    expect(textbox().disabled).toBe(true);
    expect(root().hasAttribute("data-disabled")).toBe(true);
    expect(screen.getByTestId("otp-separator").hasAttribute("data-disabled")).toBe(true);
    view.unmount();

    const view2 = render(OtpInputForm, { props: { withField: true } });
    await userEvent.click(screen.getByRole("button", { name: "Toggle field disabled" }));
    await waitFor(() => expect(textbox().disabled).toBe(true));
    expect(root().hasAttribute("data-disabled")).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Toggle field disabled" }));
    await waitFor(() => expect(textbox().disabled).toBe(false));

    await userEvent.click(screen.getByRole("button", { name: "Toggle fieldset disabled" }));
    await waitFor(() => expect(textbox().matches(":disabled")).toBe(true));
    expect(root().hasAttribute("data-disabled")).toBe(true);
    view2.unmount();

    render(OtpInputForm, { props: { readonly: true, defaultValue: "123456" } });
    const roInput = textbox();
    expect(roInput.readOnly).toBe(true);
    expect(root().hasAttribute("data-readonly")).toBe(true);
    expect(slots()[0]!.hasAttribute("data-readonly")).toBe(true);
    roInput.focus();
    expect(document.activeElement).toBe(roInput);
    dispatchPaste(roInput, "999999");
    await nextTick();
    expect(roInput.value).toBe("123456");
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(screen.getByTestId("submitted").textContent).toBe("123456");
  });

  test("JokiField wires label click, aria-describedby, aria-invalid, and data-invalid/data-valid", async () => {
    render(OtpInputForm, {
      props: { withField: true, required: true, customAriaDescribedBy: "extra-otp-hint" },
    });
    const input = textbox();

    await waitFor(() =>
      expect(describedText(input)).toBe("Extra hint. Enter the 6-digit code."),
    );
    await userEvent.click(screen.getByText("Verification code"));
    expect(document.activeElement).toBe(input);

    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(input.getAttribute("aria-invalid")).toBe("true"));
    expect(root().hasAttribute("data-invalid")).toBe(true);
    expect(describedText(input)).toContain("Code is required.");

    await userEvent.keyboard("123456");
    await waitFor(() => expect(input.hasAttribute("aria-invalid")).toBe(false));
    expect(root().hasAttribute("data-valid")).toBe(true);
  });
});

describe("JokiOtpInput badge push-aside, accessibility, out-of-root errors, and SSR hydration", () => {
  test("password manager badge widens the overlay input past the last slot", async () => {
    const badge = document.createElement("div");
    badge.setAttribute("data-lastpass-icon-root", "");
    document.body.append(badge);
    try {
      render(OtpInputForm);
      const input = textbox();
      const rootWidth = root().getBoundingClientRect().width;
      input.focus();
      await waitFor(() =>
        expect(input.getBoundingClientRect().width).toBeCloseTo(rootWidth + 40, 0),
      );
    } finally {
      badge.remove();
    }
  });

  test("exposes one accessible textbox with zero dangling ARIA refs at rest, while typing, and when disabled, and takes a single Tab stop in LTR and RTL", async () => {
    for (const dir of ["ltr", "rtl"] as const) {
      const view = render(OtpInputForm, { props: { dir, withField: true } });
      const input = textbox();
      expect(screen.getAllByRole("textbox")).toHaveLength(1);
      expect(accessibleName(input)).toBe("Verification code");
      expect(danglingReferences(view.container)).toEqual([]);
      expect(screen.getByTestId("otp-group").getAttribute("aria-hidden")).toBe("true");
      expect(screen.getByTestId("otp-separator").getAttribute("aria-hidden")).toBe("true");
      expect(slots().every((slot) => slot.getAttribute("aria-hidden") === "true")).toBe(true);
      expect(focusables(screen.getByTestId("otp-group"))).toEqual([]);
      expect(tabStops(root())).toEqual([input]);

      const before = screen.getByRole("button", { name: "Before" });
      const verify = screen.getByRole("button", { name: "Verify" });
      before.focus();
      await userEvent.tab();
      expect(document.activeElement).toBe(input);
      await userEvent.keyboard("123");
      expect(danglingReferences(view.container)).toEqual([]);
      await userEvent.tab();
      expect(document.activeElement).toBe(verify);
      view.unmount();
    }

    const disabledView = render(OtpInputForm, { props: { disabled: true, withField: true } });
    expect(danglingReferences(disabledView.container)).toEqual([]);
    expect(accessibleName(textbox())).toBe("Verification code");
    expect(tabStops(root())).toEqual([]);
    disabledView.unmount();
  });

  test("parts throw a helpful error when used outside JokiOtpInput", () => {
    expect(() => render(JokiOtpInputGroup)).toThrow(
      "<JokiOtpInputGroup> must be used inside <JokiOtpInput>",
    );
    expect(() => render(JokiOtpInputSlot, { props: { index: 0 } })).toThrow(
      "<JokiOtpInputSlot> must be used inside <JokiOtpInput>",
    );
    expect(() => render(JokiOtpInputSeparator)).toThrow(
      "<JokiOtpInputSeparator> must be used inside <JokiOtpInput>",
    );
  });

  test("hydrates server HTML without mismatches, adopts pre-hydration values with reason=restore, and takes typing", async () => {
    const html = await renderToHtml("./fixtures/SsrOtpInputFixture.vue", {
      defaultValue: "12",
      length: 6,
    });
    const doc = new DOMParser().parseFromString(html, "text/html");
    const serverLabel = doc.querySelector("label");
    const serverInput = doc.querySelector<HTMLInputElement>("input[data-joki-otp-control]");
    expect(serverLabel?.getAttribute("for")).toBeTruthy();
    expect(serverLabel?.getAttribute("for")).toBe(serverInput?.id);
    expect(serverInput?.getAttribute("value")).toBe("12");
    expect(serverInput?.getAttribute("autocomplete")).toBe("one-time-code");
    expect(serverInput?.getAttribute("inputmode")).toBe("numeric");
    expect(doc.querySelector("[data-testid='ssr-root']")?.getAttribute("data-state")).toBe("partial");
    expect(
      [...doc.querySelectorAll("[data-testid='ssr-slot']")]
        .map((el) => el.textContent?.trim() ?? "")
        .join(""),
    ).toBe("12");

    await hydrate(SsrOtpInputFixture, {
      html,
      props: { defaultValue: "12", length: 6 },
      beforeHydrate(container) {
        container.querySelector<HTMLInputElement>("input[data-joki-otp-control]")!.value = "123456";
      },
    });

    await waitFor(() =>
      expect(screen.getByTestId("ssr-last-change").textContent).toBe("123456:restore"),
    );
    expect(screen.getByTestId("ssr-complete-count").textContent).toBe("0");

    const hydratedInput = screen.getByRole<HTMLInputElement>("textbox", { name: "Verification code" });
    hydratedInput.focus();
    await userEvent.keyboard("{Backspace}9");
    await waitFor(() =>
      expect(
        screen
          .getAllByTestId("ssr-slot")
          .map((el) => el.textContent?.trim() ?? "")
          .join(""),
      ).toBe("123459"),
    );
    expect(screen.getByTestId("ssr-complete-count").textContent).toBe("1");

    const clearedView = await hydrate(SsrOtpInputFixture, {
      html,
      props: { defaultValue: "12", length: 6 },
      beforeHydrate(container) {
        container.querySelector<HTMLInputElement>("input[data-joki-otp-control]")!.value = "";
      },
    });
    const clearedRoot = clearedView.container;
    await waitFor(() =>
      expect(clearedRoot.querySelector("[data-testid='ssr-last-change']")?.textContent).toBe(":restore"),
    );
    expect(clearedRoot.querySelector<HTMLInputElement>("input[data-joki-otp-control]")?.value).toBe("");
    expect(
      [...clearedRoot.querySelectorAll("[data-testid='ssr-slot']")]
        .map((el) => el.textContent?.trim() ?? "")
        .join(""),
    ).toBe("");
  });
});
