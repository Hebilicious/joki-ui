import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test, vi } from "vite-plus/test";

import { JokiSegmentedControlIndicator, JokiSegmentedControlItem } from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import ViewSegmented from "./fixtures/ViewSegmented.vue";

const control = () => screen.getByRole("radiogroup", { name: "View" });
const item = (name: string) => screen.getByRole("radio", { name });
const indicator = (container: Element) => container.querySelector<HTMLElement>(".indicator")!;
const focused = (name: string) => waitFor(() => expect(document.activeElement).toBe(item(name)));

function coversItem(container: Element, name: string): boolean {
  const box = indicator(container).getBoundingClientRect();
  const target = item(name).getBoundingClientRect();
  return (
    Math.abs(box.left - target.left) <= 1 &&
    Math.abs(box.top - target.top) <= 1 &&
    Math.abs(box.width - target.width) <= 1 &&
    Math.abs(box.height - target.height) <= 1
  );
}

function indicatorMisfit(container: Element, name: string): number {
  const root = control();
  const box = indicator(container);
  const el = item(name);
  const read = (edge: string) => Number.parseFloat(box.style.getPropertyValue(`--joki-indicator-${edge}`));
  const rootRect = root.getBoundingClientRect();
  const rect = el.getBoundingClientRect();
  const scale = rootRect.width / root.offsetWidth;
  const start = (rect.left - rootRect.left) / scale - root.clientLeft;
  const end = (rect.right - rootRect.left) / scale - root.clientLeft;
  return Math.max(Math.abs(read("left") - start), Math.abs(read("left") + read("width") - end));
}

function applyFractionalColumns(root: HTMLElement): void {
  Object.assign(root.style, {
    display: "grid",
    gridTemplateColumns: "repeat(4, 47.5px)",
    gap: "4px",
    padding: "0",
  });
}

describe("JokiSegmentedControl", () => {
  test("the default item is checked and clicking checks another item while ignoring disabled ones", async () => {
    const view = render(ViewSegmented);
    expect(item("List").getAttribute("aria-checked")).toBe("true");
    expect(item("List").getAttribute("data-state")).toBe("checked");
    for (const name of ["Grid", "Board", "Calendar"]) {
      expect(item(name).getAttribute("aria-checked")).toBe("false");
      expect(item(name).getAttribute("data-state")).toBe("unchecked");
    }

    await userEvent.click(item("Grid"));
    expect(item("Grid").getAttribute("aria-checked")).toBe("true");
    expect(item("List").getAttribute("aria-checked")).toBe("false");
    expect(view.emitted("change")).toEqual([["grid"]]);

    await userEvent.click(item("Board"), { force: true });
    expect(item("Grid").getAttribute("aria-checked")).toBe("true");
    expect(view.emitted("change")).toEqual([["grid"]]);
  });

  test("a controlled change can be cancelled by the owner", async () => {
    const view = render(ViewSegmented, { props: { cancel: true } });
    await userEvent.click(item("Grid"));
    expect(item("List").getAttribute("aria-checked")).toBe("true");
    expect(item("Grid").getAttribute("aria-checked")).toBe("false");
    expect(view.emitted("change")).toEqual([["grid"]]);
  });

  test("Tab lands on the checked item and leaves in one stop; arrows on both axes skip disabled items and wrap", async () => {
    render(ViewSegmented, { props: { initial: "grid" } });
    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.keyboard("{Tab}");
    await focused("Grid");
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Save" }));

    item("Grid").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused("Calendar");
    expect(item("Calendar").getAttribute("aria-checked")).toBe("true");

    await userEvent.keyboard("{ArrowDown}");
    await focused("List");
    expect(item("List").getAttribute("aria-checked")).toBe("true");

    await userEvent.keyboard("{ArrowUp}");
    await focused("Calendar");
    expect(item("Calendar").getAttribute("aria-checked")).toBe("true");
  });

  test("orientation defaults to horizontal and reports vertical on root and indicator", () => {
    const horiz = render(ViewSegmented);
    expect(control().getAttribute("aria-orientation")).toBe("horizontal");
    expect(control().getAttribute("data-orientation")).toBe("horizontal");
    expect(indicator(horiz.container).getAttribute("data-orientation")).toBe("horizontal");
    horiz.unmount();

    const vert = render(ViewSegmented, { props: { orientation: "vertical" } });
    expect(control().getAttribute("aria-orientation")).toBe("vertical");
    expect(control().getAttribute("data-orientation")).toBe("vertical");
    expect(indicator(vert.container).getAttribute("data-orientation")).toBe("vertical");
  });

  test("the indicator covers the checked item, follows moves, and reports activation direction", async () => {
    const view = render(ViewSegmented);
    const ind = indicator(view.container);

    await waitFor(() => expect(coversItem(view.container, "List")).toBe(true));
    expect(ind.getAttribute("data-state")).toBe("visible");
    expect(ind.getAttribute("data-activation-direction")).toBe("none");

    await userEvent.click(item("Calendar"));
    await waitFor(() => expect(coversItem(view.container, "Calendar")).toBe(true));
    expect(ind.getAttribute("data-activation-direction")).toBe("right");

    await userEvent.click(item("List"));
    await waitFor(() => expect(coversItem(view.container, "List")).toBe(true));
    expect(ind.getAttribute("data-activation-direction")).toBe("left");
  });

  test("the indicator covers the checked item and reports up/down direction in a vertical control", async () => {
    const view = render(ViewSegmented, { props: { orientation: "vertical" } });
    const ind = indicator(view.container);

    await waitFor(() => expect(coversItem(view.container, "List")).toBe(true));
    await userEvent.click(item("Grid"));
    await waitFor(() => expect(coversItem(view.container, "Grid")).toBe(true));
    expect(ind.getAttribute("data-activation-direction")).toBe("down");

    await userEvent.click(item("List"));
    await waitFor(() => expect(coversItem(view.container, "List")).toBe(true));
    expect(ind.getAttribute("data-activation-direction")).toBe("up");
  });

  test("the indicator matches fractional widths accurately even inside a scaled ancestor", async () => {
    const view = render(ViewSegmented);
    applyFractionalColumns(control());
    await userEvent.click(item("Calendar"));
    await waitFor(() => expect(indicatorMisfit(view.container, "Calendar")).toBeLessThan(0.01));

    control().parentElement!.style.transform = "scale(0.5)";
    await userEvent.click(item("Grid"));
    await userEvent.click(item("Calendar"));
    await waitFor(() => expect(indicatorMisfit(view.container, "Calendar")).toBeLessThan(0.01));
  });

  test("with nothing checked, the indicator has no box until an item is checked", async () => {
    const view = render(ViewSegmented, { props: { initial: null } });
    const ind = indicator(view.container);
    await waitFor(() => expect(ind.getAttribute("data-state")).toBe("hidden"));
    expect(ind.style.getPropertyValue("--joki-indicator-width")).toBe("");

    await userEvent.click(item("Grid"));
    await waitFor(() => expect(coversItem(view.container, "Grid")).toBe(true));
    expect(ind.getAttribute("data-state")).toBe("visible");
  });

  test("with followHover, the indicator follows hovered enabled items and returns on pointer leave", async () => {
    await userEvent.hover(document.body, { position: { x: 0, y: 0 } });
    const view = render(ViewSegmented, { props: { followHover: true } });
    await waitFor(() => expect(coversItem(view.container, "List")).toBe(true));

    await userEvent.hover(item("Calendar"));
    await waitFor(() => expect(coversItem(view.container, "Calendar")).toBe(true));

    await userEvent.hover(item("Board"));
    await waitFor(() => expect(coversItem(view.container, "Calendar")).toBe(true));

    await userEvent.unhover(control());
    await waitFor(() => expect(coversItem(view.container, "List")).toBe(true));
  });

  test("forms: submits checked value, resets to defaultValue, and disables via prop or fieldset", async () => {
    const view = render(ViewSegmented, { props: { controlled: false, defaultValue: "list", name: "view" } });
    const form = view.container.querySelector("form")!;

    await userEvent.click(item("Calendar"));
    expect(new FormData(form).get("view")).toBe("calendar");

    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(view.emitted("submit")).toEqual([["calendar"]]);

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(item("List").getAttribute("aria-checked")).toBe("true"));
    expect(new FormData(form).get("view")).toBe("list");
    view.unmount();

    const disabledView = render(ViewSegmented, { props: { disabled: true, name: "view" } });
    expect(control().getAttribute("aria-disabled")).toBe("true");
    expect(new FormData(disabledView.container.querySelector("form")!).get("view")).toBeNull();
    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Save" }));
    disabledView.unmount();

    render(ViewSegmented, { props: { fieldsetDisabled: true } });
    await waitFor(() => expect(control().getAttribute("aria-disabled")).toBe("true"));
  });

  test("out-of-root usage throws an informative error", () => {
    expect(() => render(JokiSegmentedControlItem, { props: { value: "list" } })).toThrow(
      "<JokiSegmentedControlItem> must be used inside <JokiSegmentedControl>",
    );
    expect(() => render(JokiSegmentedControlIndicator)).toThrow(
      "<JokiSegmentedControlIndicator> must be used inside <JokiSegmentedControl>",
    );
  });

  test.each([
    { label: "horizontal", props: { initial: "list" } },
    { label: "vertical", props: { initial: "grid", orientation: "vertical" as const } },
    { label: "unchecked", props: { initial: null } },
    { label: "readonly", props: { initial: "list", readonly: true } },
  ])("$label segmented control passes the radiogroup pattern check in both directions", async ({ props }) => {
    await checkPatternInBothDirections("radiogroup", async (container) => {
      render(ViewSegmented, { container, props });
    });
  });
});

describe("JokiSegmentedControl on the server", () => {
  test("renders SSR-safe HTML without layout reads, with one tab stop and hidden initial indicator", async () => {
    const page = document.createElement("div");
    page.innerHTML = await renderToHtml("./fixtures/ViewSegmented.vue", {
      initial: "calendar",
      name: "view",
    });

    const root = page.querySelector('[role="radiogroup"]')!;
    expect(root.getAttribute("aria-orientation")).toBe("horizontal");
    expect(root.getAttribute("data-orientation")).toBe("horizontal");

    const ind = page.querySelector<HTMLElement>(".indicator")!;
    expect(ind.getAttribute("role")).toBe("presentation");
    expect(ind.getAttribute("data-state")).toBe("hidden");
    expect(ind.getAttribute("data-activation-direction")).toBe("none");
    expect(ind.style.getPropertyValue("--joki-indicator-width")).toBe("");

    const radios = [...page.querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(radios.map((el) => [el.dataset.value, el.getAttribute("aria-checked"), el.getAttribute("tabindex")])).toEqual([
      ["list", "false", "-1"],
      ["grid", "false", "-1"],
      ["board", "false", null],
      ["calendar", "true", "0"],
    ]);
  });

  test("mounting attaches observers without forcing synchronous layout reads before ResizeObserver fires", async () => {
    const rectSpy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
    try {
      const view = render(ViewSegmented);
      await Promise.resolve();
      expect(rectSpy).not.toHaveBeenCalled();
      rectSpy.mockRestore();
      await waitFor(() => expect(coversItem(view.container, "List")).toBe(true));
    } finally {
      rectSpy.mockRestore();
    }
  });

  test("hydrates without mismatch, measures indicator post-mount, and responds to arrows", async () => {
    const props = { initial: "grid", name: "view" };
    const html = await renderToHtml("./fixtures/ViewSegmented.vue", props);
    const { container } = await hydrate(ViewSegmented, { html, props });

    const ind = indicator(container);
    await waitFor(() => expect(ind.getAttribute("data-state")).toBe("visible"));
    await waitFor(() => expect(coversItem(container, "Grid")).toBe(true));

    const grid = within(container).getByRole("radio", { name: "Grid" });
    grid.focus();
    await userEvent.keyboard("{ArrowRight}");
    const calendar = within(container).getByRole("radio", { name: "Calendar" });
    await waitFor(() => expect(document.activeElement).toBe(calendar));
    expect(calendar.getAttribute("aria-checked")).toBe("true");
    await waitFor(() => expect(coversItem(container, "Calendar")).toBe(true));
  });
});
