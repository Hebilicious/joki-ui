import { hydrate, render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import JokiNumberInputDecrement from "../../src/number-input/JokiNumberInputDecrement.vue";
import JokiNumberInputIncrement from "../../src/number-input/JokiNumberInputIncrement.vue";
import JokiNumberInputControl from "../../src/number-input/JokiNumberInputControl.vue";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import NumberInputForm from "./fixtures/NumberInputForm.vue";
import NumberInputInField from "./fixtures/NumberInputInField.vue";

const spinbutton = (name: string) => screen.getByRole<HTMLInputElement>("spinbutton", { name });
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const formDataString = () => {
  const form = document.querySelector("form")!;
  return [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
};

function describedText(el: Element): string {
  const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  return ids
    .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
}

describe("JokiNumberInput", () => {
  test("starts with default values formatted in two locales and percent, with spinbutton ARIA attributes", () => {
    render(NumberInputForm);
    const qty = spinbutton("Quantity");
    const amount = spinbutton("Amount");
    const euro = spinbutton("Euro");
    const rate = spinbutton("Rate");

    expect(qty.value).toBe("1");
    expect(qty.getAttribute("aria-valuenow")).toBe("1");
    expect(qty.getAttribute("aria-valuemin")).toBe("1");
    expect(qty.getAttribute("aria-valuemax")).toBe("99");

    expect(amount.value).toBe("$1,234.50");
    expect(amount.getAttribute("aria-valuenow")).toBe("1234.5");
    expect(amount.getAttribute("aria-valuetext")).toBe("$1,234.50");

    const expectedEuro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(1234.5);
    expect(euro.value).toBe(expectedEuro);
    expect(euro.getAttribute("aria-valuenow")).toBe("1234.5");

    expect(rate.value).toBe("25%");
    expect(rate.getAttribute("aria-valuenow")).toBe("0.25");
  });

  test("keyboard stepping supports ArrowUp/Down, Shift largeStep, Alt smallStep, PageUp/PageDown, Home/End, bounds, and exact cents", async () => {
    render(NumberInputForm);
    const qty = spinbutton("Quantity");
    qty.focus();

    await userEvent.keyboard("{ArrowDown}");
    expect(qty.value).toBe("1");

    await userEvent.keyboard("{ArrowUp}");
    expect(qty.value).toBe("2");
    await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
    expect(qty.value).toBe("12");
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    expect(qty.value).toBe("12.5");
    await userEvent.keyboard("{PageUp}");
    expect(qty.value).toBe("23");
    await userEvent.keyboard("{PageDown}");
    expect(qty.value).toBe("13");
    await userEvent.keyboard("{End}");
    expect(qty.value).toBe("99");
    await userEvent.keyboard("{ArrowUp}");
    expect(qty.value).toBe("99");
    await userEvent.keyboard("{Home}");
    expect(qty.value).toBe("1");

    const unbounded = spinbutton("Unbounded");
    unbounded.focus();
    await userEvent.keyboard("{Home}");
    expect(unbounded.value).toBe("5");
    await userEvent.keyboard("{End}");
    expect(unbounded.value).toBe("5");

    const amount = spinbutton("Amount");
    amount.focus();
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    expect(amount.value).toBe("$1,234.53");
    expect(amount.getAttribute("aria-valuenow")).toBe("1234.53");
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    expect(amount.value).toBe("$1,234.531");

    const rate = spinbutton("Rate");
    rate.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(rate.value).toBe("26%");
    expect(rate.getAttribute("aria-valuenow")).toBe("0.26");
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    expect(rate.value).toBe("26.1%");
    expect(rate.getAttribute("aria-valuenow")).toBe("0.261");

    const empty = spinbutton("Required");
    empty.focus();
    await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
    expect(empty.value).toBe("10");
    await userEvent.clear(empty);
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    expect(empty.value).toBe("0.1");
  });

  test("stepper buttons are omitted from the tab order", async () => {
    render(NumberInputForm);
    button("Before").focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(spinbutton("Quantity"));
    await userEvent.tab();
    expect(document.activeElement).toBe(spinbutton("Amount"));
  });

  test("typing blocks letters, parses full-width digits and two locales, clamps on commit, reverts invalid text, steps from typed text, and fires change only on commit", async () => {
    render(NumberInputForm);
    const form = document.querySelector("form")!;
    const qty = spinbutton("Quantity");
    const amount = spinbutton("Amount");
    const euro = spinbutton("Euro");
    let changeEvents = 0;
    form.addEventListener("change", () => {
      changeEvents += 1;
    });

    await userEvent.click(qty);
    await userEvent.keyboard("a");
    expect(qty.value).toBe("1");

    await userEvent.clear(qty);
    await userEvent.type(qty, "42");
    expect(screen.getByTestId("qty-model").textContent).toBe("42");
    expect(changeEvents).toBe(0);
    expect(screen.getByTestId("commits").textContent).toBe("");

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(changeEvents).toBeGreaterThan(0));
    expect(screen.getByTestId("commits").textContent).toContain("42:input-change");

    await userEvent.clear(qty);
    qty.value = "１２";
    qty.dispatchEvent(new Event("input", { bubbles: true }));
    await userEvent.keyboard("{Enter}");
    expect(qty.value).toBe("12");
    expect(screen.getByTestId("qty-model").textContent).toBe("12");

    await userEvent.clear(qty);
    await userEvent.type(qty, "150");
    expect(qty.value).toBe("150");
    amount.focus();
    await waitFor(() => expect(qty.value).toBe("99"));

    qty.focus();
    await userEvent.clear(qty);
    await userEvent.type(qty, "150");
    await userEvent.keyboard("{ArrowDown}");
    expect(qty.value).toBe("99");

    await userEvent.clear(qty);
    await userEvent.type(qty, "150");
    const dec = button("Decrease quantity");
    dec.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 9, pointerType: "touch", isPrimary: true, bubbles: true, cancelable: true }));
    document.dispatchEvent(new PointerEvent("pointerup", { button: 0, pointerId: 9, pointerType: "touch", isPrimary: true, bubbles: true }));
    await waitFor(() => expect(qty.value).toBe("99"));

    await userEvent.clear(qty);
    await userEvent.type(qty, "10");
    await userEvent.keyboard("{ArrowUp}");
    expect(qty.value).toBe("11");

    qty.value = "not-a-number";
    qty.dispatchEvent(new Event("input", { bubbles: true }));
    amount.focus();
    await waitFor(() => expect(qty.value).toBe("11"));

    await userEvent.clear(amount);
    await userEvent.type(amount, "$2,000");
    euro.focus();
    await waitFor(() => expect(amount.value).toBe("$2,000.00"));

    await userEvent.clear(euro);
    await userEvent.type(euro, "2.500,75");
    qty.focus();
    const expectedEuro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(2500.75);
    await waitFor(() => expect(euro.value).toBe(expectedEuro));
    expect(formDataString()).toContain("amount=2000");
    expect(formDataString()).toContain("euro=2500.75");
  });

  test("stepper buttons step, mark data-at-bound, support hold-repeat, commit once on release, and stop when disabled mid-hold", async () => {
    render(NumberInputForm);
    const qty = spinbutton("Quantity");
    const dec = button("Decrease quantity");
    const inc = button("Increase quantity");

    expect(dec.disabled).toBe(true);
    expect(dec.hasAttribute("data-at-bound")).toBe(true);
    expect(inc.disabled).toBe(false);
    expect(inc.hasAttribute("data-at-bound")).toBe(false);
    expect(inc.getAttribute("aria-controls")).toBe(qty.id);

    await userEvent.click(inc);
    expect(qty.value).toBe("2");
    expect(dec.disabled).toBe(false);
    expect(dec.hasAttribute("data-at-bound")).toBe(false);
    await waitFor(() => expect(screen.getByTestId("commits").textContent).toContain("2:increment-press"));

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const commitsBefore = screen.getByTestId("commits").textContent;
      inc.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true }));
      expect(qty.value).toBe("3");
      await nextTick();
      expect(screen.getByTestId("commits").textContent).toBe(commitsBefore);

      vi.advanceTimersByTime(400);
      expect(qty.value).toBe("4");
      await nextTick();
      vi.advanceTimersByTime(120);
      expect(qty.value).toBe("6");
      await nextTick();
      expect(screen.getByTestId("commits").textContent).toBe(commitsBefore);

      document.dispatchEvent(new PointerEvent("pointerup", { button: 0, pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true }));
      await nextTick();
      expect(screen.getByTestId("commits").textContent).toContain("6:increment-press");

      inc.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 2, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true }));
      expect(qty.value).toBe("7");
      await nextTick();
      vi.advanceTimersByTime(400);
      expect(qty.value).toBe("8");
      await nextTick();
      button("Toggle inc disabled").click();
      await nextTick();
      vi.advanceTimersByTime(300);
      expect(qty.value).toBe("8");
      document.dispatchEvent(new PointerEvent("pointerup", { button: 0, pointerId: 2, pointerType: "mouse", isPrimary: true, bubbles: true }));
    } finally {
      vi.useRealTimers();
    }
  });

  test("individually disabled stepper button ignores clicks while the other steps", async () => {
    render(NumberInputForm, { props: { initialQty: 5, disableInc: true } });
    const qty = spinbutton("Quantity");
    const inc = button("Increase quantity");
    const dec = button("Decrease quantity");

    expect(inc.disabled).toBe(true);
    expect(inc.getAttribute("aria-disabled")).toBe("true");
    inc.click();
    expect(qty.value).toBe("5");

    await userEvent.click(dec);
    expect(qty.value).toBe("4");
  });

  test("mouse wheel steps only when enabled and focused, and commits after pause", async () => {
    const view = render(NumberInputForm, { props: { initialQty: 5, wheelEnabled: false } });
    const qty = spinbutton("Quantity");

    qty.focus();
    qty.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true }));
    expect(qty.value).toBe("5");

    await view.rerender({ initialQty: 5, wheelEnabled: true });
    await nextTick();
    button("Before").focus();
    qty.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true }));
    expect(qty.value).toBe("5");

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      qty.focus();
      qty.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true }));
      expect(qty.value).toBe("6");
      await nextTick();
      qty.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, shiftKey: true, bubbles: true, cancelable: true }));
      expect(qty.value).toBe("16");
      await nextTick();
      expect(screen.getByTestId("commits").textContent).toBe("");

      vi.advanceTimersByTime(300);
      await nextTick();
      expect(screen.getByTestId("commits").textContent).toContain("16:wheel");
    } finally {
      vi.useRealTimers();
    }
  });

  test("handles disabled, fieldset-disabled, readonly, required validation, canceled valueChange, form submit raw values, and form reset", async () => {
    render(NumberInputForm, { props: { readonlyMode: true, requireNeeded: true } });
    const form = document.querySelector("form")!;

    const locked = spinbutton("Locked");
    expect(locked.disabled).toBe(true);
    expect(locked.getAttribute("aria-disabled")).toBe("true");
    expect(locked.hasAttribute("data-disabled")).toBe(true);
    expect(formDataString()).not.toContain("locked=");

    const ro = spinbutton("Read-only");
    expect(ro.readOnly).toBe(true);
    expect(ro.getAttribute("aria-readonly")).toBe("true");
    expect(ro.hasAttribute("data-readonly")).toBe(true);
    ro.focus();
    expect(document.activeElement).toBe(ro);
    await userEvent.keyboard("{ArrowUp}");
    expect(ro.value).toBe("5");
    expect(formDataString()).toContain("readonly-num=5");

    expect(form.checkValidity()).toBe(false);
    const req = spinbutton("Required");
    await userEvent.type(req, "7");
    await userEvent.keyboard("{Enter}");
    expect(form.checkValidity()).toBe(true);
    await waitFor(() => expect(screen.getByTestId("submit-count").textContent).toBe("1"));

    await userEvent.click(button("Toggle fieldset"));
    await waitFor(() => expect(spinbutton("Grouped").hasAttribute("data-disabled")).toBe(true));
    expect(formDataString()).not.toContain("group-num=");
    await userEvent.click(button("Toggle fieldset"));
    await waitFor(() => expect(spinbutton("Grouped").hasAttribute("data-disabled")).toBe(false));
    expect(formDataString()).toContain("group-num=4");

    await userEvent.click(button("Save"));
    await waitFor(() => expect(screen.getByTestId("submit-count").textContent).toBe("2"));
    expect(screen.getByTestId("submitted").textContent).toContain("amount=1234.5");
    expect(screen.getByTestId("submitted").textContent).toContain("required-num=7");

    await userEvent.click(button("Increase quantity"));
    expect(spinbutton("Quantity").value).toBe("2");
    await userEvent.click(button("Reset"));
    await waitFor(() => expect(spinbutton("Quantity").value).toBe("1"));
  });

  test("a canceled valueChange keeps the value unchanged", async () => {
    render(NumberInputForm, { props: { initialQty: 5, cancelQty: true } });
    const qty = spinbutton("Quantity");
    qty.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(qty.value).toBe("5");
    expect(screen.getByTestId("qty-model").textContent).toBe("5");
    expect(screen.getByTestId("commits").textContent).toBe("");
  });

  test("wires into JokiField for label, description, validation error, invalid, disabled, and raw name submission", async () => {
    const view = render(NumberInputInField);
    const input = spinbutton("Budget");
    await waitFor(() => expect(describedText(input)).toBe("Monthly limit in USD."));

    await userEvent.click(screen.getByText("Budget"));
    expect(document.activeElement).toBe(input);

    await userEvent.click(button("Submit"));
    await waitFor(() => expect(screen.getByTestId("budget-error").textContent).toBe("Budget is required."));
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(input);

    await userEvent.type(input, "250");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByTestId("budget-error")).toBeNull());
    expect(input.value).toBe("$250.00");

    await userEvent.click(button("Submit"));
    await waitFor(() => expect(screen.getByTestId("field-submitted").textContent).toBe("budget=250"));

    await view.rerender({ disabled: true });
    await waitFor(() => expect(input.disabled).toBe(true));
    expect(button("Increase budget").disabled).toBe(true);
  });

  test("throws helpful out-of-root errors for child parts", () => {
    expect(() => render(JokiNumberInputControl)).toThrow("<JokiNumberInputControl> must be used inside <JokiNumberInput>");
    expect(() => render(JokiNumberInputIncrement)).toThrow(
      "<JokiNumberInputIncrement> must be used inside <JokiNumberInput>",
    );
    expect(() => render(JokiNumberInputDecrement)).toThrow(
      "<JokiNumberInputDecrement> must be used inside <JokiNumberInput>",
    );
  });

  describe("server rendering and hydration", () => {
    test("server HTML renders formatted input and hidden raw input for pre-hydration submit and reset", async () => {
      const html = await renderToHtml("./fixtures/NumberInputForm.vue", { initialQty: 3 });
      const host = document.body.appendChild(document.createElement("div"));
      try {
        host.innerHTML = html;
        const form = host.querySelector("form")!;
        const amountInput = host.querySelector<HTMLInputElement>('input[aria-label="Amount"]')!;
        expect(amountInput.value).toBe("$1,234.50");
        expect(amountInput.getAttribute("role")).toBe("spinbutton");
        expect(amountInput.getAttribute("aria-valuenow")).toBe("1234.5");

        const data = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
        expect(data).toContain("quantity=3");
        expect(data).toContain("amount=1234.5");
        expect(data).not.toContain("locked=");
      } finally {
        host.remove();
      }
    });

    test("hydrates without mismatches, adopts pre-hydration typed text on a lang container, and works interactively afterward", async () => {
      const html = await renderToHtml("./fixtures/NumberInputForm.vue", { initialQty: 3 });
      await hydrate(NumberInputForm, {
        html,
        props: { initialQty: 3 },
        beforeHydrate: (container) => {
          container.lang = "en";
          const amountInput = container.querySelector<HTMLInputElement>('input[aria-label="Amount"]')!;
          amountInput.value = "$4,200";
        },
      });

      const qty = spinbutton("Quantity");
      expect(qty.value).toBe("3");
      expect(spinbutton("Amount").value).toBe("$4,200.00");
      expect(formDataString()).toContain("amount=4200");

      await userEvent.click(button("Increase quantity"));
      expect(qty.value).toBe("4");
      expect(formDataString()).toContain("quantity=4");
    });
  });

  test("passes the WAI-ARIA spinbutton pattern check, left to right and right to left", async () => {
    await checkPatternInBothDirections("spinbutton", async (container) => {
      render(NumberInputForm, { container, props: { initialQty: 5, readonlyMode: true } });
    });
  });
});
