import { hydrate, render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import { JokiPasswordInputControl, JokiPasswordInputToggle } from "../../src/index.js";
import { checkPattern, checkPatternInBothDirections } from "../shared/check-pattern.ts";
import PasswordInputForm from "./fixtures/PasswordInputForm.vue";
import SsrPasswordInputFixture from "./fixtures/SsrPasswordInputFixture.vue";

function describedText(el: Element): string {
  const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  return ids
    .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
}

const control = () => screen.getByTestId<HTMLInputElement>("password-control");
const root = () => screen.getByTestId("password-root");
const toggle = () => screen.getByRole("button", { name: "Show password" });

describe("JokiPasswordInput visibility toggle, ARIA, and keyboard", () => {
  test("renders password input with JokiField label/description wiring, toggle aria-pressed/aria-controls, and security attrs", async () => {
    render(PasswordInputForm, { props: { required: true } });
    const input = control();
    const button = toggle();

    expect(input.type).toBe("password");
    expect(input.name).toBe("password");
    expect(input.getAttribute("autocomplete")).toBe("current-password");
    expect(input.getAttribute("autocapitalize")).toBe("off");
    expect(input.getAttribute("autocorrect")).toBe("off");
    expect(input.getAttribute("spellcheck")).toBe("false");
    expect(input.hasAttribute("required")).toBe(true);
    expect(input.hasAttribute("data-required")).toBe(true);
    expect(input.getAttribute("data-state")).toBe("hidden");
    expect(root().getAttribute("data-state")).toBe("hidden");
    expect(button.getAttribute("data-state")).toBe("hidden");

    expect(button.getAttribute("type")).toBe("button");
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(input.id).toBeTruthy();
    expect(button.getAttribute("aria-controls")).toBe(input.id);
    expect(document.querySelectorAll(`[id="${input.id}"]`).length).toBe(1);

    await waitFor(() =>
      expect(describedText(input)).toBe("Use a passphrase. At least 8 characters."),
    );
    await waitFor(() =>
      expect(screen.getByTestId("password-label").hasAttribute("data-required")).toBe(true),
    );

    await userEvent.click(screen.getByText("Password"));
    expect(document.activeElement).toBe(input);
    await waitFor(() => expect(input.hasAttribute("data-focused")).toBe(true));
  });

  test("toggling shows and hides the password while preserving value and updating data-state", async () => {
    render(PasswordInputForm);
    const input = control();
    const button = toggle();

    await userEvent.type(input, "hunter22");
    expect(input.hasAttribute("data-filled")).toBe(true);
    expect(root().hasAttribute("data-filled")).toBe(true);
    expect(button.hasAttribute("data-filled")).toBe(true);

    await userEvent.click(button);
    expect(input.type).toBe("text");
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(root().getAttribute("data-state")).toBe("visible");
    expect(input.getAttribute("data-state")).toBe("visible");
    expect(button.getAttribute("data-state")).toBe("visible");
    expect(button.textContent?.trim()).toBe("Hide");
    expect(screen.getByTestId("last-action").textContent).toBe("visible:true:toggle-press");

    await userEvent.click(button);
    expect(input.type).toBe("password");
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(root().getAttribute("data-state")).toBe("hidden");
    expect(button.textContent?.trim()).toBe("Show");
    expect(input.value).toBe("hunter22");
  });

  for (const key of [" ", "{Enter}"] as const) {
    test(`${key === " " ? "Space" : "Enter"} on focused toggle shows password and keeps focus on toggle`, async () => {
      render(PasswordInputForm);
      const button = toggle();
      button.focus();
      await userEvent.keyboard(key);
      expect(control().type).toBe("text");
      expect(button.getAttribute("aria-pressed")).toBe("true");
      expect(document.activeElement).toBe(button);
    });
  }

  test("synthetic click with no pointer (screen reader) toggles and keeps focus on toggle", async () => {
    render(PasswordInputForm);
    const button = toggle();
    button.focus();
    button.click();
    await nextTick();
    expect(control().type).toBe("text");
    expect(document.activeElement).toBe(button);
  });

  test("custom toggle rendered with as='span' works as a toggle button for click, Space, and Enter", async () => {
    const view = render(PasswordInputForm, { props: { toggleAs: "span" } });
    const button = toggle();
    expect(button.tagName).toBe("SPAN");
    expect(button.getAttribute("role")).toBe("button");
    expect(button.getAttribute("tabindex")).toBe("0");
    expect(button.getAttribute("aria-pressed")).toBe("false");

    await checkPattern(view.container, "toggle");

    await userEvent.click(button);
    expect(control().type).toBe("text");
    expect(button.getAttribute("aria-pressed")).toBe("true");

    button.focus();
    await userEvent.keyboard(" ");
    expect(control().type).toBe("password");
    expect(document.activeElement).toBe(button);

    await userEvent.keyboard("{Enter}");
    expect(control().type).toBe("text");
    expect(document.activeElement).toBe(button);
  });

  test("toggle satisfies the WAI-ARIA toggle button pattern in both LTR and RTL", async () => {
    await checkPatternInBothDirections("toggle", async (container) => {
      render(PasswordInputForm, { container });
      return container;
    });
  });

  test("supports lowercase autocomplete customization forwarded to the inner input only", () => {
    render(PasswordInputForm, {
      props: { autocomplete: "new-password", explicitControlId: "custom-pw-id" },
    });
    expect(root().hasAttribute("autocomplete")).toBe(false);
    expect(control().getAttribute("autocomplete")).toBe("new-password");
    expect(control().id).toBe("custom-pw-id");
    expect(toggle().getAttribute("aria-controls")).toBe("custom-pw-id");
  });

  test("defaultVisible starts with password shown", () => {
    render(PasswordInputForm, { props: { defaultVisible: true } });
    expect(control().type).toBe("text");
    expect(toggle().getAttribute("aria-pressed")).toBe("true");
    expect(root().getAttribute("data-state")).toBe("visible");
  });

  test("parts throw a helpful error when used outside JokiPasswordInput", () => {
    expect(() => render(JokiPasswordInputControl)).toThrow(
      "<JokiPasswordInputControl> must be used inside <JokiPasswordInput>",
    );
    expect(() => render(JokiPasswordInputToggle)).toThrow(
      "<JokiPasswordInputToggle> must be used inside <JokiPasswordInput>",
    );
  });
});

describe("JokiPasswordInput focus, caret/selection preservation, and container click", () => {
  test("showing the password keeps focus and caret position, allowing continued typing in place", async () => {
    render(PasswordInputForm);
    const input = control();

    await userEvent.type(input, "correct horse");
    input.setSelectionRange(2, 2);

    await userEvent.click(toggle());
    expect(input.type).toBe("text");
    expect(document.activeElement).toBe(input);
    await waitFor(() => expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]));

    await userEvent.keyboard("X");
    expect(input.value).toBe("coXrrect horse");
  });

  test("showing and hiding preserves text selection range", async () => {
    render(PasswordInputForm);
    const input = control();

    await userEvent.type(input, "correct horse");
    input.setSelectionRange(3, 7);

    await userEvent.click(toggle());
    expect(input.type).toBe("text");
    await waitFor(() => expect([input.selectionStart, input.selectionEnd]).toEqual([3, 7]));

    await userEvent.click(toggle());
    expect(input.type).toBe("password");
    expect(document.activeElement).toBe(input);
    await waitFor(() => expect([input.selectionStart, input.selectionEnd]).toEqual([3, 7]));
  });

  test("clicking the toggle while typing never blurs the input", async () => {
    render(PasswordInputForm);
    const input = control();
    let blurs = 0;
    input.addEventListener("blur", () => {
      blurs += 1;
    });

    await userEvent.type(input, "hunter22");
    await userEvent.click(toggle());
    expect(input.type).toBe("text");
    expect(blurs).toBe(0);
  });

  test("clicking the toggle from elsewhere focuses the input and restores saved selection", async () => {
    render(PasswordInputForm);
    const input = control();

    await userEvent.type(input, "hunter22");
    input.setSelectionRange(2, 5);
    screen.getByRole("button", { name: "After" }).focus();
    expect(document.activeElement).not.toBe(input);

    await userEvent.click(toggle());
    expect(document.activeElement).toBe(input);
    expect(input.type).toBe("text");
    await waitFor(() => expect([input.selectionStart, input.selectionEnd]).toEqual([2, 5]));
  });

  test("clicking non-interactive root adornments focuses the input while interactive siblings keep their own behavior", async () => {
    render(PasswordInputForm);
    const input = control();

    await userEvent.click(screen.getByTestId("password-prefix"));
    expect(document.activeElement).toBe(input);

    await userEvent.click(screen.getByTestId("helper-btn"));
    expect(screen.getByTestId("helper-clicks").textContent).toBe("1");
    expect(document.activeElement).not.toBe(input);
  });
});

describe("JokiPasswordInput form submit, reset, pagehide, Caps Lock, and validation", () => {
  test("Enter submits the form under its name without pressing toggle, and submit hides shown password before submit handler runs", async () => {
    render(PasswordInputForm);
    const input = control();

    await userEvent.type(input, "hunter22");
    await userEvent.click(toggle());
    expect(input.type).toBe("text");

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByTestId("submit-type").textContent).toBe("password"));
    expect(screen.getByTestId("submit-summary").textContent).toBe("password=hunter22");
    expect(input.type).toBe("password");
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
  });

  test("submitting masks the input as password during submit even when visibleChange is canceled, then restores text", async () => {
    render(PasswordInputForm, { props: { defaultVisible: true, cancelVisible: true } });
    const input = control();
    expect(input.type).toBe("text");

    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(screen.getByTestId("submit-type").textContent).toBe("password"));
    await waitFor(() => expect(input.type).toBe("text"));
    expect(toggle().getAttribute("aria-pressed")).toBe("true");
  });

  test("form reset restores defaultValue and hides shown password unless prevented", async () => {
    render(PasswordInputForm, { props: { controlled: true, defaultValue: "initial1" } });
    const form = screen.getByTestId<HTMLFormElement>("password-form");
    const input = control();

    await userEvent.clear(input);
    await userEvent.type(input, "changed9");
    await userEvent.click(toggle());
    expect(input.type).toBe("text");

    const prevent = (event: Event) => event.preventDefault();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    window.addEventListener("reset", prevent);
    try {
      form.reset();
      vi.runAllTimers();
      await nextTick();
      expect(input.value).toBe("changed9");
      expect(input.type).toBe("text");
    } finally {
      window.removeEventListener("reset", prevent);
      vi.useRealTimers();
    }

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => {
      expect(input.value).toBe("initial1");
      expect(input.type).toBe("password");
      expect(toggle().getAttribute("aria-pressed")).toBe("false");
    });
    expect(screen.getByTestId("last-action").textContent).toBe("visible:false:reset");
  });

  test("pagehide hides a shown password with page-hide reason", async () => {
    render(PasswordInputForm);
    const input = control();

    await userEvent.type(input, "hunter22");
    await userEvent.click(toggle());
    expect(input.type).toBe("text");

    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    await waitFor(() => expect(input.type).toBe("password"));
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByTestId("last-action").textContent).toBe("visible:false:page-hide");
  });

  test("Caps Lock sets data-caps-lock and slot state on keydown/mousedown and clears on keyup/blur", async () => {
    render(PasswordInputForm);
    const input = control();

    input.focus();
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "a", modifierCapsLock: true, bubbles: true }));
    await waitFor(() => expect(root().hasAttribute("data-caps-lock")).toBe(true));
    expect(input.hasAttribute("data-caps-lock")).toBe(true);
    expect(screen.getByTestId("capslock-hint").textContent).toBe("Caps Lock is on");

    input.dispatchEvent(new KeyboardEvent("keyup", { key: "a", modifierCapsLock: false, bubbles: true }));
    await waitFor(() => expect(root().hasAttribute("data-caps-lock")).toBe(false));

    input.dispatchEvent(new MouseEvent("mousedown", { button: 0, modifierCapsLock: true, bubbles: true }));
    await waitFor(() => expect(root().hasAttribute("data-caps-lock")).toBe(true));

    screen.getByRole("button", { name: "After" }).focus();
    await waitFor(() => expect(root().hasAttribute("data-caps-lock")).toBe(false));
  });

  test("marks invalid on submit via JokiField and clears invalid once password meets minlength", async () => {
    render(PasswordInputForm, { props: { required: true } });
    const input = control();

    await userEvent.type(input, "short");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(input.getAttribute("aria-invalid")).toBe("true"));
    expect(describedText(input)).toContain("Enter at least 8 characters.");

    await userEvent.type(input, "123");
    await waitFor(() => expect(input.hasAttribute("aria-invalid")).toBe(false));
    expect(input.hasAttribute("data-valid")).toBe(true);
  });
});

describe("JokiPasswordInput controlled, cancelable, disabled, readonly, and exposed methods", () => {
  test("controlled v-model and v-model:visible follow owner and respect rejection/cancellation", async () => {
    const view = render(PasswordInputForm, {
      props: { controlled: true, controlledVisible: true },
    });
    const input = control();

    await userEvent.type(input, "secret12");
    expect(screen.getByTestId("password-model").textContent).toBe("secret12");

    await userEvent.click(toggle());
    expect(input.type).toBe("text");
    expect(screen.getByTestId("visible-model").textContent).toBe("true");

    await userEvent.click(screen.getByRole("button", { name: "Set model value" }));
    await waitFor(() => expect(input.value).toBe("external1"));

    await userEvent.click(screen.getByRole("button", { name: "Flip model visible" }));
    await waitFor(() => expect(input.type).toBe("password"));
    view.unmount();

    const viewRejected = render(PasswordInputForm, {
      props: {
        controlled: true,
        controlledVisible: true,
        rejectControlledValue: true,
        rejectControlledVisible: true,
      },
    });
    await userEvent.type(control(), "nope");
    await waitFor(() => expect(control().value).toBe(""));
    await userEvent.click(toggle());
    expect(control().type).toBe("password");
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
    viewRejected.unmount();

    render(PasswordInputForm, { props: { cancelVisible: true, cancelValue: true } });
    await userEvent.type(control(), "blocked");
    expect(control().value).toBe("");
    await userEvent.click(toggle());
    expect(control().type).toBe("password");
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
  });

  test("exposed methods control value, visibility, and focus", async () => {
    render(PasswordInputForm);
    const input = control();

    await userEvent.click(screen.getByRole("button", { name: "Expose set" }));
    expect(input.value).toBe("secret123");
    expect(screen.getByTestId("last-action").textContent).toBe("value:secret123:imperative");

    await userEvent.click(screen.getByRole("button", { name: "Expose toggle" }));
    expect(input.type).toBe("text");
    expect(screen.getByTestId("last-action").textContent).toBe("visible:true:imperative");

    await userEvent.click(screen.getByRole("button", { name: "Expose clear" }));
    expect(input.value).toBe("");

    await userEvent.click(screen.getByRole("button", { name: "Expose focus" }));
    expect(document.activeElement).toBe(input);

    await userEvent.click(screen.getByRole("button", { name: "Expose toggle" }));
    expect(input.type).toBe("password");

    await userEvent.click(screen.getByRole("button", { name: "Expose show" }));
    expect(input.type).toBe("text");
  });

  test("disabled via prop, JokiField, or fieldset disables both input and toggle; readonly keeps toggle working", async () => {
    const view = render(PasswordInputForm, { props: { disabled: true } });
    expect(control().disabled).toBe(true);
    expect((toggle() as HTMLButtonElement).disabled).toBe(true);
    expect(root().hasAttribute("data-disabled")).toBe(true);
    view.unmount();

    const view2 = render(PasswordInputForm);
    await userEvent.click(screen.getByRole("button", { name: "Toggle field disabled" }));
    await waitFor(() => expect(control().disabled).toBe(true));
    expect((toggle() as HTMLButtonElement).disabled).toBe(true);

    await userEvent.click(screen.getByRole("button", { name: "Toggle field disabled" }));
    await waitFor(() => expect(control().disabled).toBe(false));

    await userEvent.click(screen.getByRole("button", { name: "Toggle fieldset disabled" }));
    await waitFor(() => expect(control().matches(":disabled")).toBe(true));
    expect(toggle().hasAttribute("data-disabled")).toBe(true);
    toggle().click();
    await nextTick();
    expect(control().type).toBe("password");
    view2.unmount();

    render(PasswordInputForm, { props: { readonly: true, defaultValue: "readonly1" } });
    expect(control().readOnly).toBe(true);
    expect(root().hasAttribute("data-readonly")).toBe(true);
    await userEvent.click(toggle());
    expect(control().type).toBe("text");
  });
});

describe("JokiPasswordInput SSR and hydration", () => {
  test("server HTML renders password or visible text with deterministic label/aria-controls ids and hydrates without mismatches", async () => {
    const hiddenHtml = await renderToHtml("./fixtures/SsrPasswordInputFixture.vue", {
      invalid: true,
      initialModel: "hunter22",
    });
    const hiddenDoc = new DOMParser().parseFromString(hiddenHtml, "text/html");
    const label = hiddenDoc.querySelector("label");
    const input = hiddenDoc.querySelector<HTMLInputElement>("input");
    const button = hiddenDoc.querySelector<HTMLButtonElement>("button");

    expect(label?.getAttribute("for")).toBeTruthy();
    expect(label?.getAttribute("for")).toBe(input?.id);
    expect(button?.getAttribute("aria-controls")).toBe(input?.id);
    expect(input?.getAttribute("type")).toBe("password");
    expect(input?.getAttribute("autocomplete")).toBe("current-password");
    expect(input?.getAttribute("spellcheck")).toBe("false");
    expect(input?.getAttribute("autocorrect")).toBe("off");
    expect(input?.getAttribute("autocapitalize")).toBe("off");
    expect(input?.getAttribute("data-state")).toBe("hidden");
    expect(input?.getAttribute("aria-invalid")).toBe("true");
    expect(button?.getAttribute("aria-pressed")).toBe("false");
    expect(button?.getAttribute("type")).toBe("button");

    await hydrate(SsrPasswordInputFixture, {
      html: hiddenHtml,
      props: { invalid: true, initialModel: "hunter22" },
      beforeHydrate(container) {
        container.querySelector<HTMLInputElement>("input")!.value = "typed-before-hydration";
      },
    });

    const hydratedInput = screen.getByTestId<HTMLInputElement>("ssr-control");
    const hydratedToggle = screen.getByTestId("ssr-toggle");
    expect(hydratedInput.value).toBe("typed-before-hydration");
    await waitFor(() =>
      expect(screen.getByTestId("ssr-model").textContent).toBe("typed-before-hydration"),
    );

    await userEvent.click(hydratedToggle);
    expect(hydratedInput.type).toBe("text");
    expect(hydratedToggle.getAttribute("aria-pressed")).toBe("true");

    const shownHtml = await renderToHtml("./fixtures/SsrPasswordInputFixture.vue", {
      defaultVisible: true,
    });
    const shownDoc = new DOMParser().parseFromString(shownHtml, "text/html");
    expect(shownDoc.querySelector("input")?.getAttribute("type")).toBe("text");
    expect(shownDoc.querySelector("button")?.getAttribute("aria-pressed")).toBe("true");
    expect(shownDoc.querySelector("[data-testid='ssr-root']")?.getAttribute("data-state")).toBe(
      "visible",
    );
  });
});
