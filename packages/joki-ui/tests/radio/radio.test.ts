import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import { JokiRadio, JokiRadioIndicator } from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import PlanForm from "./fixtures/PlanForm.vue";

const radio = (name: string) => screen.getByRole("radio", { name });
const focused = (name: string) => waitFor(() => expect(document.activeElement).toBe(radio(name)));

describe("JokiRadioGroup", () => {
  test("nothing is checked at first without a default value", () => {
    render(PlanForm);
    for (const name of ["Free", "Pro", "Team", "Enterprise"]) {
      const el = radio(name);
      expect(el.getAttribute("aria-checked")).toBe("false");
      expect(el.getAttribute("data-state")).toBe("unchecked");
    }
  });

  test("clicking an item or its label checks it and unchecks the others", async () => {
    const view = render(PlanForm);
    await userEvent.click(radio("Pro"));
    expect(radio("Pro").getAttribute("aria-checked")).toBe("true");
    expect(radio("Pro").getAttribute("data-state")).toBe("checked");
    expect(view.emitted("change")).toEqual([["pro"]]);

    await userEvent.click(screen.getByText("Enterprise"));
    expect(radio("Enterprise").getAttribute("aria-checked")).toBe("true");
    expect(radio("Pro").getAttribute("aria-checked")).toBe("false");
    expect(radio("Pro").getAttribute("data-state")).toBe("unchecked");
    expect(view.emitted("change")).toEqual([["pro"], ["enterprise"]]);
  });

  test("clicking a disabled item does nothing", async () => {
    const view = render(PlanForm);
    await userEvent.click(radio("Team"), { force: true });
    expect(radio("Team").getAttribute("aria-checked")).toBe("false");
    expect(view.emitted("change")).toBeUndefined();
  });

  test("a controlled change can be cancelled by the owner", async () => {
    const view = render(PlanForm, { props: { cancel: true } });
    await userEvent.click(radio("Pro"));
    expect(radio("Pro").getAttribute("aria-checked")).toBe("false");
    expect(view.emitted("change")).toEqual([["pro"]]);
  });

  test("Tab lands on the first item when unchecked, on the checked item when checked, and leaves in one stop", async () => {
    const unchecked = render(PlanForm);
    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.keyboard("{Tab}");
    await focused("Free");
    expect(radio("Free").getAttribute("aria-checked")).toBe("false");
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Submit" }));
    unchecked.unmount();

    render(PlanForm, { props: { initial: "enterprise" } });
    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.keyboard("{Tab}");
    await focused("Enterprise");
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Submit" }));
  });

  test("Space checks the focused item and Enter never checks it", async () => {
    render(PlanForm);
    radio("Free").focus();
    await userEvent.keyboard("{Enter}");
    expect(radio("Free").getAttribute("aria-checked")).toBe("false");

    await userEvent.keyboard(" ");
    expect(radio("Free").getAttribute("aria-checked")).toBe("true");
  });

  test("arrows work on both axes, skip disabled items, wrap at both ends, and select", async () => {
    const view = render(PlanForm, { props: { initial: "free" } });
    radio("Free").focus();

    await userEvent.keyboard("{ArrowDown}");
    await focused("Pro");
    expect(radio("Pro").getAttribute("aria-checked")).toBe("true");

    await userEvent.keyboard("{ArrowRight}");
    await focused("Enterprise");
    expect(radio("Enterprise").getAttribute("aria-checked")).toBe("true");

    await userEvent.keyboard("{ArrowDown}");
    await focused("Free");
    expect(radio("Free").getAttribute("aria-checked")).toBe("true");

    await userEvent.keyboard("{ArrowUp}");
    await focused("Enterprise");
    expect(radio("Enterprise").getAttribute("aria-checked")).toBe("true");

    await userEvent.keyboard("{ArrowLeft}");
    await focused("Pro");
    expect(radio("Pro").getAttribute("aria-checked")).toBe("true");

    expect(view.emitted("change")).toEqual([["pro"], ["enterprise"], ["free"], ["enterprise"], ["pro"]]);
  });

  test("right-to-left swaps ArrowLeft and ArrowRight while keeping ArrowDown and ArrowUp", async () => {
    const container = document.body.appendChild(document.createElement("div"));
    container.dir = "rtl";
    try {
      render(PlanForm, { container, props: { initial: "free" } });
      radio("Free").focus();

      await userEvent.keyboard("{ArrowLeft}");
      await focused("Pro");
      expect(radio("Pro").getAttribute("aria-checked")).toBe("true");

      await userEvent.keyboard("{ArrowRight}");
      await focused("Free");
      expect(radio("Free").getAttribute("aria-checked")).toBe("true");

      await userEvent.keyboard("{ArrowDown}");
      await focused("Pro");
      await userEvent.keyboard("{ArrowUp}");
      await focused("Free");
    } finally {
      container.remove();
    }
  });

  test("loop false stops at both ends", async () => {
    render(PlanForm, { props: { initial: "enterprise", loop: false } });
    radio("Enterprise").focus();
    await userEvent.keyboard("{ArrowDown}");
    await focused("Enterprise");
    expect(radio("Enterprise").getAttribute("aria-checked")).toBe("true");
  });

  test("keys pressed in quick succession are never lost", async () => {
    render(PlanForm, { props: { initial: "free" } });
    radio("Free").focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await focused("Enterprise");
    expect(radio("Enterprise").getAttribute("aria-checked")).toBe("true");
  });

  test("readonly moves focus with arrows without changing selection", async () => {
    const view = render(PlanForm, { props: { initial: "free", readonly: true } });
    expect(screen.getByRole("radiogroup").getAttribute("aria-readonly")).toBe("true");
    radio("Free").focus();

    await userEvent.keyboard("{ArrowDown}");
    await focused("Pro");
    expect(radio("Free").getAttribute("aria-checked")).toBe("true");
    expect(radio("Pro").getAttribute("aria-checked")).toBe("false");

    await userEvent.keyboard(" ");
    expect(radio("Pro").getAttribute("aria-checked")).toBe("false");

    await userEvent.click(radio("Enterprise"));
    expect(radio("Free").getAttribute("aria-checked")).toBe("true");
    expect(view.emitted("change")).toBeUndefined();
  });

  test("a disabled group skips Tab and clicking a radio or its label neither focuses nor checks it", async () => {
    const view = render(PlanForm, { props: { disabled: true } });
    expect(screen.getByRole("radiogroup").getAttribute("aria-disabled")).toBe("true");

    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Submit" }));

    await userEvent.click(radio("Pro"), { force: true });
    expect(document.activeElement).not.toBe(radio("Pro"));
    expect(radio("Pro").getAttribute("aria-checked")).toBe("false");

    await userEvent.click(screen.getByText("Enterprise"), { force: true });
    expect(document.activeElement).not.toBe(radio("Enterprise"));
    expect(radio("Enterprise").getAttribute("aria-checked")).toBe("false");
    expect(view.emitted("change")).toBeUndefined();
  });

  test("an enclosing disabled fieldset disables the group", async () => {
    render(PlanForm, { props: { fieldsetDisabled: true } });
    await waitFor(() => expect(screen.getByRole("radiogroup").getAttribute("aria-disabled")).toBe("true"));
    await userEvent.click(radio("Pro"), { force: true });
    expect(radio("Pro").getAttribute("aria-checked")).toBe("false");
  });

  test("form submit sends the selected value, Enter submits the form, and reset restores the initial value", async () => {
    const view = render(PlanForm, { props: { controlled: false, defaultValue: "free", name: "plan" } });
    const form = view.container.querySelector("form")!;

    expect(new FormData(form).get("plan")).toBe("free");

    await userEvent.click(radio("Pro"));
    expect(new FormData(form).get("plan")).toBe("pro");

    radio("Pro").focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(view.emitted("submit")).toEqual([["pro"]]));

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(radio("Free").getAttribute("aria-checked")).toBe("true"));
    expect(radio("Pro").getAttribute("aria-checked")).toBe("false");
    expect(new FormData(form).get("plan")).toBe("free");

    await userEvent.click(radio("Pro"));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      form.reset();
      radio("Pro").click();
      vi.runAllTimers();
      await nextTick();
      expect(radio("Pro").getAttribute("aria-checked")).toBe("true");
      expect(new FormData(form).get("plan")).toBe("pro");

      form.reset();
      radio("Enterprise").click();
      vi.runAllTimers();
      await nextTick();
      expect(radio("Enterprise").getAttribute("aria-checked")).toBe("true");
      expect(new FormData(form).get("plan")).toBe("enterprise");

      form.reset();
      const preventSecond = (event: Event) => event.preventDefault();
      form.addEventListener("reset", preventSecond);
      form.reset();
      form.removeEventListener("reset", preventSecond);
      vi.runAllTimers();
      await nextTick();
      expect(radio("Free").getAttribute("aria-checked")).toBe("true");
      expect(new FormData(form).get("plan")).toBe("free");
    } finally {
      vi.useRealTimers();
    }

    const stopOnly = (event: Event) => event.stopPropagation();
    form.addEventListener("reset", stopOnly);
    await userEvent.click(radio("Enterprise"));
    form.reset();
    await waitFor(() => expect(radio("Free").getAttribute("aria-checked")).toBe("true"));
    form.removeEventListener("reset", stopOnly);
  });

  test("updating a radio's value prop updates selection and submitted FormData", async () => {
    const view = render(PlanForm, { props: { controlled: false, name: "plan", proValue: "pro" } });
    const form = view.container.querySelector("form")!;

    await view.rerender({ controlled: false, name: "plan", proValue: "pro-plus" });
    await userEvent.click(radio("Pro"));
    expect(radio("Pro").getAttribute("aria-checked")).toBe("true");
    expect(new FormData(form).get("plan")).toBe("pro-plus");
  });

  test("controlled radio changes dispatch native input/change only when accepted", async () => {
    const acceptedView = render(PlanForm);
    const acceptedForm = acceptedView.container.querySelector("form")!;
    const acceptedEvents: string[] = [];
    acceptedForm.addEventListener("input", () => acceptedEvents.push("input"));
    acceptedForm.addEventListener("change", () => acceptedEvents.push("change"));

    await userEvent.click(radio("Pro"));
    await waitFor(() => expect(acceptedEvents).toEqual(["input", "change"]));
    acceptedView.unmount();

    const rejectedView = render(PlanForm, { props: { cancel: true } });
    const rejectedForm = rejectedView.container.querySelector("form")!;
    const rejectedEvents: string[] = [];
    rejectedForm.addEventListener("input", () => rejectedEvents.push("input"));
    rejectedForm.addEventListener("change", () => rejectedEvents.push("change"));

    await userEvent.click(radio("Pro"));
    await Promise.resolve();
    expect(rejectedEvents).toEqual([]);
  });

  test("required validates via hidden native inputs without leaking a generated field name", async () => {
    const view = render(PlanForm, { props: { required: true, name: null, proValue: "pro" } });
    const form = view.container.querySelector("form")!;
    expect(form.checkValidity()).toBe(false);

    const hiddenInput = form.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!;
    hiddenInput.focus();
    await focused("Free");

    await userEvent.click(radio("Pro"));
    expect(form.checkValidity()).toBe(true);
    expect([...new FormData(form).entries()]).toEqual([]);

    await view.rerender({ required: true, name: null, proValue: "pro-plus" });
    await waitFor(() => expect(form.checkValidity()).toBe(false));
  });

  test("JokiRadioIndicator mounts only when checked unless keepMounted is set", async () => {
    const view = render(PlanForm, { props: { initial: "free" } });
    expect(view.container.querySelectorAll(".indicator").length).toBe(1);
    expect(radio("Free").querySelector(".indicator")?.getAttribute("data-state")).toBe("checked");

    await userEvent.click(radio("Pro"));
    expect(view.container.querySelectorAll(".indicator").length).toBe(1);
    expect(radio("Pro").querySelector(".indicator")?.getAttribute("data-state")).toBe("checked");
    view.unmount();

    const kept = render(PlanForm, { props: { initial: "free", keepMounted: true } });
    expect(kept.container.querySelectorAll(".indicator").length).toBe(4);
    expect(radio("Free").querySelector(".indicator")?.getAttribute("data-state")).toBe("checked");
    expect(radio("Pro").querySelector(".indicator")?.getAttribute("data-state")).toBe("unchecked");
  });

  test("out-of-root usage throws an informative error", () => {
    expect(() => render(JokiRadio, { props: { value: "free" } })).toThrow(
      "<JokiRadio> must be used inside <JokiRadioGroup>",
    );
    expect(() => render(JokiRadioIndicator)).toThrow("<JokiRadioIndicator> must be used inside <JokiRadio>");
  });

  test("a radio rendered as a non-button element activates via Space and wrapping label clicks", async () => {
    render(PlanForm, { props: { as: "div" } });
    const pro = screen.getByRole("radio", { name: "Pro" });
    expect(pro.tagName).toBe("DIV");
    pro.focus();
    await userEvent.keyboard(" ");
    expect(pro.getAttribute("aria-checked")).toBe("true");

    await userEvent.click(screen.getByText("Enterprise"));
    expect(screen.getByRole("radio", { name: "Enterprise" }).getAttribute("aria-checked")).toBe("true");
  });

  test.each([
    { label: "unchecked", props: {} },
    { label: "pre-selected", props: { initial: "pro" } },
    { label: "readonly", props: { initial: "free", readonly: true } },
  ])("$label radio group passes the radiogroup pattern check, in both directions", async ({ props }) => {
    await checkPatternInBothDirections("radiogroup", async (container) => {
      render(PlanForm, { container, props });
    });
  });
});

describe("JokiRadioGroup on the server", () => {
  test("hidden native radio inputs are rendered in server HTML with one tab stop on the checked radio", async () => {
    const page = document.createElement("div");
    page.innerHTML = await renderToHtml("./fixtures/PlanForm.vue", {
      initial: "enterprise",
      name: "plan",
      required: true,
    });

    const inputs = [...page.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    expect(inputs.map((input) => [input.name, input.value, input.hasAttribute("checked"), input.disabled])).toEqual([
      ["plan", "free", false, false],
      ["plan", "pro", false, false],
      ["plan", "team", false, true],
      ["plan", "enterprise", true, false],
    ]);
    expect(inputs.every((input) => input.getAttribute("aria-hidden") === "true" && input.tabIndex === -1)).toBe(true);

    const radios = [...page.querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(radios.map((el) => [el.dataset.value, el.getAttribute("aria-checked"), el.getAttribute("tabindex")])).toEqual([
      ["free", "false", "-1"],
      ["pro", "false", "-1"],
      ["team", "false", null],
      ["enterprise", "true", "0"],
    ]);
  });

  test("hydrates server HTML without mismatch and responds to keyboard navigation", async () => {
    const props = { initial: "pro", name: "plan" };
    const html = await renderToHtml("./fixtures/PlanForm.vue", props);
    const { container } = await hydrate(PlanForm, { html, props });

    const pro = within(container).getByRole("radio", { name: "Pro" });
    expect(pro.getAttribute("aria-checked")).toBe("true");
    pro.focus();
    await userEvent.keyboard("{ArrowDown}");
    const enterprise = within(container).getByRole("radio", { name: "Enterprise" });
    await waitFor(() => expect(document.activeElement).toBe(enterprise));
    expect(enterprise.getAttribute("aria-checked")).toBe("true");
    expect(new FormData(container.querySelector("form")!).get("plan")).toBe("enterprise");
  });
});
