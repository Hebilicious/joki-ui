import { hydrate, render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import { JokiInputClear } from "../../src/index.js";
import InputEdgeCases from "./fixtures/InputEdgeCases.vue";
import InputForm from "./fixtures/InputForm.vue";
import SsrInputFixture from "./fixtures/SsrInputFixture.vue";

function describedText(el: Element): string {
  const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  return ids
    .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
}

const textbox = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });

describe("JokiInput with JokiField", () => {
  test("label names the input, description merges with own aria-describedby, label click focuses, and required marks the label", async () => {
    render(InputForm);
    const username = textbox("Username");
    const email = textbox("Email");

    expect(username.name).toBe("username");
    expect(email.value).toBe("ada@example.com");
    await waitFor(() => expect(describedText(username)).toBe("Extra hint. Letters and numbers, at least 3."));

    expect(username.hasAttribute("required")).toBe(true);
    expect(username.hasAttribute("data-required")).toBe(true);
    await waitFor(() => expect(screen.getByTestId("username-label").hasAttribute("data-required")).toBe(true));
    expect(screen.getByTestId("email-label").hasAttribute("data-required")).toBe(false);

    await userEvent.click(screen.getByText("Username"));
    expect(document.activeElement).toBe(username);
    await waitFor(() => expect(username.hasAttribute("data-focused")).toBe(true));
  });

  test("marks an invalid input on submit and clears invalid state once valid", async () => {
    render(InputForm);
    const username = textbox("Username");

    await userEvent.type(username, "ad");
    expect(username.hasAttribute("aria-invalid")).toBe(false);
    expect(username.hasAttribute("data-invalid")).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(username.getAttribute("aria-invalid")).toBe("true"));
    expect(username.hasAttribute("data-invalid")).toBe(true);
    expect(describedText(username)).toContain("Enter at least 3 characters.");

    await userEvent.type(username, "a");
    await waitFor(() => expect(username.hasAttribute("aria-invalid")).toBe(false));
    expect(username.hasAttribute("data-valid")).toBe(true);
  });

  test("data-filled follows initial value, typing, clearing, and direct script writes", async () => {
    render(InputForm);
    const username = textbox("Username");
    const email = textbox("Email");

    expect(username.hasAttribute("data-filled")).toBe(false);
    expect(email.hasAttribute("data-filled")).toBe(true);

    await userEvent.type(username, "ada");
    await waitFor(() => expect(username.hasAttribute("data-filled")).toBe(true));

    await userEvent.clear(username);
    await waitFor(() => expect(username.hasAttribute("data-filled")).toBe(false));

    username.value = "quiet";
    await waitFor(() => expect(username.hasAttribute("data-filled")).toBe(true));
    expect(screen.getByTestId("last-action").textContent).toBe("username::input-change");
  });
});

describe("JokiInput value, v-model, cancelable changes, and imperative methods", () => {
  test("controlled v-model keeps every keystroke and reflects external updates", async () => {
    render(InputForm, { props: { controlled: true } });
    const username = textbox("Username");

    await userEvent.type(username, "grace");
    expect(username.value).toBe("grace");
    expect(screen.getByTestId("username-model").textContent).toBe("grace");
    expect(screen.getByTestId("last-action").textContent).toBe("username:grace:input-change");

    await userEvent.click(screen.getByRole("button", { name: "Set website model" }));
    await waitFor(() => expect(textbox("Website").value).toBe("joki.dev"));
  });

  test("a rejected controlled v-model update restores the input value", async () => {
    render(InputForm, { props: { controlled: true, rejectControlled: true } });
    const username = textbox("Username");

    await userEvent.type(username, "abc");
    await waitFor(() => expect(username.value).toBe(""));
    expect(screen.getByTestId("username-model").textContent).toBe("");
  });

  test("a canceled change keeps the text as it was in both uncontrolled and controlled inputs", async () => {
    const view = render(InputForm, { props: { noDigits: true } });
    const username = textbox("Username");

    await userEvent.type(username, "ad1a");
    expect(username.value).toBe("ada");

    view.unmount();

    render(InputForm, { props: { controlled: true, noDigits: true } });
    const controlledUsername = textbox("Username");

    await userEvent.type(controlledUsername, "ad1a");
    expect(controlledUsername.value).toBe("ada");
    expect(screen.getByTestId("username-model").textContent).toBe("ada");
  });

  test("a canceled change waits for an IME composition to end before reverting text", async () => {
    render(InputForm, { props: { noDigits: true } });
    const username = textbox("Username");

    await userEvent.type(username, "ad");
    expect(username.value).toBe("ad");

    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(username, "adx1");
    username.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true, data: "x1" }));
    expect(username.value).toBe("adx1");

    username.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "x1" }));
    expect(username.value).toBe("ad");
  });

  test("exposed setValue and clear report imperative reason and dispatch native input/change", async () => {
    render(InputForm);
    const username = textbox("Username");
    const events: string[] = [];
    username.addEventListener("input", () => events.push("input"));
    username.addEventListener("change", () => events.push("change"));

    await userEvent.click(screen.getByRole("button", { name: "Set imperative" }));
    expect(username.value).toBe("grace");
    expect(screen.getByTestId("last-action").textContent).toBe("username:grace:imperative");
    expect(events).toEqual(["input", "change"]);

    events.length = 0;
    await userEvent.click(screen.getByRole("button", { name: "Clear imperative" }));
    expect(username.value).toBe("");
    expect(screen.getByTestId("last-action").textContent).toBe("username::imperative");
    expect(events).toEqual(["input", "change"]);
  });
});

describe("JokiInputGroup and JokiInputClear", () => {
  test("clicking non-interactive adornments focuses the input while interactive siblings keep their own behavior", async () => {
    render(InputForm);
    const website = textbox("Website");

    await userEvent.click(screen.getByTestId("prefix"));
    expect(document.activeElement).toBe(website);

    const verifyButton = screen.getByRole("button", { name: "Verify" });
    await userEvent.click(verifyButton);
    expect(screen.getByTestId("helper-clicks").textContent).toBe("1");
    expect(document.activeElement).not.toBe(website);
  });

  test("clear button appears only when filled, empties the input, dispatches input/change, reports clear-press, and restores focus", async () => {
    render(InputForm);
    const website = textbox("Website");
    const group = screen.getByTestId("website-group");
    const clearButton = () => screen.queryByRole("button", { name: "Clear website" });

    expect(clearButton()).toBeNull();
    expect(group.hasAttribute("data-filled")).toBe(false);

    await userEvent.type(website, "example.com");
    await waitFor(() => expect(clearButton()).not.toBeNull());
    expect(group.hasAttribute("data-filled")).toBe(true);

    const events: string[] = [];
    website.addEventListener("input", () => events.push(`input:${website.value}`));
    website.addEventListener("change", () => events.push(`change:${website.value}`));

    await userEvent.click(clearButton()!);
    expect(website.value).toBe("");
    expect(document.activeElement).toBe(website);
    expect(screen.getByTestId("website-model").textContent).toBe("");
    expect(screen.getByTestId("last-action").textContent).toBe("website::clear-press");
    expect(events.slice(-2)).toEqual(["input:", "change:"]);
    await waitFor(() => expect(clearButton()).toBeNull());
    expect(group.hasAttribute("data-filled")).toBe(false);
  });

  test("Escape empties a filled field first when JokiInputClear is present, and lets the next Escape pass through", async () => {
    render(InputForm);
    const website = textbox("Website");
    const heard: boolean[] = [];
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") heard.push(event.defaultPrevented);
    };
    document.addEventListener("keydown", onKeydown);
    try {
      await userEvent.type(website, "example.com");
      await userEvent.keyboard("{Escape}");
      expect(website.value).toBe("");
      expect(document.activeElement).toBe(website);
      expect(screen.getByTestId("last-action").textContent).toBe("website::clear-press");

      await userEvent.keyboard("{Escape}");
      expect(heard).toEqual([true, false]);
    } finally {
      document.removeEventListener("keydown", onKeydown);
    }
  });

  test("Escape does not clear when no JokiInputClear is rendered inside JokiInputGroup", async () => {
    render(InputForm, { props: { withClear: false } });
    const website = textbox("Website");
    await userEvent.type(website, "example.com");
    await userEvent.keyboard("{Escape}");
    expect(website.value).toBe("example.com");
  });

  test("works with a plain native input inside JokiInputGroup", async () => {
    render(InputForm);
    const handle = textbox("Handle");
    const clearHandle = () => screen.queryByRole("button", { name: "Clear handle" });

    await waitFor(() => expect(clearHandle()).not.toBeNull());

    await userEvent.click(screen.getByTestId("plain-prefix"));
    expect(document.activeElement).toBe(handle);

    const events: string[] = [];
    handle.addEventListener("input", () => events.push("input"));
    handle.addEventListener("change", () => events.push("change"));

    await userEvent.click(clearHandle()!);
    expect(handle.value).toBe("");
    expect(document.activeElement).toBe(handle);
    expect(events).toEqual(["input", "change"]);
    await waitFor(() => expect(clearHandle()).toBeNull());
  });

  test("JokiInputClear throws a helpful error when used outside JokiInputGroup", () => {
    expect(() => render(JokiInputClear)).toThrow("<JokiInputClear> must be used inside <JokiInputGroup>");
  });
});

describe("JokiInput disabled, readonly, and form reset", () => {
  test("disabled via JokiField or fieldset disables the input, excludes it from submission, and hides JokiInputClear", async () => {
    render(InputForm);
    const website = textbox("Website");
    const group = screen.getByTestId("website-group");
    const clearButton = () => screen.queryByRole("button", { name: "Clear website" });

    await userEvent.type(website, "example.com");
    await waitFor(() => expect(clearButton()).not.toBeNull());

    await userEvent.click(screen.getByRole("button", { name: "Toggle contact" }));
    await waitFor(() => expect(website.disabled).toBe(true));
    expect(website.hasAttribute("data-disabled")).toBe(true);
    expect(group.hasAttribute("data-disabled")).toBe(true);
    expect(clearButton()).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Toggle contact" }));
    await waitFor(() => expect(website.disabled).toBe(false));
    await waitFor(() => expect(clearButton()).not.toBeNull());

    await userEvent.click(screen.getByRole("button", { name: "Toggle fieldset" }));
    await waitFor(() => expect(website.matches(":disabled")).toBe(true));
    expect(website.hasAttribute("data-disabled")).toBe(true);
    expect(group.hasAttribute("data-disabled")).toBe(true);
    expect(clearButton()).toBeNull();

    await userEvent.type(textbox("Username"), "ada");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByTestId("submitted").textContent).toContain("username=ada"));
    expect(screen.getByTestId("submitted").textContent).not.toContain("website=");
    expect(screen.getByTestId("submitted").textContent).toContain("readonlyNote=immutable");
  });

  test("readonly marks data-readonly, keeps the input focusable, and hides JokiInputClear", async () => {
    render(InputForm, { props: { readonlyWebsite: true } });
    const note = textbox("Read-only note");
    const website = textbox("Website");
    const group = screen.getByTestId("website-group");

    expect(note.readOnly).toBe(true);
    expect(note.hasAttribute("data-readonly")).toBe(true);
    await userEvent.click(note);
    expect(document.activeElement).toBe(note);

    await userEvent.click(screen.getByRole("button", { name: "Set website model" }));
    await waitFor(() => expect(website.value).toBe("joki.dev"));
    expect(website.hasAttribute("data-readonly")).toBe(true);
    expect(group.hasAttribute("data-readonly")).toBe(true);
    expect(screen.queryByRole("button", { name: "Clear website" })).toBeNull();
  });

  test("form reset restores uncontrolled and controlled inputs, reports reset reason, and updates data-filled and clear button", async () => {
    render(InputForm, { props: { controlled: true } });
    const username = textbox("Username");
    const email = textbox("Email");
    const website = textbox("Website");

    await userEvent.type(username, "ada");
    await userEvent.clear(email);
    await userEvent.type(email, "bob@example.com");
    await userEvent.type(website, "example.com");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Clear website" })).not.toBeNull());

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => {
      expect(username.value).toBe("");
      expect(screen.getByTestId("username-model").textContent).toBe("");
      expect(email.value).toBe("ada@example.com");
      expect(website.value).toBe("");
      expect(screen.getByTestId("website-model").textContent).toBe("");
    });
    expect(username.hasAttribute("data-filled")).toBe(false);
    expect(email.hasAttribute("data-filled")).toBe(true);
    expect(screen.queryByRole("button", { name: "Clear website" })).toBeNull();
    expect(screen.getByTestId("last-action").textContent).toContain(":reset");
  });

  test("a prevented form reset leaves input state unchanged, stopPropagation resets, and a canceled reset keeps current text", async () => {
    const view = render(InputForm, { props: { controlled: true } });
    const form = screen.getByTestId<HTMLFormElement>("input-form");
    const username = textbox("Username");

    await userEvent.type(username, "ada");
    const prevent = (event: Event) => event.preventDefault();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    window.addEventListener("reset", prevent);
    try {
      form.reset();
      vi.runAllTimers();
      await nextTick();
      expect(username.value).toBe("ada");
      expect(screen.getByTestId("username-model").textContent).toBe("ada");
    } finally {
      window.removeEventListener("reset", prevent);
      vi.useRealTimers();
    }

    const stopOnly = (event: Event) => event.stopPropagation();
    form.addEventListener("reset", stopOnly);
    form.reset();
    await waitFor(() => expect(screen.getByTestId("username-model").textContent).toBe(""));
    expect(username.value).toBe("");
    form.removeEventListener("reset", stopOnly);

    view.unmount();

    render(InputForm, { props: { cancelReset: true } });
    const unc = textbox("Username");
    await userEvent.type(unc, "ada");
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(unc.value).toBe("ada"));
  });
});

describe("JokiInput SSR and hydration", () => {
  test("server HTML connects labels, renders default/model values and field attributes, and hydrates without mismatches", async () => {
    const html = await renderToHtml("./fixtures/SsrInputFixture.vue", { invalid: true });
    const doc = new DOMParser().parseFromString(html, "text/html");

    const emailLabel = Array.from(doc.querySelectorAll("label")).find((l) => l.textContent === "Email");
    const emailInput = doc.querySelector<HTMLInputElement>("input[type='email']");
    expect(emailLabel?.getAttribute("for")).toBeTruthy();
    expect(emailLabel?.getAttribute("for")).toBe(emailInput?.id);
    expect(emailInput?.getAttribute("name")).toBe("email");
    expect(emailInput?.getAttribute("value")).toBe("ada@example.com");
    expect(emailInput?.hasAttribute("required")).toBe(true);
    expect(emailInput?.hasAttribute("data-filled")).toBe(true);
    expect(emailInput?.hasAttribute("data-required")).toBe(true);
    expect(emailInput?.getAttribute("aria-invalid")).toBe("true");
    expect(emailInput?.hasAttribute("data-invalid")).toBe(true);

    const websiteInput = doc.querySelector<HTMLInputElement>("input[name='website']");
    expect(websiteInput?.getAttribute("value")).toBe("example.com");
    expect(websiteInput?.hasAttribute("data-filled")).toBe(true);

    await hydrate(SsrInputFixture, {
      html,
      props: { invalid: true },
      beforeHydrate(container) {
        const preEmail = container.querySelector<HTMLInputElement>("input[type='email']")!;
        preEmail.value = "typed-before-hydration@example.com";
        const preWebsite = container.querySelector<HTMLInputElement>("input[name='website']")!;
        preWebsite.value = "typed-before-hydration.dev";
      },
    });

    const hydratedEmail = screen.getByRole<HTMLInputElement>("textbox", { name: "Email" });
    expect(hydratedEmail.value).toBe("typed-before-hydration@example.com");
    expect(hydratedEmail.hasAttribute("data-filled")).toBe(true);
    await waitFor(() => expect(describedText(hydratedEmail)).toBe("Your work email. Invalid email."));

    const hydratedWebsite = screen.getByRole<HTMLInputElement>("textbox", { name: "Website" });
    expect(hydratedWebsite.value).toBe("typed-before-hydration.dev");
    await waitFor(() => expect(screen.getByTestId("ssr-website-model").textContent).toBe("typed-before-hydration.dev"));
    const clearWebsite = await screen.findByRole("button", { name: "Clear website" });
    await userEvent.click(clearWebsite);
    expect(hydratedWebsite.value).toBe("");
    expect(document.activeElement).toBe(hydratedWebsite);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Clear website" })).toBeNull());
  });

  test("SSR with empty controlled modelValue and non-empty defaultValue renders the model value, not the default", async () => {
    const html = await renderToHtml("./fixtures/SsrInputFixture.vue", {
      initialWebsite: "",
      websiteDefault: "fallback.dev",
    });
    const doc = new DOMParser().parseFromString(html, "text/html");
    const websiteInput = doc.querySelector<HTMLInputElement>("input[name='website']");
    expect(websiteInput?.getAttribute("value")).toBeNull();
    expect(websiteInput?.hasAttribute("data-filled")).toBe(false);
  });
});

describe("JokiInput controlled defaults, modifiers, late defaults, reset handlers, and IME transforms", () => {
  test("controlled input with defaultValue shows modelValue on mount and default changes, and resets to defaultValue", async () => {
    render(InputEdgeCases, { props: { initialControlled: "a", initialDefault: "b" } });
    const input = textbox("Controlled with default");
    expect(input.value).toBe("a");

    await userEvent.click(screen.getByRole("button", { name: "Change default" }));
    await nextTick();
    expect(input.value).toBe("a");

    await userEvent.click(screen.getByRole("button", { name: "Reset combo" }));
    await waitFor(() => {
      expect(input.value).toBe("c");
      expect(screen.getByTestId("combo-model").textContent).toBe("c");
    });
  });

  test("v-model.trim keeps spaces while typing, trims the emitted model, and clears whitespace-only text via clear and Escape", async () => {
    render(InputEdgeCases);
    const input = textbox("Trimmed name");
    const clearButton = () => screen.queryByRole("button", { name: "Clear trimmed" });

    await userEvent.type(input, "  John Smith  ");
    expect(input.value).toBe("  John Smith  ");
    expect(screen.getByTestId("trimmed-model").textContent).toBe("John Smith");

    await userEvent.click(clearButton()!);
    expect(input.value).toBe("");
    await waitFor(() => expect(clearButton()).toBeNull());

    await userEvent.type(input, "   ");
    expect(input.value).toBe("   ");
    expect(screen.getByTestId("trimmed-model").textContent).toBe("");
    await waitFor(() => expect(input.hasAttribute("data-filled")).toBe(true));
    await waitFor(() => expect(clearButton()).not.toBeNull());

    await userEvent.click(clearButton()!);
    expect(input.value).toBe("");
    expect(input.hasAttribute("data-filled")).toBe(false);
    await waitFor(() => expect(clearButton()).toBeNull());

    const heard: boolean[] = [];
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") heard.push(event.defaultPrevented);
    };
    document.addEventListener("keydown", onKeydown);
    try {
      await userEvent.type(input, "   ");
      await waitFor(() => expect(clearButton()).not.toBeNull());
      await userEvent.keyboard("{Escape}");
      expect(input.value).toBe("");
      await waitFor(() => expect(clearButton()).toBeNull());

      await userEvent.keyboard("{Escape}");
      expect(heard).toEqual([true, false]);
    } finally {
      document.removeEventListener("keydown", onKeydown);
    }
  });

  test("late-loading defaultValue updates data-filled, JokiInputGroup, JokiInputClear, and getValue", async () => {
    render(InputEdgeCases);
    const input = textbox("Late default");
    const group = screen.getByTestId("late-group");

    expect(input.value).toBe("");
    expect(input.hasAttribute("data-filled")).toBe(false);
    expect(screen.queryByRole("button", { name: "Clear late" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Load late default" }));
    await waitFor(() => expect(input.value).toBe("abc"));
    await waitFor(() => expect(input.hasAttribute("data-filled")).toBe(true));
    await waitFor(() => expect(group.hasAttribute("data-filled")).toBe(true));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Clear late" })).not.toBeNull());

    await userEvent.click(screen.getByRole("button", { name: "Read late" }));
    expect(screen.getByTestId("late-read").textContent).toBe("abc");

    await userEvent.click(screen.getByRole("button", { name: "Clear late imperative" }));
    await waitFor(() => expect(input.value).toBe(""));
    expect(input.hasAttribute("data-filled")).toBe(false);
  });

  test("a form @reset handler that updates v-model stays in sync with the DOM across repeated resets", async () => {
    render(InputEdgeCases);
    const input = textbox("Reset handled");
    const resetButton = screen.getByRole("button", { name: "Trigger reset handler" });
    expect(input.value).toBe("Ada");

    await userEvent.click(resetButton);
    await waitFor(() => {
      expect(screen.getByTestId("reset-handled-model").textContent).toBe("");
      expect(input.value).toBe("");
    });

    await userEvent.type(input, "Cal");
    await waitFor(() => {
      expect(screen.getByTestId("reset-handled-model").textContent).toBe("Cal");
      expect(input.value).toBe("Cal");
    });

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      screen.getByTestId<HTMLFormElement>("reset-handler-form").reset();
      await nextTick();
      vi.runAllTimers();
      await nextTick();
      expect(screen.getByTestId("reset-handled-model").textContent).toBe("");
      expect(input.value).toBe("");
    } finally {
      vi.useRealTimers();
    }
  });

  test("transforming and external v-model updates during IME composition defer DOM writes and apply on compositionend", async () => {
    render(InputEdgeCases);
    const input = textbox("Uppercased");

    input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "ab");
    input.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true, data: "ab" }));
    await nextTick();
    expect(screen.getByTestId("uppercased-model").textContent).toBe("AB");
    expect(input.value).toBe("ab");

    input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "ab" }));
    await waitFor(() => expect(input.value).toBe("AB"));

    input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "ABcd");
    input.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true, data: "cd" }));
    await nextTick();
    await userEvent.click(screen.getByRole("button", { name: "Load external draft" }));
    await nextTick();
    expect(screen.getByTestId("uppercased-model").textContent).toBe("DRAFT");
    expect(input.value).toBe("ABcd");

    input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "cd" }));
    await waitFor(() => expect(input.value).toBe("DRAFT"));
    expect(screen.getByTestId("uppercased-model").textContent).toBe("DRAFT");

    const locked = textbox("Locked digits");
    locked.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(locked, "12a");
    locked.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true, data: "a" }));
    await nextTick();
    expect(locked.value).toBe("12a");
    locked.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "a" }));
    expect(locked.value).toBe("12");

    const trimmed = textbox("Trimmed name");
    trimmed.focus();
    trimmed.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(trimmed, "John Smith ");
    trimmed.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true, data: "John Smith " }));
    await nextTick();
    trimmed.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "John Smith " }));
    expect(trimmed.value).toBe("John Smith ");
    expect(screen.getByTestId("trimmed-model").textContent).toBe("John Smith");
  });
});
