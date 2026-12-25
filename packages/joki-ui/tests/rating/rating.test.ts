import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import {
  JokiRatingItem,
  createRatingController,
  ratingItemValues,
} from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import RatingFieldForm from "./fixtures/RatingFieldForm.vue";
import RatingForm from "./fixtures/RatingForm.vue";

const group = (name = "Quality") => screen.getByRole("radiogroup", { name });
const star = (name: string, container?: HTMLElement) =>
  (container ? within(container) : screen).getByRole("radio", { name });
const items = (container: Element) => [...container.querySelectorAll<HTMLElement>(".rating-item")];
const fills = (container: Element) =>
  items(container).map((el) => Number(el.style.getPropertyValue("--joki-rating-fill")));
const focused = (name: string) => waitFor(() => expect(document.activeElement).toBe(star(name)));

describe("JokiRating", () => {
  test("ratingItemValues computes scores per star for whole and fractional steps", () => {
    expect(ratingItemValues(3)).toEqual([3]);
    expect(ratingItemValues(3, 0.5)).toEqual([2.5, 3]);
    expect(ratingItemValues(2, 0.25)).toEqual([1.25, 1.5, 1.75, 2]);
    expect(ratingItemValues(1, 0)).toEqual([1]);
    expect(ratingItemValues(1, Number.NaN)).toEqual([1]);
  });

  test("the default score is checked and fills stars up to it", () => {
    const view = render(RatingForm, { props: { controlled: false, defaultValue: 3 } });
    expect(star("3 stars").getAttribute("aria-checked")).toBe("true");
    expect(star("3 stars").getAttribute("data-state")).toBe("checked");
    expect(fills(view.container)).toEqual([1, 1, 1, 0, 0]);
    expect(items(view.container).map((el) => el.getAttribute("data-state"))).toEqual([
      "filled",
      "filled",
      "filled",
      "empty",
      "empty",
    ]);
  });

  test("clicking a star checks it, updates fills, and reports item-press", async () => {
    const view = render(RatingForm, { props: { initial: 3 } });
    await userEvent.click(star("4 stars"));
    expect(star("4 stars").getAttribute("aria-checked")).toBe("true");
    expect(star("3 stars").getAttribute("aria-checked")).toBe("false");
    expect(fills(view.container)).toEqual([1, 1, 1, 1, 0]);
    expect(view.emitted("change")).toEqual([[4, "item-press"]]);
  });

  test("half-star mode splits each star and marks partial fills", async () => {
    const view = render(RatingForm, { props: { step: 0.5 } });
    const half = star("2.5 stars");
    expect(half.style.insetInlineStart).toBe("0%");
    expect(half.style.width).toBe("50%");

    await userEvent.click(half);
    expect(half.getAttribute("aria-checked")).toBe("true");
    expect(fills(view.container)).toEqual([1, 1, 0.5, 0, 0]);
    expect(items(view.container)[2]!.getAttribute("data-state")).toBe("partial");
    expect(view.emitted("change")).toEqual([[2.5, "item-press"]]);
  });

  test("pointer hover previews a score without committing until click, and leaving restores committed fills", async () => {
    const view = render(RatingForm, { props: { initial: 1, step: 0.5 } });
    const root = group();
    expect(root.getAttribute("data-state")).toBe("idle");

    await userEvent.hover(star("3.5 stars"));
    expect(root.getAttribute("data-state")).toBe("previewing");
    expect(fills(view.container)).toEqual([1, 1, 1, 0.5, 0]);
    expect(items(view.container)[3]!.hasAttribute("data-highlighted")).toBe(true);
    expect(items(view.container)[4]!.hasAttribute("data-highlighted")).toBe(false);
    expect(star("1 star").getAttribute("aria-checked")).toBe("true");
    expect(star("3.5 stars").getAttribute("aria-checked")).toBe("false");
    expect(view.emitted("change")).toBeUndefined();

    await userEvent.hover(screen.getByRole("button", { name: "Save" }));
    expect(root.getAttribute("data-state")).toBe("idle");
    expect(fills(view.container)).toEqual([1, 0, 0, 0, 0]);
    expect(items(view.container).some((el) => el.hasAttribute("data-highlighted"))).toBe(false);

    star("4 stars").dispatchEvent(
      new PointerEvent("pointermove", { bubbles: true, pointerType: "touch" }),
    );
    await nextTick();
    expect(root.getAttribute("data-state")).toBe("idle");
    expect(fills(view.container)).toEqual([1, 0, 0, 0, 0]);
  });

  test("clicking or pressing Space on the checked star clears a deselectable rating only", async () => {
    const deselectable = render(RatingForm, { props: { step: 0.5, deselectable: true } });
    await userEvent.click(star("2 stars"));
    expect(star("2 stars").getAttribute("aria-checked")).toBe("true");
    await userEvent.click(star("2 stars"));
    expect(deselectable.container.querySelectorAll('[role="radio"][aria-checked="true"]').length).toBe(0);
    expect(fills(deselectable.container)).toEqual([0, 0, 0, 0, 0]);

    await userEvent.click(star("1.5 stars"));
    await userEvent.keyboard("{ArrowRight}");
    await focused("2 stars");
    expect(star("2 stars").getAttribute("aria-checked")).toBe("true");
    await userEvent.keyboard(" ");
    expect(deselectable.container.querySelectorAll('[role="radio"][aria-checked="true"]').length).toBe(0);
    deselectable.unmount();

    render(RatingForm, { props: { initial: 3 } });
    await userEvent.click(star("3 stars"));
    expect(star("3 stars").getAttribute("aria-checked")).toBe("true");
  });

  test("calling details.cancel() on valueChange keeps the previous score", async () => {
    const view = render(RatingForm, { props: { initial: 3, cancelScore: 4 } });
    await userEvent.click(star("4 stars"));
    expect(star("3 stars").getAttribute("aria-checked")).toBe("true");
    expect(star("4 stars").getAttribute("aria-checked")).toBe("false");
    expect(view.emitted("change")).toEqual([[4, "item-press"]]);
  });

  test("controller reads, updates, and focuses the rating", async () => {
    const controller = createRatingController();
    render(RatingForm, { props: { controlled: false, defaultValue: 3, controller } });
    expect(controller.getValue()).toBe(3);

    expect(controller.setValue(5)).toBe(true);
    await nextTick();
    expect(controller.getValue()).toBe(5);
    expect(star("5 stars").getAttribute("aria-checked")).toBe("true");

    controller.focus();
    await focused("5 stars");
  });

  test("Tab lands on the checked star (or first when unchecked) and leaves in one stop", async () => {
    const checked = render(RatingForm, { props: { initial: 3 } });
    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.keyboard("{Tab}");
    await focused("3 stars");
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Save" }));
    checked.unmount();

    render(RatingForm, { props: { step: 0.5 } });
    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.keyboard("{Tab}");
    await focused("0.5 stars");
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Save" }));
  });

  test("arrow keys, Home, and End navigate by step, stop at ends by default, wrap when loop is true, and clear hover preview", async () => {
    const view = render(RatingForm, { props: { initial: 3 } });
    await userEvent.hover(star("5 stars"));
    expect(group().getAttribute("data-state")).toBe("previewing");

    star("3 stars").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused("4 stars");
    expect(star("4 stars").getAttribute("aria-checked")).toBe("true");
    expect(group().getAttribute("data-state")).toBe("idle");
    expect(fills(view.container)).toEqual([1, 1, 1, 1, 0]);
    expect(view.emitted("change")).toEqual([[4, "list-navigation"]]);

    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await focused("5 stars");
    expect(star("5 stars").getAttribute("aria-checked")).toBe("true");

    await userEvent.keyboard("{Home}");
    await focused("1 star");
    expect(star("1 star").getAttribute("aria-checked")).toBe("true");

    await userEvent.keyboard("{ArrowLeft}");
    await focused("1 star");
    expect(star("1 star").getAttribute("aria-checked")).toBe("true");

    await userEvent.keyboard("{End}");
    await focused("5 stars");
    expect(star("5 stars").getAttribute("aria-checked")).toBe("true");
    view.unmount();

    render(RatingForm, { props: { initial: 5, loop: true } });
    star("5 stars").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused("1 star");
    expect(star("1 star").getAttribute("aria-checked")).toBe("true");
    await userEvent.keyboard("{ArrowLeft}");
    await focused("5 stars");
    expect(star("5 stars").getAttribute("aria-checked")).toBe("true");
  });

  test("right-to-left swaps ArrowLeft and ArrowRight while keeping ArrowDown, ArrowUp, Home, and End", async () => {
    const container = document.body.appendChild(document.createElement("div"));
    container.dir = "rtl";
    try {
      render(RatingForm, { container, props: { initial: 3, step: 0.5 } });
      star("3 stars", container).focus();

      await userEvent.keyboard("{ArrowLeft}");
      await waitFor(() => expect(document.activeElement).toBe(star("3.5 stars", container)));
      expect(star("3.5 stars", container).getAttribute("aria-checked")).toBe("true");

      await userEvent.keyboard("{ArrowRight}");
      await waitFor(() => expect(document.activeElement).toBe(star("3 stars", container)));
      expect(star("3 stars", container).getAttribute("aria-checked")).toBe("true");

      await userEvent.keyboard("{ArrowDown}");
      await waitFor(() => expect(document.activeElement).toBe(star("3.5 stars", container)));

      await userEvent.keyboard("{ArrowUp}");
      await waitFor(() => expect(document.activeElement).toBe(star("3 stars", container)));

      await userEvent.keyboard("{Home}");
      await waitFor(() => expect(document.activeElement).toBe(star("0.5 stars", container)));

      await userEvent.keyboard("{End}");
      await waitFor(() => expect(document.activeElement).toBe(star("5 stars", container)));
    } finally {
      container.remove();
    }
  });

  test("readonly renders as a labeled img showing any fractional score without interactive radios", async () => {
    const view = render(RatingForm, {
      props: {
        initial: 4.2,
        readonly: true,
        getValueLabel: (value: number, max: number) => `Average rating: ${value} out of ${max}`,
      },
    });
    const img = screen.getByRole("img", { name: "Average rating: 4.2 out of 5" });
    expect(img.hasAttribute("data-readonly")).toBe(true);
    expect(within(img).queryAllByRole("radio")).toHaveLength(0);
    expect(fills(view.container)).toEqual([1, 1, 1, 1, 0.2]);
    expect(items(view.container)[4]!.getAttribute("data-state")).toBe("partial");

    const hiddenRadio = img.querySelector<HTMLButtonElement>('[role="radio"]')!;
    hiddenRadio.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }));
    await userEvent.click(hiddenRadio, { force: true });
    expect(fills(view.container)).toEqual([1, 1, 1, 1, 0.2]);
    expect(view.emitted("change")).toBeUndefined();
  });

  test("disabled rating (prop or fieldset) skips Tab, ignores clicks and hover, and submits nothing", async () => {
    const view = render(RatingForm, { props: { initial: 3, disabled: true, name: "quality" } });
    const form = view.container.querySelector("form")!;
    expect(group().getAttribute("aria-disabled")).toBe("true");
    expect(new FormData(form).get("quality")).toBeNull();

    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Save" }));

    await userEvent.click(star("5 stars"), { force: true });
    expect(star("3 stars").getAttribute("aria-checked")).toBe("true");
    expect(view.emitted("change")).toBeUndefined();
    view.unmount();

    const fsView = render(RatingForm, { props: { initial: 2, fieldsetDisabled: false } });
    await userEvent.hover(star("4 stars"));
    expect(group().getAttribute("data-state")).toBe("previewing");

    await fsView.rerender({ initial: 2, fieldsetDisabled: true });
    await waitFor(() => expect(group().getAttribute("aria-disabled")).toBe("true"));
    expect(group().getAttribute("data-state")).toBe("idle");
    expect(fills(fsView.container)).toEqual([1, 1, 0, 0, 0]);
  });

  test("forms submit the score, Enter submits implicitly, reset restores defaultValue, and required validates", async () => {
    const view = render(RatingForm, {
      props: { controlled: false, defaultValue: 3, name: "quality", step: 0.5 },
    });
    const form = view.container.querySelector("form")!;
    expect(new FormData(form).get("quality")).toBe("3");

    await userEvent.click(star("2.5 stars"));
    expect(new FormData(form).get("quality")).toBe("2.5");

    star("2.5 stars").focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(view.emitted("submit")).toEqual([["quality=2.5"]]));

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(star("3 stars").getAttribute("aria-checked")).toBe("true"));
    expect(new FormData(form).get("quality")).toBe("3");
    view.unmount();

    const unnamed = render(RatingForm, { props: { required: true, name: null } });
    const unnamedForm = unnamed.container.querySelector("form")!;
    expect(unnamedForm.checkValidity()).toBe(false);

    const hiddenInput = unnamedForm.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!;
    hiddenInput.focus();
    await focused("1 star");

    await userEvent.click(star("4 stars"));
    expect(unnamedForm.checkValidity()).toBe(true);
    expect([...new FormData(unnamedForm).entries()]).toEqual([]);
    unnamed.unmount();

    const rejected = render(RatingForm, { props: { rejectUpdate: true } });
    const rejectedForm = rejected.container.querySelector("form")!;
    const events: string[] = [];
    rejectedForm.addEventListener("input", () => events.push("input"));
    rejectedForm.addEventListener("change", () => events.push("change"));
    await userEvent.click(star("4 stars"));
    await Promise.resolve();
    expect(events).toEqual([]);
    rejected.unmount();

    const accepted = render(RatingForm);
    const acceptedForm = accepted.container.querySelector("form")!;
    const acceptedEvents: string[] = [];
    acceptedForm.addEventListener("input", () => acceptedEvents.push("input"));
    acceptedForm.addEventListener("change", () => acceptedEvents.push("change"));
    await userEvent.click(star("4 stars"));
    await waitFor(() => expect(acceptedEvents).toEqual(["input", "change"]));
  });

  test("wires into JokiField for labeling, description, validation error, name, and disabled state", async () => {
    const view = render(RatingFieldForm, { props: { required: true, name: "rating" } });
    const form = view.container.querySelector("form")!;
    await nextTick();
    const rg = screen.getByRole("radiogroup", { name: "Overall rating" });
    expect(rg.getAttribute("aria-describedby")).toBeTruthy();

    await userEvent.click(screen.getByText("Overall rating"));
    await focused("1 star");

    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByText("Rating is required.")).toBeTruthy());
    expect(rg.getAttribute("aria-invalid")).toBe("true");

    await userEvent.click(star("4 stars"));
    await waitFor(() => expect(screen.queryByText("Rating is required.")).toBeNull());
    expect(new FormData(form).get("rating")).toBe("4");
    view.unmount();

    render(RatingFieldForm, { props: { disabled: true } });
    await nextTick();
    expect(screen.getByRole("radiogroup", { name: "Overall rating" }).getAttribute("aria-disabled")).toBe("true");
  });

  test("out-of-root usage throws an informative error", () => {
    expect(() => render(JokiRatingItem, { props: { index: 1 } })).toThrow(
      "<JokiRatingItem> must be used inside <JokiRating>",
    );
  });

  test.each([
    { label: "unchecked whole-star", props: { loop: true } },
    { label: "pre-selected whole-star", props: { initial: 3, loop: true } },
    { label: "half-star", props: { initial: 2.5, step: 0.5, loop: true } },
  ])("$label rating passes the radiogroup pattern check, in both directions", async ({ props }) => {
    await checkPatternInBothDirections("radiogroup", async (container) => {
      render(RatingForm, { container, props });
    });
  });

  test("form reset race with synchronous click keeps the click's selection", async () => {
    const view = render(RatingForm, { props: { controlled: false, defaultValue: 3, name: "quality" } });
    const form = view.container.querySelector("form")!;
    await userEvent.click(star("5 stars"));

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      form.reset();
      star("4 stars").click();
      vi.runAllTimers();
      await nextTick();
      expect(star("4 stars").getAttribute("aria-checked")).toBe("true");
      expect(new FormData(form).get("quality")).toBe("4");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("JokiRating on the server", () => {
  test("renders checked state, star fills, single tab stop, hidden inputs, and readonly img in server HTML", async () => {
    const page = document.createElement("div");
    page.innerHTML = await renderToHtml("./fixtures/RatingForm.vue", {
      controlled: false,
      defaultValue: 3,
      name: "quality",
      required: true,
    });

    expect(fills(page)).toEqual([1, 1, 1, 0, 0]);
    const radios = [...page.querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(radios.map((el) => [el.dataset.value, el.getAttribute("aria-checked"), el.getAttribute("tabindex")])).toEqual([
      ["1", "false", "-1"],
      ["2", "false", "-1"],
      ["3", "true", "0"],
      ["4", "false", "-1"],
      ["5", "false", "-1"],
    ]);

    const inputs = [...page.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    expect(inputs.map((input) => [input.name, input.value, input.hasAttribute("checked"), input.required])).toEqual([
      ["quality", "1", false, true],
      ["quality", "2", false, true],
      ["quality", "3", true, true],
      ["quality", "4", false, true],
      ["quality", "5", false, true],
    ]);

    const readonlyPage = document.createElement("div");
    readonlyPage.innerHTML = await renderToHtml("./fixtures/RatingForm.vue", {
      initial: 4.2,
      readonly: true,
    });
    expect(readonlyPage.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("4.2 stars");
    expect(fills(readonlyPage)).toEqual([1, 1, 1, 1, 0.2]);
  });

  test("hydrates server HTML without mismatch and responds to clicks, hover preview, and arrow keys", async () => {
    const props = { controlled: false, defaultValue: 3, name: "quality", step: 0.5 };
    const html = await renderToHtml("./fixtures/RatingForm.vue", props);
    const { container } = await hydrate(RatingForm, { html, props });

    expect(star("3 stars", container).getAttribute("aria-checked")).toBe("true");
    expect(fills(container)).toEqual([1, 1, 1, 0, 0]);

    await userEvent.hover(star("4.5 stars", container));
    expect(fills(container)).toEqual([1, 1, 1, 1, 0.5]);

    await userEvent.click(star("4 stars", container));
    expect(star("4 stars", container).getAttribute("aria-checked")).toBe("true");
    expect(new FormData(container.querySelector("form")!).get("quality")).toBe("4");

    star("4 stars", container).focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(document.activeElement).toBe(star("4.5 stars", container)));
    expect(star("4.5 stars", container).getAttribute("aria-checked")).toBe("true");
    expect(new FormData(container.querySelector("form")!).get("quality")).toBe("4.5");
  });
});
