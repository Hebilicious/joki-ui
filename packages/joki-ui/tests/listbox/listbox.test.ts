import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";

import {
  JokiListboxGroup,
  JokiListboxGroupLabel,
  JokiListboxOption,
  JokiListboxOptionIndicator,
} from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import BareMultipleListbox from "./fixtures/BareMultipleListbox.vue";
import ToppingsListbox from "./fixtures/ToppingsListbox.vue";
import { DEFAULT_TOPPINGS, type ToppingItem } from "./fixtures/toppings.ts";

const listbox = () => screen.getByRole("listbox", { name: "Toppings" });
const option = (name: string) => screen.getByRole("option", { name });
const focused = (name: string) => waitFor(() => expect(document.activeElement).toBe(option(name)));

function selectedLabels(root: ParentNode = document): string[] {
  return [...root.querySelectorAll<HTMLElement>('[role="option"][aria-selected="true"]')].map((el) =>
    (el.textContent ?? "").replace("✓", "").trim(),
  );
}

describe("JokiListbox", () => {
  describe("focus and roving tabindex", () => {
    test("Tab lands on the first enabled option when nothing is selected and leaves in one stop", async () => {
      render(ToppingsListbox);
      screen.getByRole("button", { name: "Before" }).focus();
      await userEvent.keyboard("{Tab}");
      await focused("Basil");
      await userEvent.keyboard("{ArrowDown}");
      await focused("Cheese");
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Select all" }));
    });

    test("Tab lands on the selected option, or first selected enabled option with multiple", async () => {
      const single = render(ToppingsListbox, { props: { initial: "onion" } });
      screen.getByRole("button", { name: "Before" }).focus();
      await userEvent.keyboard("{Tab}");
      await focused("Onion");
      single.unmount();

      render(ToppingsListbox, { props: { multiple: true, initial: ["pepper", "garlic"] } });
      screen.getByRole("button", { name: "Before" }).focus();
      await userEvent.keyboard("{Tab}");
      await focused("Garlic");
    });

    test("Tab lands on the first enabled option when the selected one is disabled", async () => {
      render(ToppingsListbox, { props: { initial: "olive" } });
      screen.getByRole("button", { name: "Before" }).focus();
      await userEvent.keyboard("{Tab}");
      await focused("Basil");
      expect(selectedLabels()).toEqual(["Olive"]);
    });

    test("Shift+Tab returns to the option focused last", async () => {
      render(ToppingsListbox, { props: { activation: "manual" } });
      screen.getByRole("button", { name: "Before" }).focus();
      await userEvent.keyboard("{Tab}");
      await userEvent.keyboard("{End}");
      await focused("Tomato");
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Select all" }));
      await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
      await focused("Tomato");
    });

    test("arrow keys skip disabled options and step off a focused disabled option to its enabled neighbors", async () => {
      render(ToppingsListbox, { props: { initial: "mushroom", activation: "manual" } });
      option("Mushroom").focus();
      await userEvent.keyboard("{ArrowDown}");
      await focused("Onion");
      expect(option("Olive").getAttribute("aria-disabled")).toBe("true");
      await userEvent.keyboard("{ArrowUp}");
      await focused("Mushroom");

      await userEvent.click(option("Olive"), { force: true });
      await focused("Olive");
      expect(selectedLabels()).toEqual(["Mushroom"]);
      await userEvent.keyboard("{ArrowDown}");
      await focused("Onion");

      await userEvent.click(option("Olive"), { force: true });
      await focused("Olive");
      await userEvent.keyboard("{ArrowUp}");
      await focused("Mushroom");
    });

    test("focusing the root delegates to the option holding the tab stop", async () => {
      render(ToppingsListbox, { props: { initial: "garlic" } });
      listbox().focus();
      await focused("Garlic");
    });
  });

  describe("single selection", () => {
    test("arrows, Home, and End move focus and selection follows with loop on and off", async () => {
      const view = render(ToppingsListbox);
      screen.getByRole("button", { name: "Before" }).focus();
      await userEvent.keyboard("{Tab}");
      await userEvent.keyboard("{ArrowDown}");
      await focused("Cheese");
      expect(selectedLabels()).toEqual(["Cheese"]);
      expect(screen.getByTestId("reason").textContent).toBe("list-navigation");

      await userEvent.keyboard("{End}");
      await focused("Tomato");
      expect(selectedLabels()).toEqual(["Tomato"]);

      await userEvent.keyboard("{ArrowDown}");
      await focused("Basil");
      expect(selectedLabels()).toEqual(["Basil"]);

      await userEvent.keyboard("{Home}");
      await focused("Basil");
      view.unmount();

      render(ToppingsListbox, { props: { initial: "tomato", loop: false } });
      option("Tomato").focus();
      await userEvent.keyboard("{ArrowDown}");
      await focused("Tomato");
      expect(selectedLabels()).toEqual(["Tomato"]);
    });

    test("PageDown and PageUp jump by 10 enabled options and clamp at both ends", async () => {
      const longList: ToppingItem[] = Array.from({ length: 25 }, (_, i) => ({
        value: `item-${i + 1}`,
        label: `Item ${i + 1}`,
      }));
      render(ToppingsListbox, { props: { items: longList, activation: "manual" } });
      option("Item 1").focus();
      await userEvent.keyboard("{PageDown}");
      await focused("Item 11");
      await userEvent.keyboard("{PageDown}");
      await focused("Item 21");
      await userEvent.keyboard("{PageDown}");
      await focused("Item 25");
      await userEvent.keyboard("{PageUp}");
      await focused("Item 15");
      await userEvent.keyboard("{PageUp}");
      await focused("Item 5");
      await userEvent.keyboard("{PageUp}");
      await focused("Item 1");
    });

    test("click selects, keeps selected by default, and unselects with deselectable", async () => {
      const view = render(ToppingsListbox);
      await userEvent.click(option("Pepper"));
      await focused("Pepper");
      expect(selectedLabels()).toEqual(["Pepper"]);
      expect(screen.getByTestId("reason").textContent).toBe("item-press");

      await userEvent.click(option("Pepper"));
      expect(selectedLabels()).toEqual(["Pepper"]);
      view.unmount();

      render(ToppingsListbox, { props: { initial: "pepper", deselectable: true } });
      await userEvent.click(option("Pepper"));
      expect(selectedLabels()).toEqual([]);
    });

    test("manual activation moves focus with arrows and selects with Space or Enter", async () => {
      render(ToppingsListbox, { props: { activation: "manual" } });
      option("Basil").focus();
      await userEvent.keyboard("{ArrowDown}{ArrowDown}");
      await focused("Garlic");
      expect(selectedLabels()).toEqual([]);

      await userEvent.keyboard(" ");
      expect(selectedLabels()).toEqual(["Garlic"]);

      await userEvent.keyboard("{ArrowDown}{Enter}");
      await focused("Mushroom");
      expect(selectedLabels()).toEqual(["Mushroom"]);
      expect(screen.getByTestId("reason").textContent).toBe("item-press");
    });

    test("typeahead skips disabled options, matches multi-letter prefixes and spaces, and ignores indicator text", async () => {
      const items: ToppingItem[] = [
        ...DEFAULT_TOPPINGS,
        { value: "blue-cheese", label: "Blue Cheese" },
      ];
      render(ToppingsListbox, { props: { items, initial: "basil" } });
      option("Basil").focus();

      await userEvent.keyboard("o");
      await focused("Onion");
      expect(selectedLabels()).toEqual(["Onion"]);

      const view2 = render(ToppingsListbox, { props: { items, activation: "manual" } });
      const list2 = within(view2.container);
      list2.getByRole("option", { name: "Basil" }).focus();
      await userEvent.keyboard("blue c");
      await waitFor(() => expect(document.activeElement).toBe(list2.getByRole("option", { name: "Blue Cheese" })));
      expect(selectedLabels(view2.container)).toEqual([]);
    });
  });

  describe("multiple selection", () => {
    test("clicks and Space toggle options while arrows move focus only", async () => {
      const view = render(ToppingsListbox, { props: { multiple: true } });
      expect(listbox().getAttribute("aria-multiselectable")).toBe("true");

      await userEvent.click(option("Cheese"));
      await userEvent.click(option("Onion"));
      expect(selectedLabels()).toEqual(["Cheese", "Onion"]);

      await userEvent.click(option("Cheese"));
      expect(selectedLabels()).toEqual(["Onion"]);

      await userEvent.keyboard("{ArrowDown}");
      await focused("Garlic");
      expect(selectedLabels()).toEqual(["Onion"]);

      await userEvent.keyboard(" ");
      expect(selectedLabels()).toEqual(["Garlic", "Onion"]);
      expect(view.emitted("change")?.at(-1)).toEqual([["onion", "garlic"], "item-press"]);
    });

    test("Shift+Click, Shift+Arrow, Shift+Space, and Ctrl+Shift+Home/End extend ranges across disabled options", async () => {
      render(ToppingsListbox, { props: { multiple: true } });
      await userEvent.click(option("Tomato"));
      await userEvent.click(option("Basil"));
      await userEvent.keyboard("{Shift>}");
      await userEvent.click(option("Mushroom"));
      await userEvent.keyboard("{/Shift}");
      expect(selectedLabels()).toEqual(["Basil", "Cheese", "Garlic", "Mushroom", "Tomato"]);

      await userEvent.keyboard("{Shift>}");
      await userEvent.click(option("Cheese"));
      await userEvent.keyboard("{/Shift}");
      expect(selectedLabels()).toEqual(["Basil", "Cheese", "Tomato"]);

      await userEvent.click(option("Tomato"));
      await userEvent.click(option("Basil"));
      await userEvent.click(option("Cheese"));
      await userEvent.click(option("Mushroom"));
      await userEvent.keyboard("{Shift>}");
      await userEvent.click(option("Pepper"));
      await userEvent.keyboard("{/Shift}");
      expect(selectedLabels()).toEqual(["Mushroom", "Onion", "Pepper"]);

      await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
      await focused("Onion");
      expect(selectedLabels()).toEqual(["Mushroom", "Onion"]);
      await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
      await focused("Mushroom");
      expect(selectedLabels()).toEqual(["Mushroom"]);
    });

    test("Shift+Space, Ctrl+Shift+End/Home, and Ctrl+A work in multiple mode and Ctrl+A is ignored in single mode", async () => {
      const multi = render(ToppingsListbox, { props: { multiple: true } });
      await userEvent.click(option("Basil"));
      await userEvent.keyboard("{ArrowDown}{ArrowDown}");
      await focused("Garlic");
      await userEvent.keyboard("{Shift>} {/Shift}");
      expect(selectedLabels()).toEqual(["Basil", "Cheese", "Garlic"]);

      await userEvent.click(option("Onion"));
      await userEvent.keyboard("{Control>}{Shift>}{End}{/Shift}{/Control}");
      await focused("Tomato");
      expect(selectedLabels()).toEqual(["Basil", "Cheese", "Garlic", "Onion", "Pepper", "Tomato"]);

      await userEvent.keyboard("{Control>}a{/Control}");
      expect(selectedLabels()).toEqual(["Basil", "Cheese", "Garlic", "Mushroom", "Onion", "Pepper", "Tomato"]);
      await userEvent.keyboard("{Control>}a{/Control}");
      expect(selectedLabels()).toEqual([]);

      await userEvent.click(option("Garlic"));
      await userEvent.keyboard("{Control>}{Shift>}{Home}{/Shift}{/Control}");
      await focused("Basil");
      expect(selectedLabels()).toEqual(["Basil", "Cheese", "Garlic"]);
      multi.unmount();

      render(ToppingsListbox, { props: { initial: "basil" } });
      option("Basil").focus();
      await userEvent.keyboard("{Control>}a{/Control}");
      expect(selectedLabels()).toEqual(["Basil"]);
    });

    test("multiple with automatic activation replaces on click/arrow and toggles with Ctrl/Cmd", async () => {
      render(ToppingsListbox, { props: { multiple: true, activation: "automatic" } });
      await userEvent.click(option("Cheese"));
      await userEvent.click(option("Onion"));
      expect(selectedLabels()).toEqual(["Onion"]);

      await userEvent.keyboard("{Control>}");
      await userEvent.click(option("Cheese"));
      await userEvent.keyboard("{/Control}");
      expect(selectedLabels()).toEqual(["Cheese", "Onion"]);

      await userEvent.keyboard("{Control>}{ArrowDown}{ArrowDown}{/Control}");
      await focused("Mushroom");
      expect(selectedLabels()).toEqual(["Cheese", "Onion"]);

      await userEvent.keyboard("{Control>} {/Control}");
      expect(selectedLabels()).toEqual(["Cheese", "Mushroom", "Onion"]);

      await userEvent.keyboard("{ArrowDown}");
      await focused("Onion");
      expect(selectedLabels()).toEqual(["Onion"]);

      await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
      await focused("Pepper");
      expect(selectedLabels()).toEqual(["Onion", "Pepper"]);

      option("Olive").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
      await userEvent.click(option("Olive"), { force: true });
      await userEvent.click(option("Basil"));
      expect(selectedLabels()).toEqual(["Basil"]);
    });
  });

  describe("orientation and groups", () => {
    test("horizontal uses ArrowLeft/ArrowRight swapped in RTL and ignores ArrowUp/ArrowDown", async () => {
      const ltr = render(ToppingsListbox, { props: { orientation: "horizontal" } });
      expect(listbox().getAttribute("aria-orientation")).toBe("horizontal");
      option("Basil").focus();
      await userEvent.keyboard("{ArrowRight}");
      await focused("Cheese");
      await userEvent.keyboard("{ArrowDown}");
      await focused("Cheese");
      await userEvent.keyboard("{ArrowLeft}");
      await focused("Basil");
      ltr.unmount();

      const container = document.body.appendChild(document.createElement("div"));
      container.dir = "rtl";
      try {
        render(ToppingsListbox, { container, props: { orientation: "horizontal" } });
        option("Basil").focus();
        await userEvent.keyboard("{ArrowLeft}");
        await focused("Cheese");
        await userEvent.keyboard("{ArrowRight}");
        await focused("Basil");
      } finally {
        container.remove();
      }
    });

    test("groups are named by their labels and navigation and ranges cross groups", async () => {
      render(ToppingsListbox, { props: { grouped: true, multiple: true } });
      expect(screen.getByRole("group", { name: "Herbs" })).toBeTruthy();
      expect(screen.getByRole("group", { name: "Vegetables" })).toBeTruthy();

      await userEvent.click(option("Garlic"));
      await userEvent.keyboard("{ArrowDown}");
      await focused("Mushroom");

      await userEvent.keyboard("{Shift>}");
      await userEvent.click(option("Onion"));
      await userEvent.keyboard("{/Shift}");
      expect(selectedLabels()).toEqual(["Garlic", "Mushroom", "Onion"]);
    });
  });

  describe("form, field, disabled, readonly, cancellation, and exposed methods", () => {
    test("submits single and multiple values, resets to defaultValue, and validates required", async () => {
      const view = render(ToppingsListbox, {
        props: { controlled: false, defaultValue: "cheese", name: "toppings" },
      });
      await userEvent.click(screen.getByRole("button", { name: "Submit" }));
      expect(view.emitted("submit")).toEqual([["toppings=cheese"]]);

      await userEvent.click(option("Tomato"));
      await userEvent.click(screen.getByRole("button", { name: "Submit" }));
      expect(view.emitted("submit")?.at(-1)).toEqual(["toppings=tomato"]);

      await userEvent.click(screen.getByRole("button", { name: "Reset" }));
      await waitFor(() => expect(selectedLabels()).toEqual(["Cheese"]));
      expect(screen.getByTestId("reason").textContent).toBe("reset");
      view.unmount();

      const multi = render(ToppingsListbox, {
        props: { multiple: true, required: true, name: "toppings" },
      });
      const form = multi.container.querySelector("form")!;
      expect(listbox().getAttribute("aria-required")).toBe("true");
      expect(form.checkValidity()).toBe(false);

      await userEvent.click(option("Basil"));
      await userEvent.click(option("Onion"));
      expect(form.checkValidity()).toBe(true);
      await userEvent.click(screen.getByRole("button", { name: "Submit" }));
      expect(multi.emitted("submit")).toEqual([["toppings=basil&toppings=onion"]]);
    });

    test("disabled listbox and disabled fieldset exclude tab stops, block changes, and submit nothing", async () => {
      const disabledView = render(ToppingsListbox, { props: { disabled: true, initial: "cheese" } });
      expect(listbox().getAttribute("aria-disabled")).toBe("true");
      screen.getByRole("button", { name: "Before" }).focus();
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Select all" }));
      await userEvent.click(option("Basil"), { force: true });
      expect(selectedLabels()).toEqual(["Cheese"]);
      await userEvent.click(screen.getByRole("button", { name: "Submit" }));
      expect(disabledView.emitted("submit")).toEqual([[""]]);
      disabledView.unmount();

      render(ToppingsListbox, { props: { fieldsetDisabled: true, initial: "cheese" } });
      await waitFor(() => expect(listbox().getAttribute("aria-disabled")).toBe("true"));
      expect(listbox().hasAttribute("data-disabled")).toBe(true);
    });

    test("readonly listbox is browsable, rejects changes, and still submits", async () => {
      const view = render(ToppingsListbox, { props: { readonly: true, initial: "cheese" } });
      expect(listbox().getAttribute("aria-readonly")).toBe("true");
      screen.getByRole("button", { name: "Before" }).focus();
      await userEvent.keyboard("{Tab}");
      await focused("Cheese");
      await userEvent.keyboard("{ArrowDown}");
      await focused("Garlic");
      await userEvent.keyboard(" ");
      await userEvent.click(option("Tomato"));
      expect(selectedLabels()).toEqual(["Cheese"]);
      await userEvent.click(screen.getByRole("button", { name: "Submit" }));
      expect(view.emitted("submit")).toEqual([["toppings=cheese"]]);
    });

    test("cancelling valueChange keeps the selection, and exposed clear/selectAll work imperatively", async () => {
      const canceled = render(ToppingsListbox, { props: { cancel: true, initial: "cheese" } });
      await userEvent.click(option("Basil"));
      expect(selectedLabels()).toEqual(["Cheese"]);
      expect(screen.getByTestId("reason").textContent).toBe("item-press");
      canceled.unmount();

      render(ToppingsListbox, { props: { multiple: true, initial: ["basil"] } });
      await userEvent.click(screen.getByRole("button", { name: "Select all" }));
      expect(selectedLabels()).toEqual(["Basil", "Cheese", "Garlic", "Mushroom", "Onion", "Pepper", "Tomato"]);
      expect(screen.getByTestId("reason").textContent).toBe("imperative");

      await userEvent.click(screen.getByRole("button", { name: "Clear" }));
      expect(selectedLabels()).toEqual([]);
      expect(screen.getByTestId("reason").textContent).toBe("imperative");
    });

    test("integrates with JokiField for label, description, name, disabled, and required", async () => {
      const view = render(ToppingsListbox, { props: { withField: true, required: true, name: "pizza" } });
      await nextTick();
      const box = screen.getByRole("listbox", { name: "Toppings" });
      expect(box.getAttribute("aria-describedby")).toBeTruthy();
      expect(box.getAttribute("aria-required")).toBe("true");
      await userEvent.click(screen.getByText("Toppings"));
      await focused("Basil");
      await userEvent.click(option("Basil"));
      await userEvent.click(screen.getByRole("button", { name: "Submit" }));
      expect(view.emitted("submit")).toEqual([["pizza=basil"]]);
    });

    test("JokiListboxOptionIndicator renders only when selected unless keepMounted is true", async () => {
      const view = render(ToppingsListbox, { props: { initial: "basil" } });
      expect(view.container.querySelectorAll(".indicator").length).toBe(1);
      expect(option("Basil").querySelector(".indicator")?.getAttribute("data-state")).toBe("checked");
      expect(option("Basil").querySelector(".indicator")?.getAttribute("aria-hidden")).toBe("true");
      view.unmount();

      const kept = render(ToppingsListbox, { props: { initial: "basil", keepMounted: true } });
      expect(kept.container.querySelectorAll(".indicator").length).toBe(DEFAULT_TOPPINGS.length);
      expect(option("Cheese").querySelector(".indicator")?.getAttribute("data-state")).toBe("unchecked");
    });

    test("out-of-root usage throws informative errors", () => {
      expect(() => render(JokiListboxOption, { props: { value: "basil" } })).toThrow(
        "<JokiListboxOption> must be used inside <JokiListbox>",
      );
      expect(() => render(JokiListboxOptionIndicator)).toThrow(
        "<JokiListboxOptionIndicator> must be used inside <JokiListboxOption>",
      );
      expect(() => render(JokiListboxGroup)).toThrow("<JokiListboxGroup> must be used inside <JokiListbox>");
      expect(() => render(JokiListboxGroupLabel)).toThrow(
        "<JokiListboxGroupLabel> must be used inside <JokiListboxGroup>",
      );
    });
  });

  describe("WAI-ARIA listbox pattern check", () => {
    test.each([
      { label: "grouped single", props: { grouped: true, initial: "garlic" } },
      { label: "multiple manual", props: { multiple: true, initial: ["basil", "onion"] } },
      { label: "horizontal", props: { orientation: "horizontal" as const } },
      { label: "readonly", props: { readonly: true, initial: "cheese" } },
    ])("$label listbox passes checkPattern in both directions", async ({ props }) => {
      await checkPatternInBothDirections("listbox", async (container) => {
        render(ToppingsListbox, { container, props });
      });
    });
  });

  describe("SSR and hydration", () => {
    test("server renders one tab stop on the selected option, or first enabled when empty, and hidden form inputs", async () => {
      const selectedPage = document.createElement("div");
      selectedPage.innerHTML = await renderToHtml("./fixtures/ToppingsListbox.vue", {
        initial: "onion",
        name: "toppings",
      });
      const selectedStops = selectedPage.querySelectorAll('[role="option"][tabindex="0"]');
      expect(selectedStops.length).toBe(1);
      expect(selectedStops[0]?.textContent).toContain("Onion");
      expect(selectedPage.querySelectorAll('input[type="hidden"][name="toppings"]').length).toBe(1);

      const multiPage = document.createElement("div");
      multiPage.innerHTML = await renderToHtml("./fixtures/ToppingsListbox.vue", {
        multiple: true,
        initial: ["basil", "pepper"],
        name: "toppings",
      });
      const multiStops = multiPage.querySelectorAll('[role="option"][tabindex="0"]');
      expect(multiStops.length).toBe(1);
      expect(multiStops[0]?.textContent).toContain("Basil");
      const hiddenInputs = [...multiPage.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="toppings"]')];
      expect(hiddenInputs.map((input) => input.value)).toEqual(["basil", "pepper"]);

      const emptyPage = document.createElement("div");
      emptyPage.innerHTML = await renderToHtml("./fixtures/ToppingsListbox.vue", {
        multiple: true,
        initial: [],
      });
      const emptyStops = emptyPage.querySelectorAll('[role="option"][tabindex="0"]');
      expect(emptyStops.length).toBe(1);
      expect(emptyStops[0]?.textContent).toContain("Basil");
    });

    test("hydrates without mismatches and responds interactively", async () => {
      const props = { initial: "cheese", grouped: true, name: "toppings" };
      const html = await renderToHtml("./fixtures/ToppingsListbox.vue", props);
      const { container } = await hydrate(ToppingsListbox, { html, props });

      const onion = within(container).getByRole("option", { name: "Onion" });
      await userEvent.click(onion);
      await nextTick();
      expect(selectedLabels(container)).toEqual(["Onion"]);
      expect(new FormData(container.querySelector("form")!).get("toppings")).toBe("onion");
    });

    test("hydrates cleanly when the selected option is disabled and assigns the tab stop to the first enabled option", async () => {
      const props = { initial: "olive", name: "toppings" };
      const html = await renderToHtml("./fixtures/ToppingsListbox.vue", props);
      const { container } = await hydrate(ToppingsListbox, { html, props });

      const stops = container.querySelectorAll('[role="option"][tabindex="0"]');
      expect(stops.length).toBe(1);
      expect(stops[0]?.textContent).toContain("Basil");
      expect(selectedLabels(container)).toEqual(["Olive"]);
    });
  });

  test("bare boolean multiple shorthand enables multi-selection and updates v-model", async () => {
    render(BareMultipleListbox);
    const lb = screen.getByRole("listbox", { name: "Bare multiple" });
    expect(lb.getAttribute("aria-multiselectable")).toBe("true");
    await userEvent.click(screen.getByRole("option", { name: "Alpha" }));
    await userEvent.click(screen.getByRole("option", { name: "Gamma" }));
    expect(screen.getByTestId("bare-value").textContent).toBe('["alpha","gamma"]');
  });
});
