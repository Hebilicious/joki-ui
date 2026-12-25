import { cleanup, hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";

import {
  JokiStepperDescription,
  JokiStepperIndicator,
  JokiStepperItem,
  JokiStepperList,
  JokiStepperNext,
  JokiStepperPanel,
  JokiStepperPrevious,
  JokiStepperSeparator,
  JokiStepperTitle,
  JokiStepperTrigger,
  type StepperOrientation,
} from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { confirmCompositionWithEnter } from "../shared/support/input-method.ts";
import { accessibleName, ids } from "../shared/support/pattern-dom.ts";
import StepperPlayground from "./fixtures/StepperPlayground.vue";

const step = (name: string) => screen.getByRole("button", { name });
const changes = () => screen.getByTestId("changes");
const meta = () => screen.getByTestId("meta");
const focused = (el: () => Element) => waitFor(() => expect(document.activeElement).toBe(el()));

function visiblePanels(container: ParentNode = document.body): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>("[data-panel]:not([hidden])")];
}

function accessibleDescription(el: Element): string {
  return ids(el, "aria-describedby")
    .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
}

afterEach(() => {
  cleanup();
});

describe("JokiStepper: ordered multi-step flow", () => {
  test("renders a named group with a list of step triggers named by title, described by description, status attributes, and active panel", async () => {
    const { container } = render(StepperPlayground);
    const group = screen.getByRole("group", { name: "Checkout" });
    const list = within(group).getByRole("list");
    expect(list.tagName).toBe("OL");
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);

    const address = step("Address");
    expect(accessibleName(address)).toBe("Address");
    await waitFor(() => expect(accessibleDescription(address)).toBe("Where it ships"));
    expect(address.getAttribute("aria-current")).toBe("step");
    expect(address.getAttribute("data-state")).toBe("current");

    expect(step("Shipping").getAttribute("data-state")).toBe("upcoming");
    expect(step("Payment").getAttribute("aria-disabled")).toBe("true");
    expect(step("Payment").getAttribute("data-disabled")).toBe("");

    for (const part of ["step", "trigger", "indicator", "title", "description", "separator"]) {
      const el = container.querySelector(`[data-${part}="address"]`);
      expect(el?.getAttribute("data-state")).toBe("current");
      expect(el?.getAttribute("data-orientation")).toBe("horizontal");
    }
    expect(container.querySelector('[data-separator="address"]')?.getAttribute("aria-hidden")).toBe("true");

    const panels = visiblePanels(container);
    expect(panels).toHaveLength(1);
    expect(panels[0]?.textContent?.trim()).toBe("Address form");
    expect(accessibleName(panels[0]!)).toBe("Address");
  });

  test("Tab lands on the current step only, then leaves the list", async () => {
    render(StepperPlayground);
    step("Before").focus();
    await userEvent.keyboard("{Tab}");
    await focused(() => step("Address"));
    await userEvent.keyboard("{Tab}");
    await focused(() => step("Back"));
  });

  test("arrow keys move between every step including unreachable ones, Enter on unreachable does nothing, and loop wraps or stops", async () => {
    render(StepperPlayground);
    step("Address").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused(() => step("Shipping"));
    await userEvent.keyboard("{ArrowRight}");
    await focused(() => step("Payment"));
    await userEvent.keyboard("{Enter}");
    expect(step("Address").getAttribute("aria-current")).toBe("step");
    expect(changes().textContent).toBe("");

    await userEvent.keyboard("{End}");
    await focused(() => step("Review"));
    await userEvent.keyboard("{ArrowRight}");
    await focused(() => step("Address"));
    await userEvent.keyboard("{ArrowLeft}");
    await focused(() => step("Review"));
    await userEvent.keyboard("{Home}");
    await focused(() => step("Address"));

    cleanup();
    render(StepperPlayground, { props: { loop: false } });
    step("Address").focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(step("Address"));
    await userEvent.keyboard("{End}");
    await focused(() => step("Review"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(step("Review"));
  });

  test("focus leaving the list resets the tab stop back to the current step", async () => {
    render(StepperPlayground);
    step("Address").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused(() => step("Shipping"));
    expect(step("Shipping").getAttribute("tabindex")).toBe("0");

    step("Before").focus();
    await nextTick();
    expect(step("Address").getAttribute("tabindex")).toBe("0");
    expect(step("Shipping").getAttribute("tabindex")).toBe("-1");
    await userEvent.keyboard("{Tab}");
    await focused(() => step("Address"));
  });

  test("pressing a reachable step makes it current, marks previous steps complete, and shows its panel", async () => {
    const { container } = render(StepperPlayground);
    await userEvent.click(step("Shipping"));
    expect(step("Shipping").getAttribute("aria-current")).toBe("step");
    expect(step("Address").getAttribute("data-state")).toBe("complete");
    expect(step("Address").hasAttribute("aria-current")).toBe(false);
    expect(step("Shipping").getAttribute("data-state")).toBe("current");
    expect(visiblePanels(container).map((p) => p.textContent?.trim())).toEqual(["Shipping form"]);
    expect(changes().textContent).toBe("shipping:item-press");

    await userEvent.click(step("Shipping"));
    expect(changes().textContent).toBe("shipping:item-press");
  });

  test("pressing an out-of-reach step does nothing", async () => {
    render(StepperPlayground);
    expect(step("Payment").getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(step("Payment"), { force: true });
    expect(step("Address").getAttribute("aria-current")).toBe("step");
    expect(changes().textContent).toBe("");
  });

  test("Next and Back step one at a time, stop at ends, and move the tab stop to the new current step", async () => {
    render(StepperPlayground);
    const back = step("Back");
    const next = step("Next");

    expect(back.getAttribute("aria-disabled")).toBe("true");
    expect(back.getAttribute("data-disabled")).toBe("");
    await userEvent.click(back, { force: true });
    expect(step("Address").getAttribute("aria-current")).toBe("step");

    for (const name of ["Shipping", "Payment", "Review"]) {
      await userEvent.click(next);
      expect(step(name).getAttribute("aria-current")).toBe("step");
    }
    expect(next.getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(next, { force: true });
    expect(step("Review").getAttribute("aria-current")).toBe("step");

    await userEvent.click(back);
    expect(step("Payment").getAttribute("aria-current")).toBe("step");
    expect(changes().textContent).toBe(
      "shipping:next-press payment:next-press review:next-press payment:previous-press",
    );

    step("Before").focus();
    await userEvent.keyboard("{Tab}");
    await focused(() => step("Payment"));
  });

  test("createStepperController jumps to reachable steps, steps next/previous, and focuses the tab stop", async () => {
    render(StepperPlayground);
    await userEvent.click(step("Go to Review"));
    expect(step("Address").getAttribute("aria-current")).toBe("step");

    await userEvent.click(step("Controller Next"));
    await userEvent.click(step("Controller Next"));
    expect(step("Payment").getAttribute("aria-current")).toBe("step");

    await userEvent.click(step("Go to Review"));
    expect(step("Review").getAttribute("aria-current")).toBe("step");

    await userEvent.click(step("Controller Previous"));
    expect(step("Payment").getAttribute("aria-current")).toBe("step");

    await userEvent.click(step("Focus Stepper"));
    await focused(() => step("Payment"));
  });

  test("steps marked completed let a linear stepper jump past them", async () => {
    render(StepperPlayground, { props: { completedSteps: ["shipping"] } });
    expect(step("Shipping").getAttribute("data-state")).toBe("complete");
    expect(step("Payment").hasAttribute("aria-disabled")).toBe(false);
    await userEvent.click(step("Payment"));
    expect(step("Payment").getAttribute("aria-current")).toBe("step");
  });

  test("a linear stepper skips a disabled intermediate step on Next and lets people reach the step after it", async () => {
    render(StepperPlayground, { props: { disabledSteps: ["shipping"] } });
    expect(step("Shipping").getAttribute("aria-disabled")).toBe("true");
    expect(step("Payment").hasAttribute("aria-disabled")).toBe(false);
    await userEvent.click(step("Next"));
    expect(step("Payment").getAttribute("aria-current")).toBe("step");
    await userEvent.click(step("Back"));
    expect(step("Address").getAttribute("aria-current")).toBe("step");
  });

  test("a non-linear stepper reaches any enabled step, never a disabled one, and Back skips disabled steps", async () => {
    render(StepperPlayground, { props: { linear: false, disabledSteps: ["payment"] } });
    await userEvent.click(step("Review"));
    expect(step("Review").getAttribute("aria-current")).toBe("step");
    expect(step("Payment").getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(step("Payment"), { force: true });
    expect(step("Review").getAttribute("aria-current")).toBe("step");

    await userEvent.click(step("Back"));
    expect(step("Shipping").getAttribute("aria-current")).toBe("step");
  });

  test("vertical orientation uses ArrowUp/ArrowDown and ignores ArrowLeft/ArrowRight, and unknown orientation defaults to horizontal", async () => {
    render(StepperPlayground, {
      props: { orientation: "vertical", defaultValue: "shipping" },
    });
    expect(screen.getByRole("group", { name: "Checkout" }).getAttribute("data-orientation")).toBe("vertical");
    step("Shipping").focus();
    await userEvent.keyboard("{ArrowLeft}");
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(step("Shipping"));
    await userEvent.keyboard("{ArrowUp}");
    await focused(() => step("Address"));

    cleanup();
    render(StepperPlayground, {
      props: { orientation: "diagonal" as unknown as StepperOrientation },
    });
    expect(screen.getByRole("group", { name: "Checkout" }).getAttribute("data-orientation")).toBe("horizontal");
  });

  test("RTL swaps horizontal ArrowLeft/ArrowRight and keeps vertical ArrowDown/ArrowUp", async () => {
    const rtlHost = document.body.appendChild(document.createElement("div"));
    rtlHost.dir = "rtl";
    try {
      const view = render(StepperPlayground, { container: rtlHost });
      step("Address").focus();
      await userEvent.keyboard("{ArrowLeft}");
      await focused(() => step("Shipping"));
      await userEvent.keyboard("{ArrowRight}");
      await focused(() => step("Address"));
      view.unmount();

      render(StepperPlayground, {
        container: rtlHost,
        props: { orientation: "vertical" },
      });
      step("Address").focus();
      await userEvent.keyboard("{ArrowDown}");
      await focused(() => step("Shipping"));
      await userEvent.keyboard("{ArrowLeft}");
      expect(document.activeElement).toBe(step("Shipping"));
    } finally {
      rtlHost.remove();
    }
  });

  test("keepMounted preserves hidden panels and their input values across step transitions", async () => {
    const { container } = render(StepperPlayground, { props: { keepMounted: true } });
    expect(container.querySelectorAll("[data-panel]")).toHaveLength(4);
    expect(visiblePanels(container)).toHaveLength(1);

    const addressInput = screen.getByRole("textbox", { name: "Address note" }) as HTMLInputElement;
    await userEvent.type(addressInput, "Leave at door");

    await userEvent.click(step("Shipping"));
    expect(container.querySelector('[data-panel="address"]')?.hasAttribute("hidden")).toBe(true);
    expect(container.querySelector('[data-panel="shipping"]')?.hasAttribute("hidden")).toBe(false);

    await userEvent.click(step("Address"));
    expect((screen.getByRole("textbox", { name: "Address note" }) as HTMLInputElement).value).toBe(
      "Leave at door",
    );
  });

  test("controlled v-model, frozen controlled owner, and details.cancel() honor owner authority", async () => {
    render(StepperPlayground, { props: { controlled: true, value: "address" } });
    await userEvent.click(step("Shipping"));
    expect(step("Shipping").getAttribute("aria-current")).toBe("step");
    expect(meta().textContent).toBe("shipping:true:true");

    cleanup();
    render(StepperPlayground, {
      props: { controlled: true, freezeControlled: true, value: "address" },
    });
    await userEvent.click(step("Shipping"));
    expect(step("Address").getAttribute("aria-current")).toBe("step");

    cleanup();
    render(StepperPlayground, { props: { cancelStep: "shipping" } });
    await userEvent.click(step("Shipping"));
    expect(step("Address").getAttribute("aria-current")).toBe("step");
    expect(changes().textContent).toBe("");
  });

  test("removing the current step recovers to the nearest preceding enabled step and handles controlled stand-in", async () => {
    render(StepperPlayground, { props: { defaultValue: "payment" } });
    expect(step("Payment").getAttribute("aria-current")).toBe("step");
    await userEvent.click(step("Remove Payment"));
    await waitFor(() => expect(step("Shipping").getAttribute("aria-current")).toBe("step"));
    expect(changes().textContent).toBe("shipping:item-removed");

    cleanup();
    render(StepperPlayground, { props: { defaultValue: "address" } });
    await userEvent.click(step("Remove Address"));
    await waitFor(() => expect(step("Shipping").getAttribute("aria-current")).toBe("step"));
    expect(changes().textContent).toBe("shipping:item-removed");

    cleanup();
    render(StepperPlayground, { props: { controlled: true, value: "payment" } });
    await userEvent.click(step("Remove Payment"));
    await waitFor(() => expect(step("Shipping").getAttribute("aria-current")).toBe("step"));
    expect(changes().textContent).toBe("");

    cleanup();
    render(StepperPlayground, { props: { defaultValue: "payment", cancelRemoved: true } });
    await userEvent.click(step("Remove Payment"));
    await waitFor(() => expect(step("Shipping").getAttribute("aria-current")).toBe("step"));
  });

  test("prepending a step updates DOM order for statuses and arrow navigation", async () => {
    render(StepperPlayground, { props: { defaultValue: "shipping" } });
    await userEvent.click(step("Prepend Intro"));
    await waitFor(() => expect(step("Intro").getAttribute("data-state")).toBe("complete"));
    step("Address").focus();
    await userEvent.keyboard("{ArrowLeft}");
    await focused(() => step("Intro"));
  });

  test("supports custom element tags via as, IME composition guard, and omitted titles", async () => {
    render(StepperPlayground, {
      props: {
        listAs: "div",
        itemAs: "div",
        triggerAs: "span",
        controlAs: "span",
        omitTitles: true,
        omitDescriptions: true,
      },
    });
    const shipping = step("Shipping");
    expect(shipping.tagName).toBe("SPAN");
    expect(shipping.getAttribute("role")).toBe("button");
    await waitFor(() => expect(shipping.hasAttribute("aria-labelledby")).toBe(false));
    expect(shipping.hasAttribute("aria-describedby")).toBe(false);

    shipping.focus();
    confirmCompositionWithEnter(shipping);
    await nextTick();
    expect(step("Address").getAttribute("aria-current")).toBe("step");

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(step("Shipping").getAttribute("aria-current")).toBe("step"));

    step("Next").focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(step("Payment").getAttribute("aria-current")).toBe("step"));
  });

  test.each([
    { name: "JokiStepperList", component: JokiStepperList, props: undefined, parent: "JokiStepper" },
    { name: "JokiStepperItem", component: JokiStepperItem, props: { value: "a" }, parent: "JokiStepper" },
    { name: "JokiStepperPanel", component: JokiStepperPanel, props: { value: "a" }, parent: "JokiStepper" },
    { name: "JokiStepperPrevious", component: JokiStepperPrevious, props: undefined, parent: "JokiStepper" },
    { name: "JokiStepperNext", component: JokiStepperNext, props: undefined, parent: "JokiStepper" },
    { name: "JokiStepperTrigger", component: JokiStepperTrigger, props: undefined, parent: "JokiStepperItem" },
    { name: "JokiStepperIndicator", component: JokiStepperIndicator, props: undefined, parent: "JokiStepperItem" },
    { name: "JokiStepperSeparator", component: JokiStepperSeparator, props: undefined, parent: "JokiStepperItem" },
    { name: "JokiStepperTitle", component: JokiStepperTitle, props: undefined, parent: "JokiStepperItem" },
    { name: "JokiStepperDescription", component: JokiStepperDescription, props: undefined, parent: "JokiStepperItem" },
  ])("$name outside $parent throws a helpful error", ({ name, component, props, parent }) => {
    expect(() => render(component, props ? { props } : undefined)).toThrow(
      `<${name}> must be used inside <${parent}>`,
    );
  });

  test.each([
    { orientation: "horizontal" as const },
    { orientation: "vertical" as const },
  ])("$orientation stepper passes the WAI-ARIA stepper pattern check in both directions", async (props) => {
    await checkPatternInBothDirections("stepper", async (container) => {
      render(StepperPlayground, { container, props });
    });
  });
});

describe("JokiStepper on the server", () => {
  test("server HTML renders each step status, one tab stop, title reference, and only the current panel", async () => {
    const html = await renderToHtml("./fixtures/StepperPlayground.vue", { value: "payment" });
    const page = document.createElement("div");
    page.innerHTML = html;

    expect(page.querySelectorAll('[data-trigger][tabindex="0"]')).toHaveLength(1);
    const current = page.querySelector('[aria-current="step"]');
    expect(current?.getAttribute("aria-labelledby")).toMatch(/title-payment$/);

    const states = [...page.querySelectorAll("[data-step]")].map((el) => el.getAttribute("data-state"));
    expect(states).toEqual(["complete", "complete", "current", "upcoming"]);
    expect(page.querySelectorAll("[data-panel]")).toHaveLength(1);
    expect(page.querySelector('[data-panel="payment"]')?.textContent?.trim()).toBe("Payment form");
  });

  test("hydrates without mismatches and responds to Back, Next, triggers, and arrow keys", async () => {
    const props = { value: "payment", controlled: true };
    const html = await renderToHtml("./fixtures/StepperPlayground.vue", props);
    const { container } = await hydrate(StepperPlayground, { html, props });

    expect(within(container).getByRole("button", { name: "Payment" }).getAttribute("aria-current")).toBe(
      "step",
    );
    await userEvent.click(within(container).getByRole("button", { name: "Back" }));
    expect(
      within(container).getByRole("button", { name: "Shipping" }).getAttribute("aria-current"),
    ).toBe("step");

    const shipping = within(container).getByRole("button", { name: "Shipping" });
    shipping.focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(container).getByRole("button", { name: "Payment" }),
      ),
    );
  });
});
