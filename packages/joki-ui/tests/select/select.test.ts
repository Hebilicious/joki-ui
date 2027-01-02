import { render, screen, waitFor, within, withModel } from "@joki-ui/vapor-testing";
import { page, userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";

import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { confirmCompositionWithEnter } from "../shared/support/input-method.ts";
import SelectField, { type SelectOption } from "./fixtures/SelectField.vue";
import SelectFormFixture from "./fixtures/SelectFormFixture.vue";

const REGIONS: readonly SelectOption[] = [
  { value: "balenos", label: "Balenos" },
  { value: "calpheon", label: "Calpheon" },
  { value: "kamasylvia", label: "Kamasylvia", disabled: true },
  { value: "mediah", label: "Mediah" },
  { value: "valencia", label: "Valencia" },
];

function renderRegion(searchable = false, options: readonly SelectOption[] = REGIONS, container?: HTMLElement) {
  const field = withModel(
    SelectField,
    { options, label: "Region", searchable, modelValue: options[1]?.value },
    "modelValue",
  );
  return container === undefined ? render(field) : render(field, { container });
}

const trigger = () =>
  screen.queryByRole("combobox", { name: "Region" }) ?? screen.getByRole("button", { name: "Region" });
const option = (name: string) => screen.getByRole("option", { name });
async function activeOption(name: string): Promise<void> {
  await waitFor(() => expect(trigger().getAttribute("aria-activedescendant")).toBe(option(name).id));
  expect(document.activeElement).toBe(trigger());
}
async function closedShowing(label: string): Promise<void> {
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  expect(trigger().getAttribute("aria-expanded")).toBe("false");
  expect(trigger().hasAttribute("aria-activedescendant")).toBe(false);
  expect(trigger().textContent?.trim()).toBe(label);
  expect(document.activeElement).toBe(trigger());
}

afterEach(() => {
  document.head.querySelector("style[data-test-layer-offset]")?.remove();
});

describe("JokiSelect, select-only", () => {
  test("opening makes the chosen option active, ArrowDown skips an unavailable one, Escape keeps the choice, and Enter chooses", async () => {
    renderRegion();
    trigger().focus();
    await userEvent.keyboard("{ArrowDown}");
    await screen.findByRole("listbox", { name: "Region" });
    expect(option("Calpheon").getAttribute("aria-selected")).toBe("true");
    await activeOption("Calpheon");
    await userEvent.keyboard("{ArrowDown}");
    await activeOption("Mediah");
    await userEvent.keyboard("{Escape}");
    await closedShowing("Calpheon");
    await userEvent.keyboard("{ArrowDown}");
    await activeOption("Calpheon");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await closedShowing("Mediah");
  });
  test("choosing the option already chosen reports the choice again", async () => {
    const view = render(SelectField, { props: { options: REGIONS, label: "Region", modelValue: "calpheon" } });
    await userEvent.click(trigger());
    await userEvent.click(option("Calpheon"));
    await closedShowing("Calpheon");
    expect(view.emitted("choose")).toEqual([["calpheon"]]);
  });

  test("toggling disabled to true while open closes the popup and blocks any option commit", async () => {
    const view = render(SelectField, {
      props: { options: REGIONS, label: "Region", modelValue: "calpheon", disabled: false },
    });
    await userEvent.click(trigger());
    expect(screen.getByRole("listbox", { name: "Region" })).toBeTruthy();

    await view.rerender({ options: REGIONS, label: "Region", modelValue: "calpheon", disabled: true });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(trigger().getAttribute("aria-disabled")).toBe("true");

    trigger().focus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await nextTick();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(view.emitted("choose")).toBeUndefined();
    expect(trigger().textContent?.trim()).toBe("Calpheon");
  });

  test("throws RangeError at runtime when an item value is null or undefined", () => {
    const nullItems = [{ value: null, label: "Empty" }] as unknown as readonly SelectOption[];
    const undefItems = [{ value: undefined, label: "Missing" }] as unknown as readonly SelectOption[];
    expect(() => render(SelectField, { props: { options: nullItems, label: "Region" } })).toThrow(RangeError);
    expect(() => render(SelectField, { props: { options: undefItems, label: "Region" } })).toThrow(RangeError);
  });
});

describe("JokiSelect forms, readonly, required, and nullable v-model", () => {
  test("submits selected value via JokiField name, validates required, honors readonly, and resets cleanly", async () => {
    const view = render(SelectFormFixture, {
      props: { items: REGIONS, initialValue: null, required: true },
    });
    const form = document.querySelector("form")!;

    expect(trigger().textContent?.trim()).toBe("Pick one");
    expect(trigger().getAttribute("aria-required")).toBe("true");
    expect(trigger().hasAttribute("data-required")).toBe(true);
    expect(form.checkValidity()).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.getByRole("status", { name: "Submitted" }).textContent).toBe("");

    await userEvent.click(trigger());
    await userEvent.click(option("Mediah"));
    await closedShowing("Mediah");
    expect(form.checkValidity()).toBe(true);

    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByRole("status", { name: "Submitted" }).textContent).toBe("1:region=mediah"));

    await view.rerender({ items: REGIONS, initialValue: null, required: true, readonly: true });
    expect(trigger().getAttribute("aria-readonly")).toBe("true");
    expect(trigger().hasAttribute("data-readonly")).toBe(true);
    await userEvent.click(trigger());
    await nextTick();
    expect(screen.queryByRole("listbox")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByRole("status", { name: "Submitted" }).textContent).toBe("2:region=mediah"));

    await view.rerender({ items: REGIONS, initialValue: null, required: true, readonly: false });
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(trigger().textContent?.trim()).toBe("Pick one"));
    expect(form.checkValidity()).toBe(false);
    expect([...new FormData(form).entries()]).toEqual([]);

    await view.rerender({ items: REGIONS, initialValue: null, required: false, readonly: false });
    await waitFor(() => expect(form.checkValidity()).toBe(true));
  });

  test("associates with an external form id, serializes object values with itemToString, and resets uncontrolled defaultValue", async () => {
    const objects = [
      { value: { id: "eu" }, label: "Europe" },
      { value: { id: "na" }, label: "North America" },
    ] as const;
    const ext = render(SelectFormFixture, {
      props: {
        items: objects,
        initialValue: null,
        form: "external-region-form",
        name: "zone",
        itemToString: (value: unknown) => (value as { id: string }).id,
      },
    });
    await userEvent.click(trigger());
    await userEvent.click(option("North America"));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByRole("status", { name: "Submitted" }).textContent).toBe("1:zone=na"));
    ext.unmount();

    render(SelectFormFixture, {
      props: { items: REGIONS, uncontrolled: true, defaultValue: "balenos", name: "region" },
    });
    expect(trigger().textContent?.trim()).toBe("Balenos");
    await userEvent.click(trigger());
    await userEvent.click(option("Valencia"));
    await closedShowing("Valencia");
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(trigger().textContent?.trim()).toBe("Balenos"));
  });
});

describe("JokiSelect, searchable", () => {
  test("typing filters the options, and Enter chooses the active one", async () => {
    renderRegion(true);
    await userEvent.click(trigger());
    const search = screen.getByRole("combobox", { name: "Search Region" });
    await waitFor(() => expect(document.activeElement).toBe(search));
    await userEvent.keyboard("me");
    await waitFor(() =>
      expect(screen.getAllByRole("option").map((item) => item.textContent?.trim())).toEqual(["Mediah"]),
    );
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await closedShowing("Mediah");
  });

  test("Enter that confirms an input method composition chooses nothing, however the browser reports it", async () => {
    renderRegion(true);
    await userEvent.click(trigger());
    const search = screen.getByRole("combobox", { name: "Search Region" });
    await userEvent.keyboard("me");
    await waitFor(() =>
      expect(screen.getAllByRole("option").map((item) => item.textContent?.trim())).toEqual(["Mediah"]),
    );
    confirmCompositionWithEnter(search, "isComposing");
    confirmCompositionWithEnter(search, "safari-keycode-229");
    await nextTick();
    expect(screen.getByRole("listbox", { name: "Region" })).toBeTruthy();
    expect(trigger().textContent?.trim()).toBe("Calpheon");
  });

  test("Enter on a search that leaves only an unavailable option keeps the current choice", async () => {
    renderRegion(true);
    await userEvent.click(trigger());
    await userEvent.keyboard("kam");
    await waitFor(() =>
      expect(screen.getAllByRole("option").map((item) => item.textContent?.trim())).toEqual(["Kamasylvia"]),
    );
    expect(option("Kamasylvia").getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByRole("combobox", { name: "Search Region" }).getAttribute("aria-activedescendant")).toBeNull();
    await userEvent.keyboard("{Enter}");
    await closedShowing("Calpheon");
  });
});

describe("JokiSelect against its WAI-ARIA patterns, left to right and right to left", () => {
  const openRegion = async (container: HTMLElement, searchable: boolean) => {
    renderRegion(searchable, REGIONS, container);
    // The keyboard opens it, so no pointer rests where the list may scroll under it.
    within(container).getByRole(searchable ? "button" : "combobox", { name: "Region" }).focus();
    await userEvent.keyboard("{ArrowDown}");
  };

  test("a select-only control passes the combobox pattern check", async () => {
    await checkPatternInBothDirections("combobox", async (container) => {
      renderRegion(false, REGIONS, container);
    });
  });

  test("a select-only list passes the listbox pattern check", async () => {
    await checkPatternInBothDirections("listbox", (container) => openRegion(container, false));
  });

  test("a searchable select's field passes the combobox pattern check", async () => {
    await checkPatternInBothDirections("combobox", (container) => openRegion(container, true));
  });

  test("a searchable select's list passes the listbox pattern check", async () => {
    await checkPatternInBothDirections("listbox", (container) => openRegion(container, true));
  });
});

describe("JokiSelect placement", () => {
  function nearBottom(fromBottom: number): HTMLElement {
    const container = document.body.appendChild(document.createElement("div"));
    Object.assign(container.style, { position: "fixed", left: "40px", bottom: `${fromBottom}px` });
    return container;
  }

  function panel(): HTMLElement {
    const element = screen.getByRole("listbox", { name: "Region" }).closest<HTMLElement>("[data-side]");
    expect(element).not.toBeNull();
    return element!;
  }

  test("a list too tall for the room below opens above its control at its full height", async () => {
    const twelve = Array.from({ length: 12 }, (_, index) => ({ value: `r${index + 1}`, label: `Region ${index + 1}` }));
    await page.viewport(1000, 800);
    renderRegion(false, twelve, nearBottom(140));
    await userEvent.click(trigger());
    await waitFor(() => {
      const box = panel().getBoundingClientRect();
      expect({
        side: panel().dataset.side,
        resolvedSide: panel().dataset.resolvedSide,
        align: panel().dataset.align,
        above: box.bottom <= trigger().getBoundingClientRect().top,
        height: Math.round(box.height),
      }).toEqual({
        side: "bottom",
        resolvedSide: "top",
        align: "start",
        above: true,
        height: 286,
      });
    });
  });

  test("a list lines up with its control when the top layer is offset from the viewport", async () => {
    // Reserved scrollbar gutters put the top layer's origin this far in; headless Chromium draws overlay scrollbars,
    // so the offset is set on the panel itself.
    const style = document.head.appendChild(document.createElement("style"));
    style.dataset.testLayerOffset = "";
    style.textContent = "[data-joki-panel] { margin-left: 10px !important; }";
    renderRegion(false, REGIONS, nearBottom(400));
    await userEvent.click(trigger());
    await waitFor(() => {
      const box = panel().getBoundingClientRect();
      const control = trigger().getBoundingClientRect();
      expect({
        side: panel().dataset.side,
        leftOffset: Math.round(box.left - control.left),
        below: box.top >= control.bottom,
      }).toEqual({
        side: "bottom",
        leftOffset: 0,
        below: true,
      });
    });
  });

  test("a panel as wide as the viewport's padding allows stays inside it when the top layer is offset", async () => {
    const style = document.head.appendChild(document.createElement("style"));
    style.dataset.testLayerOffset = "";
    style.textContent = "[data-joki-panel] { margin-left: 10px !important; width: calc(100dvw - 16px) !important; }";
    await page.viewport(390, 800);
    renderRegion(false, REGIONS, nearBottom(400));
    await userEvent.click(trigger());
    await waitFor(() => {
      const box = panel().getBoundingClientRect();
      expect({ left: Math.round(box.left), right: Math.round(box.right) }).toEqual({ left: 8, right: 382 });
    });
  });

  test("a list opening with a transform animation is placed where it ends up", async () => {
    const style = document.head.appendChild(document.createElement("style"));
    style.dataset.testLayerOffset = "";
    style.textContent = [
      "@keyframes joki-test-open { from { transform: translate(40px, 40px) scale(0.5); } }",
      "[data-joki-panel] { animation: joki-test-open 60s linear; }",
    ].join("\n");
    renderRegion(false, REGIONS, nearBottom(400));
    await userEvent.click(trigger());
    await waitFor(() => {
      const control = trigger().getBoundingClientRect();
      expect({
        left: Math.round(Number.parseFloat(panel().style.left)),
        top: Math.round(Number.parseFloat(panel().style.top)),
      }).toEqual({ left: Math.round(control.left), top: Math.round(control.bottom + 6) });
    });
  });
});
