import { hydrate, render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import { JokiFieldLegend } from "../../src/index.js";
import FaceField from "./fixtures/FaceField.vue";
import FieldForm from "./fixtures/FieldForm.vue";
import FieldSetFixture from "./fixtures/FieldSetFixture.vue";
import NativeInputsField from "./fixtures/NativeInputsField.vue";
import SelectInField from "./fixtures/SelectInField.vue";
import SsrFieldFixture from "./fixtures/SsrFieldFixture.vue";
import ControlsInField from "./fixtures/ControlsInField.vue";

function describedText(el: Element): string {
  const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  return ids
    .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
}

describe("JokiField labelling and description", () => {
  test("the label names the control, the description describes it, and clicking the label focuses it", async () => {
    render(FieldForm);
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Email" });
    expect(input.name).toBe("email");
    await waitFor(() => expect(describedText(input)).toBe("We never share it."));
    expect(input.hasAttribute("data-required")).toBe(true);
    expect(input.hasAttribute("aria-invalid")).toBe(false);

    await userEvent.click(screen.getByText("Email"));
    expect(document.activeElement).toBe(input);
    await waitFor(() => expect(screen.getByTestId("email-field").hasAttribute("data-focused")).toBe(true));

    await userEvent.tab();
    await waitFor(() => expect(screen.getByTestId("email-field").hasAttribute("data-focused")).toBe(false));
  });

  test("wires plain native inputs, textareas, and a non-label JokiFieldLabel", async () => {
    render(NativeInputsField);
    const display = screen.getByRole<HTMLInputElement>("textbox", { name: "Display name" });
    expect(display.name).toBe("displayName");
    await waitFor(() => expect(describedText(display)).toBe("Extra hint. Shown on your profile."));

    const bio = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Bio" });
    expect(bio.tagName).toBe("TEXTAREA");
    expect(bio.name).toBe("bio");
    await waitFor(() => expect(describedText(bio)).toBe("Tell us about yourself."));

    await userEvent.click(screen.getByText("Bio"));
    expect(document.activeElement).toBe(bio);

    await userEvent.click(screen.getByRole("button", { name: "Save native" }));
    await waitFor(() => expect(screen.getByTestId("native-error").textContent).toBe("Display name is required."));
    expect(display.getAttribute("aria-invalid")).toBe("true");
    expect(describedText(display)).toBe("Extra hint. Shown on your profile. Display name is required.");
    expect(document.activeElement).toBe(display);

    const alias = screen.getByTestId<HTMLInputElement>("alias-input");
    expect(alias.getAttribute("aria-labelledby")).toBe("custom-alias-name");
    alias.focus();
    await waitFor(() => expect(alias.hasAttribute("data-focused")).toBe(true));
    expect(alias.getAttribute("aria-labelledby")).toBe("custom-alias-name");

    display.setAttribute("aria-labelledby", "custom-alias-name");
    display.focus();
    await waitFor(() => expect(display.hasAttribute("data-focused")).toBe(true));
    expect(display.getAttribute("aria-labelledby")).toBe("custom-alias-name");
  });

  test("a label wrapping a field names the control, checks it when clicked anywhere, and keeps its description", async () => {
    render(NativeInputsField);
    const checkbox = screen.getByRole<HTMLInputElement>("checkbox", { name: /Accept terms/ });
    await waitFor(() => expect(describedText(checkbox)).toBe("Required to create an account."));
    expect(checkbox.checked).toBe(false);

    await userEvent.click(screen.getByText("Accept terms"));
    expect(checkbox.checked).toBe(true);
  });

  test("a wrapping label names a control that renders after it", async () => {
    render(NativeInputsField);
    expect(screen.queryByTestId("late-input")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Show late" }));
    const lateInput = await screen.findByRole<HTMLInputElement>("textbox", { name: "Late input" });
    expect(lateInput).toBe(screen.getByTestId("late-input"));
  });

  test("an error outside a field follows its match, stays hidden regardless of class display, and shows late children", async () => {
    const view = render(NativeInputsField, { props: { outsideMatch: false, showOutsideChild: false } });
    expect(screen.queryByTestId("outside-error")).toBeNull();

    await view.rerender({ outsideMatch: true, showOutsideChild: false });
    const err = await screen.findByTestId("outside-error");
    expect(err.textContent?.trim()).toBe("");

    await view.rerender({ outsideMatch: true, showOutsideChild: true });
    await waitFor(() => expect(screen.getByTestId("outside-error").textContent?.trim()).toBe("Outside message"));
  });
});

describe("JokiField errors and validation", () => {
  test("errors stay hidden until submit, replace the browser message, focus the first invalid control, describe while shown, update live, and hide on reset", async () => {
    render(FieldForm, { props: { matchedErrors: true, withSecondField: true } });
    const email = screen.getByRole<HTMLInputElement>("textbox", { name: "Email" });
    const username = screen.getByRole<HTMLInputElement>("textbox", { name: "Username" });

    expect(screen.queryByTestId("missing-error")).toBeNull();
    expect(screen.queryByTestId("format-error")).toBeNull();
    expect(screen.queryByTestId("username-error")).toBeNull();
    expect(email.hasAttribute("aria-invalid")).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByTestId("missing-error").textContent).toBe("Email is required."));
    expect(screen.queryByTestId("format-error")).toBeNull();
    expect(screen.getByTestId("username-error").textContent).toBe("Username is required.");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(username.getAttribute("aria-invalid")).toBe("true");
    expect(describedText(email)).toBe("We never share it. Email is required.");
    expect(document.activeElement).toBe(email);

    await userEvent.type(email, "bad");
    await waitFor(() => expect(screen.queryByTestId("missing-error")).toBeNull());
    await waitFor(() => expect(screen.getByTestId("format-error").textContent).toBe("Enter a valid email."));
    expect(describedText(email)).toBe("We never share it. Enter a valid email.");

    await userEvent.clear(email);
    await userEvent.type(email, "ada@example.com");
    await waitFor(() => expect(screen.queryByTestId("format-error")).toBeNull());
    expect(email.hasAttribute("aria-invalid")).toBe(false);
    expect(email.hasAttribute("data-valid")).toBe(true);
    expect(describedText(email)).toBe("We never share it.");

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(screen.queryByTestId("username-error")).toBeNull());
    expect(username.hasAttribute("aria-invalid")).toBe(false);
    expect(email.hasAttribute("data-valid")).toBe(false);
  });

  test("an empty JokiFieldError shows the browser's validationMessage", async () => {
    render(FieldForm, { props: { browserMessage: true } });
    const email = screen.getByRole<HTMLInputElement>("textbox", { name: "Email" });
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByTestId("email-error").textContent).toBe(email.validationMessage));
    expect(email.validationMessage.length).toBeGreaterThan(0);
  });

  test("errors update when state set from script changes the value once shown", async () => {
    render(FieldForm, { props: { matchedErrors: true } });
    const email = screen.getByRole<HTMLInputElement>("textbox", { name: "Email" });

    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByTestId("missing-error")).toBeTruthy());

    await userEvent.click(screen.getByRole("button", { name: "Set invalid email" }));
    await waitFor(() => expect(screen.getByTestId("format-error")).toBeTruthy());
    expect(screen.queryByTestId("missing-error")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Set valid email" }));
    await waitFor(() => expect(screen.queryByTestId("format-error")).toBeNull());
    expect(email.hasAttribute("aria-invalid")).toBe(false);
  });

  test("an explicit JokiFieldError with match=true marks the control aria-invalid", async () => {
    render(FieldForm, { props: { forcedError: true } });
    const email = screen.getByRole<HTMLInputElement>("textbox", { name: "Email" });
    await waitFor(() => expect(screen.getByTestId("forced-error").textContent).toBe("Server rejected this email."));
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByTestId("email-field").hasAttribute("data-invalid")).toBe(true);
    expect(describedText(email)).toBe("We never share it. Server rejected this email.");
  });

  test("a field marked invalid shows its error right away, and a field marked valid never shows browser errors", async () => {
    const view = render(FieldForm, { props: { invalid: true } });
    const email = screen.getByRole<HTMLInputElement>("textbox", { name: "Email" });
    expect(screen.getByTestId("email-error").textContent).toBe("Please enter an email.");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByTestId("email-field").hasAttribute("data-invalid")).toBe(true);

    await view.rerender({ invalid: false });
    await waitFor(() => expect(screen.queryByTestId("email-error")).toBeNull());
    expect(email.hasAttribute("aria-invalid")).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.queryByTestId("email-error")).toBeNull();
    expect(email.hasAttribute("aria-invalid")).toBe(false);
  });

  test("counts a form-associated custom element inside the field", async () => {
    const tag = "joki-test-face-input";
    if (!customElements.get(tag)) {
      class TestFaceInput extends HTMLElement {
        static formAssociated = true;
        #internals: ElementInternals;
        constructor() {
          super();
          this.#internals = this.attachInternals();
        }
        connectedCallback() {
          this.tabIndex = 0;
          this.setAttribute("role", "textbox");
          this.#internals.setValidity({ valueMissing: true }, "Custom missing value", this);
        }
        get willValidate() {
          return this.#internals.willValidate;
        }
        get validity() {
          return this.#internals.validity;
        }
        get validationMessage() {
          return this.#internals.validationMessage;
        }
      }
      customElements.define(tag, TestFaceInput);
    }

    render(FaceField);
    await userEvent.click(screen.getByRole("button", { name: "Check face" }));
    await waitFor(() => expect(screen.getByTestId("face-err").textContent).toBe("Custom missing value"));
  });
});

describe("JokiField with JokiSelect", () => {
  test("label names JokiSelectTrigger, description and error describe it, invalid sets aria-invalid, and disabled disables opening", async () => {
    const view = render(SelectInField);
    const trigger = screen.getByRole("combobox", { name: "Region" });
    await waitFor(() => expect(describedText(trigger)).toBe("Extra select note. Choose your home server region."));
    expect(trigger.hasAttribute("aria-invalid")).toBe(false);

    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("option", { name: "Mediah" }));
    await waitFor(() => expect(trigger.textContent?.trim()).toBe("Mediah"));

    await view.rerender({ invalid: true });
    await waitFor(() => expect(trigger.getAttribute("aria-invalid")).toBe("true"));
    await waitFor(() =>
      expect(describedText(trigger)).toBe("Extra select note. Choose your home server region. Please select a region."),
    );

    await view.rerender({ invalid: false, disabled: true });
    await waitFor(() => expect(trigger.getAttribute("aria-disabled")).toBe("true"));
    expect(trigger.hasAttribute("data-disabled")).toBe(true);
    await userEvent.click(trigger, { force: true });
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.queryByRole("listbox")).toBeNull();

    await view.rerender({ invalid: false, disabled: false, setDisabled: true });
    await waitFor(() => expect(trigger.getAttribute("aria-disabled")).toBe("true"));
    await userEvent.click(trigger, { force: true });
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  test("searchable JokiSelect inside JokiField is named by JokiFieldLabel", async () => {
    render(SelectInField, { props: { searchable: true } });
    const trigger = screen.getByRole("button", { name: "Region" });
    await waitFor(() => expect(describedText(trigger)).toBe("Extra select note. Choose your home server region."));
    await userEvent.click(trigger);
    const search = await screen.findByRole("combobox", { name: "Search region" });
    expect(document.activeElement).toBe(search);
  });
});

describe("JokiFieldSet", () => {
  test("the legend names the group and the group description describes it", async () => {
    render(FieldSetFixture);
    const group = screen.getByRole("group", { name: "Shipping address" });
    await waitFor(() => expect(describedText(group)).toBe("Where to send your order."));
  });

  test("a disabled field set disables controls, excludes them from form submission, marks field parts disabled, and re-enabling restores them", async () => {
    render(FieldSetFixture, { props: { disabled: true } });
    const cityInput = screen.getByTestId<HTMLInputElement>("city-input");
    const form = screen.getByTestId<HTMLFormElement>("set-form");

    expect(cityInput.matches(":disabled")).toBe(true);
    expect(form.checkValidity()).toBe(true);
    expect(screen.getByTestId("shipping-set").hasAttribute("data-disabled")).toBe(true);
    expect(screen.getByTestId("shipping-legend").hasAttribute("data-disabled")).toBe(true);
    expect(screen.getByTestId("shipping-desc").hasAttribute("data-disabled")).toBe(true);
    expect(screen.getByTestId("city-field").hasAttribute("data-disabled")).toBe(true);
    expect(screen.getByTestId("city-label").hasAttribute("data-disabled")).toBe(true);
    expect(screen.getByTestId("city-desc").hasAttribute("data-disabled")).toBe(true);
    expect(cityInput.hasAttribute("data-disabled")).toBe(true);

    await userEvent.click(screen.getByRole("button", { name: "Submit set" }));
    expect(screen.getByTestId("submitted-data").textContent).toBe("");

    await userEvent.click(screen.getByRole("button", { name: "Toggle disabled" }));
    await waitFor(() => expect(cityInput.matches(":disabled")).toBe(false));
    expect(screen.getByTestId("city-field").hasAttribute("data-disabled")).toBe(false);
    expect(screen.getByTestId("city-label").hasAttribute("data-disabled")).toBe(false);

    const postal = screen.getByRole<HTMLInputElement>("textbox", { name: "Postal code" });
    await userEvent.type(postal, "10001");
    await userEvent.click(screen.getByRole("button", { name: "Submit set" }));
    expect(screen.getByTestId("submitted-data").textContent).toBe("city=Calpheon&postal=10001");
  });

  test("JokiFieldLegend throws when used outside JokiFieldSet", () => {
    expect(() => render(JokiFieldLegend)).toThrow("<JokiFieldLegend> must be used inside <JokiFieldSet>");
  });
});

describe("JokiField SSR and hydration", () => {
  test("server HTML connects labels to controls and hydrates without mismatches", async () => {
    const html = await renderToHtml("./fixtures/SsrFieldFixture.vue", { invalid: true });
    const doc = new DOMParser().parseFromString(html, "text/html");
    const emailLabel = Array.from(doc.querySelectorAll("label")).find((l) => l.textContent === "Email");
    const emailInput = doc.querySelector<HTMLInputElement>("input[type='email']");
    expect(emailLabel?.getAttribute("for")).toBeTruthy();
    expect(emailLabel?.getAttribute("for")).toBe(emailInput?.id);
    expect(emailInput?.getAttribute("aria-invalid")).toBe("true");
    expect(doc.body.textContent).toContain("Invalid email.");

    const regionLabel = Array.from(doc.querySelectorAll("label")).find((l) => l.textContent === "Region");
    const regionButton = doc.querySelector<HTMLButtonElement>("button[role='combobox']");
    expect(regionLabel?.getAttribute("for")).toBeTruthy();
    expect(regionLabel?.getAttribute("for")).toBe(regionButton?.id);

    await hydrate(SsrFieldFixture, { html, props: { invalid: true } });

    const hydratedEmail = screen.getByRole<HTMLInputElement>("textbox", { name: "Email" });
    await waitFor(() => expect(describedText(hydratedEmail)).toBe("Your work email. Invalid email."));
    expect(hydratedEmail.getAttribute("aria-invalid")).toBe("true");

    const hydratedRegion = screen.getByRole("combobox", { name: "Region" });
    await waitFor(() => expect(describedText(hydratedRegion)).toBe("Server region."));
    await userEvent.click(hydratedRegion);
    await userEvent.click(await screen.findByRole("option", { name: "Calpheon" }));
    await waitFor(() => expect(hydratedRegion.textContent?.trim()).toBe("Calpheon"));
  });

  test("Switch, RadioGroup, and SegmentedControl emit SSR field attributes without invalid disabled on radiogroup and propagate disabled/required", async () => {
    const html = await renderToHtml("./fixtures/ControlsInField.vue", { disabled: true, invalid: true });
    const doc = new DOMParser().parseFromString(html, "text/html");

    const swLabel = [...doc.querySelectorAll("label")].find((el) => el.textContent === "Email alerts")!;
    const swDesc = [...doc.querySelectorAll("p")].find((el) => el.textContent === "Toggle alert emails.")!;
    const sw = doc.querySelector<HTMLElement>('[role="switch"]')!;
    expect(sw.id).toBeTruthy();
    expect(swLabel.getAttribute("for")).toBe(sw.id);
    expect(sw.getAttribute("aria-labelledby")).toBe(swLabel.id);
    expect(sw.getAttribute("aria-describedby")).toBe(swDesc.id);
    expect(sw.getAttribute("aria-invalid")).toBe("true");
    expect(sw.hasAttribute("data-disabled")).toBe(true);
    expect(doc.querySelector<HTMLInputElement>('input[type="checkbox"][name="alerts"]')).not.toBeNull();

    const radioLabel = [...doc.querySelectorAll("label")].find((el) => el.textContent === "Billing plan")!;
    const segLabel = [...doc.querySelectorAll("label")].find((el) => el.textContent === "Layout view")!;
    const groups = [...doc.querySelectorAll<HTMLElement>('[role="radiogroup"]')];
    expect(groups).toHaveLength(2);
    expect(groups[0]?.getAttribute("aria-labelledby")).toBe(radioLabel.id);
    expect(groups[1]?.getAttribute("aria-labelledby")).toBe(segLabel.id);
    for (const group of groups) {
      expect(group.id).toBeTruthy();
      expect(group.hasAttribute("disabled")).toBe(false);
      expect(group.getAttribute("aria-disabled")).toBe("true");
      expect(group.getAttribute("aria-invalid")).toBe("true");
      expect(group.hasAttribute("data-disabled")).toBe(true);
    }

    const view = render(ControlsInField, { props: { disabled: false, required: true } });
    const swControl = await screen.findByRole("switch", { name: "Email alerts" });
    const radioGroup = await screen.findByRole("radiogroup", { name: "Billing plan" });
    const segGroup = await screen.findByRole("radiogroup", { name: "Layout view" });

    await waitFor(() => {
      expect(describedText(swControl)).toBe("Toggle alert emails.");
      expect(describedText(radioGroup)).toBe("Pick a plan.");
      expect(describedText(segGroup)).toBe("Pick a layout.");
      expect(screen.getByTestId("switch-field").hasAttribute("data-required")).toBe(true);
      expect(screen.getByTestId("radio-field").hasAttribute("data-required")).toBe(true);
      expect(screen.getByTestId("segmented-field").hasAttribute("data-required")).toBe(true);
    });

    await view.rerender({ disabled: true, required: false });
    await waitFor(() => {
      expect(swControl.hasAttribute("data-disabled")).toBe(true);
      expect(radioGroup.getAttribute("aria-disabled")).toBe("true");
      expect(radioGroup.hasAttribute("disabled")).toBe(false);
      expect(segGroup.getAttribute("aria-disabled")).toBe("true");
      expect(segGroup.hasAttribute("disabled")).toBe(false);
      expect(screen.getByTestId("switch-field").hasAttribute("data-required")).toBe(false);
      expect(screen.getByTestId("radio-field").hasAttribute("data-required")).toBe(false);
      expect(screen.getByTestId("segmented-field").hasAttribute("data-required")).toBe(false);
    });

    const descEl = screen.getByText("Toggle alert emails.");
    descEl.removeAttribute("id");
    await waitFor(() => expect(swControl.hasAttribute("aria-describedby")).toBe(false));
  });
});
