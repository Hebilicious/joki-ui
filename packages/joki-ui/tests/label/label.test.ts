import { hydrate, render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import LabelShowcase from "./fixtures/LabelShowcase.vue";
import SsrLabelFixture from "./fixtures/SsrLabelFixture.vue";

describe("JokiLabel", () => {
  test("names native inputs by for and by wrapping, focuses them on click, and runs call-site listeners", async () => {
    const view = render(LabelShowcase);
    const emailLabel = screen.getByText("Email");
    expect(emailLabel.tagName).toBe("LABEL");
    expect(emailLabel.classList.contains("email-label")).toBe(true);

    await userEvent.click(emailLabel);
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Email" }));
    expect(view.emitted("labelClick")).toEqual([[]]);

    await userEvent.click(screen.getByText("Display name"));
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Display name" }));
  });

  test("names a JokiRadioGroup and focuses its checked radio on click", async () => {
    render(LabelShowcase);
    const group = await screen.findByRole("radiogroup", { name: "Plan" });
    expect(group).toBeTruthy();

    await userEvent.click(screen.getByText("Plan"));
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Pro" }));
  });

  test("names a single-thumb JokiSlider thumb and a multi-thumb JokiSlider group, and focuses the thumb on click", async () => {
    render(LabelShowcase);
    const thumb = await screen.findByRole<HTMLInputElement>("slider", { name: "Volume" });
    await userEvent.click(screen.getByText("Volume"));
    expect(document.activeElement).toBe(thumb);
    expect(thumb.value).toBe("40");

    const rangeGroup = await screen.findByRole("group", { name: "Price range" });
    expect(rangeGroup).toBeTruthy();
    await userEvent.click(screen.getByText("Price range"));
    expect(document.activeElement).toBe(screen.getByRole("slider", { name: "Minimum price" }));
  });

  test("names and toggles wrapped JokiCheckbox, non-native JokiCheckbox, and focuses first enabled item in JokiCheckboxGroup", async () => {
    render(LabelShowcase);
    const terms = screen.getByRole("checkbox", { name: "Accept terms" });
    await userEvent.click(screen.getByText("Accept terms"));
    expect(terms.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(terms);
    expect(terms.getAttribute("aria-checked")).toBe("false");

    const newsletter = await screen.findByRole("checkbox", { name: "Newsletter" });
    await userEvent.click(screen.getByText("Newsletter"));
    expect(newsletter.getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(newsletter);

    const toppings = await screen.findByRole("group", { name: "Toppings" });
    expect(toppings).toBeTruthy();
    await userEvent.click(screen.getByText("Toppings"));
    expect(document.activeElement).toBe(screen.getByRole("checkbox", { name: "Cheese" }));
  });

  test("names and activates JokiSwitch (button and non-native) and JokiSelect", async () => {
    render(LabelShowcase);
    const wifi = screen.getByRole("switch", { name: "Wi-Fi" });
    await userEvent.click(screen.getByText("Wi-Fi"));
    expect(wifi.getAttribute("aria-checked")).toBe("true");

    const bluetooth = await screen.findByRole("switch", { name: "Bluetooth" });
    await userEvent.click(screen.getByText("Bluetooth"));
    expect(bluetooth.getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(bluetooth);

    const ship = await screen.findByRole("combobox", { name: "Ship" });
    await userEvent.click(screen.getByText("Ship"));
    expect(document.activeElement).toBe(ship);
  });

  test("ignores clicks on labels of disabled custom controls", async () => {
    render(LabelShowcase);
    const locked = await screen.findByRole("switch", { name: "Locked switch" });
    await userEvent.click(screen.getByText("Locked switch"));
    expect(locked.getAttribute("aria-checked")).toBe("false");
    expect(document.activeElement).not.toBe(locked);
  });

  test("preserves author-supplied aria-label and aria-labelledby, and falls back when aria-label is removed", async () => {
    const view = render(LabelShowcase, { props: { deliveryHasAriaLabel: true } });
    expect(screen.getByRole("radiogroup", { name: "Delivery speed" })).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "Explicit heading" })).toBeTruthy();

    await view.rerender({ deliveryHasAriaLabel: false });
    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Delivery" })).toBeTruthy());
  });

  test("names and focuses a control rendered after the label", async () => {
    render(LabelShowcase);
    await userEvent.click(screen.getByRole("button", { name: "Show quantity" }));
    const spinbutton = await screen.findByRole("spinbutton", { name: "Quantity" });
    await userEvent.click(screen.getByText("Quantity"));
    expect(document.activeElement).toBe(spinbutton);
  });

  test("combines multiple labels in document order and cleans up on for change or unmount", async () => {
    const view = render(LabelShowcase, {
      props: { showSecondLabel: true, showDynamicLabel: true, dynamicFor: "dynamic-a" },
    });
    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Primary (required)" })).toBeTruthy());

    await view.rerender({ showSecondLabel: false, showDynamicLabel: true, dynamicFor: "dynamic-a" });
    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Primary" })).toBeTruthy());

    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Dynamic label" }).id).toBe("dynamic-a"));
    await view.rerender({ showSecondLabel: false, showDynamicLabel: true, dynamicFor: "dynamic-b" });
    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Dynamic label" }).id).toBe("dynamic-b"));
    expect(document.getElementById("dynamic-a")?.hasAttribute("aria-labelledby")).toBe(false);

    await view.rerender({ showSecondLabel: false, showDynamicLabel: false, dynamicFor: "dynamic-b" });
    await waitFor(() => expect(document.getElementById("dynamic-b")?.hasAttribute("aria-labelledby")).toBe(false));
  });

  test("does not hijack interactive links inside the label and supports non-label elements via as", async () => {
    const view = render(LabelShowcase);
    const privacy = await screen.findByRole("switch", { name: /Privacy/ });
    await userEvent.click(screen.getByRole("link", { name: "Read policy" }));
    expect(view.emitted("linkClick")).toEqual([[]]);
    expect(privacy.getAttribute("aria-checked")).toBe("false");

    const spanLabel = screen.getByText("Span label");
    expect(spanLabel.tagName).toBe("SPAN");
    const target = await screen.findByRole("switch", { name: "Span label" });
    await userEvent.click(spanLabel);
    expect(target.getAttribute("aria-checked")).toBe("true");
  });

  test("prevents double-click text selection on the label while keeping double-click selection inside a wrapped input", async () => {
    render(LabelShowcase);
    await userEvent.dblClick(screen.getByText("Plan"));
    expect(window.getSelection()?.toString() ?? "").toBe("");

    const wrappedInput = screen.getByTestId<HTMLInputElement>("wrapped-native-input");
    await userEvent.dblClick(wrappedInput);
    expect(wrappedInput.selectionStart).toBe(0);
    expect(wrappedInput.selectionEnd).toBe(3);
  });

  test("wraps a custom non-native control without double-toggling, respects custom id, and honors defaultPrevented", async () => {
    render(LabelShowcase);
    const customBox = await screen.findByRole("checkbox", { name: "Custom wrapped" });
    await userEvent.click(screen.getByText("Custom wrapped"));
    expect(customBox.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(customBox);
    expect(customBox.getAttribute("aria-checked")).toBe("false");

    const customIdGroup = await screen.findByRole("radiogroup", { name: "Custom id label" });
    expect(customIdGroup.getAttribute("aria-labelledby")).toBe("custom-label-id");

    const prevented = await screen.findByRole("switch", { name: "Prevented label" });
    await userEvent.click(screen.getByText("Prevented label"));
    expect(prevented.getAttribute("aria-checked")).toBe("false");
  });
});

describe("JokiLabel SSR and hydration", () => {
  test("hydrates without mismatches and names and activates both native and custom controls", async () => {
    const html = await renderToHtml("./fixtures/SsrLabelFixture.vue");
    const doc = new DOMParser().parseFromString(html, "text/html");
    const planLabel = Array.from(doc.querySelectorAll("label")).find((l) => l.textContent?.trim() === "Plan");
    expect(planLabel?.id).toBeTruthy();
    expect(planLabel?.getAttribute("for")).toBe("ssr-plan");

    await hydrate(SsrLabelFixture, { html });

    const plan = await screen.findByRole("radiogroup", { name: "Plan" });
    expect(plan).toBeTruthy();
    await userEvent.click(screen.getByText("Plan"));
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Pro" }));

    const volume = await screen.findByRole<HTMLInputElement>("slider", { name: "Volume" });
    await userEvent.click(screen.getByText("Volume"));
    expect(document.activeElement).toBe(volume);
    expect(volume.value).toBe("40");

    await userEvent.click(screen.getByText("Email"));
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Email" }));

    const terms = screen.getByRole("checkbox", { name: "Accept terms" });
    await userEvent.click(screen.getByText("Accept terms"));
    expect(terms.getAttribute("aria-checked")).toBe("true");
  });
});
