import { hydrate, render, renderToHtml, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test, vi } from "vite-plus/test";
import { nextTick, ref } from "vue";

import JokiCheckboxIndicator from "../../src/checkbox/JokiCheckboxIndicator.vue";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import AnimatedCheckbox from "./fixtures/AnimatedCheckbox.vue";
import CheckboxFieldFixture from "./fixtures/CheckboxFieldFixture.vue";
import CheckboxForm from "./fixtures/CheckboxForm.vue";
import ControlledCheckboxGroup from "./fixtures/ControlledCheckboxGroup.vue";
import CustomElementCheckbox from "./fixtures/CustomElementCheckbox.vue";
import UncontrolledGroupForm from "./fixtures/UncontrolledGroupForm.vue";

const checkboxNamed = (name: string) => screen.getByRole("checkbox", { name });
const formDataString = () => {
  const form = document.querySelector("form")!;
  return [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
};

describe("JokiCheckbox", () => {
  test("uncontrolled defaultChecked='indeterminate' sets native input.indeterminate and indicator slot state", async () => {
    render(CheckboxForm);
    const partial = checkboxNamed("Partial selection");

    expect(partial.getAttribute("aria-checked")).toBe("mixed");
    expect(partial.dataset.state).toBe("indeterminate");
    expect(partial.querySelector<HTMLElement>(".checkbox-indicator")?.dataset.state).toBe("indeterminate");
    expect(partial.querySelector(".checkbox-indicator")?.textContent?.trim()).toBe("-");

    const partialInput = document.querySelector<HTMLInputElement>('input[name="partial"]')!;
    expect(partialInput.indeterminate).toBe(true);
    expect(partialInput.checked).toBe(false);
    expect(formDataString()).not.toContain("partial=");

    await userEvent.click(partial);
    expect(partial.querySelector(".checkbox-indicator")?.textContent?.trim()).toBe("✓");
    expect(partialInput.indeterminate).toBe(false);
    expect(partialInput.checked).toBe(true);
    expect(formDataString()).toContain("partial=half");
  });

  test("clicking toggles it, v-model stays in sync including external indeterminate, and labels toggle once", async () => {
    render(CheckboxForm);
    const terms = checkboxNamed("Accept the terms");
    const model = () => screen.getByTestId("terms-model").textContent;

    expect(model()).toBe("false");
    await userEvent.click(terms);
    expect(terms.getAttribute("aria-checked")).toBe("true");
    expect(model()).toBe("true");

    await userEvent.click(screen.getByText("Accept the terms"));
    expect(terms.getAttribute("aria-checked")).toBe("false");
    expect(model()).toBe("false");

    await userEvent.click(screen.getByText("Mushrooms"));
    expect(checkboxNamed("Mushrooms").getAttribute("aria-checked")).toBe("true");
    await userEvent.click(screen.getByText("Mushrooms"));
    expect(checkboxNamed("Mushrooms").getAttribute("aria-checked")).toBe("false");

    await userEvent.click(screen.getByRole("button", { name: "Set terms indeterminate" }));
    await waitFor(() => expect(terms.getAttribute("aria-checked")).toBe("mixed"));
    expect(terms.dataset.state).toBe("indeterminate");

    await userEvent.click(screen.getByRole("button", { name: "Toggle terms externally" }));
    await waitFor(() => expect(terms.getAttribute("aria-checked")).toBe("true"));
  });

  test("Space toggles, Tab moves in order, and Enter submits without toggling", async () => {
    render(CheckboxForm);
    const before = screen.getByRole("button", { name: "Before" });
    before.focus();
    await userEvent.tab();
    const terms = checkboxNamed("Accept the terms");
    expect(document.activeElement).toBe(terms);

    await userEvent.keyboard(" ");
    expect(terms.getAttribute("aria-checked")).toBe("true");
    await userEvent.keyboard(" ");
    expect(terms.getAttribute("aria-checked")).toBe("false");

    const olives = checkboxNamed("Olives");
    olives.focus();
    await userEvent.keyboard("{Enter}");
    expect(olives.getAttribute("aria-checked")).toBe("false");
    await waitFor(() => expect(screen.getByTestId("submit-count").textContent).toBe("1"));
    expect(screen.getByTestId("submitted").textContent).toContain("toppings=cheese");
  });

  test("disabled, fieldset-disabled, and readonly states follow native semantics", async () => {
    render(CheckboxForm, { props: { readonlyMode: true } });
    const locked = checkboxNamed("Locked option") as HTMLButtonElement;
    expect(locked.disabled).toBe(true);
    expect(locked.getAttribute("aria-disabled")).toBe("true");
    expect(locked.hasAttribute("data-disabled")).toBe(true);
    expect(formDataString()).not.toContain("locked=");
    locked.click();
    expect(locked.getAttribute("aria-checked")).toBe("true");

    const gift = checkboxNamed("Gift wrap");
    expect(formDataString()).toContain("gift=yes");
    await userEvent.click(screen.getByRole("button", { name: "Toggle fieldset" }));
    await waitFor(() => expect(gift.hasAttribute("data-disabled")).toBe(true));
    expect(formDataString()).not.toContain("gift=");
    await userEvent.click(screen.getByRole("button", { name: "Toggle fieldset" }));
    await waitFor(() => expect(gift.hasAttribute("data-disabled")).toBe(false));
    expect(formDataString()).toContain("gift=yes");

    const ro = checkboxNamed("Read-only option");
    expect(ro.getAttribute("aria-readonly")).toBe("true");
    expect(ro.hasAttribute("data-readonly")).toBe(true);
    expect(formDataString()).toContain("readonly-option=yes");
    await userEvent.click(ro);
    expect(document.activeElement).toBe(ro);
    expect(ro.getAttribute("aria-checked")).toBe("true");
    await userEvent.keyboard(" ");
    expect(ro.getAttribute("aria-checked")).toBe("true");
  });

  test("required checkbox blocks submit, redirects invalid focus, outside form works, and native events fire", async () => {
    render(CheckboxForm, { props: { requireTerms: true } });
    const form = document.querySelector("form")!;
    const terms = checkboxNamed("Accept the terms");
    const events: string[] = [];
    form.addEventListener("input", () => events.push("input"));
    form.addEventListener("change", () => events.push("change"));

    expect(terms.getAttribute("aria-required")).toBe("true");
    expect(form.checkValidity()).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByTestId("submit-count").textContent).toBe("0");
    await waitFor(() => expect(document.activeElement).toBe(terms));

    await userEvent.click(terms);
    await waitFor(() => expect(events).toEqual(["input", "change"]));
    await userEvent.click(checkboxNamed("Remote sync"));
    expect(form.checkValidity()).toBe(true);

    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByTestId("submit-count").textContent).toBe("1"));
    expect(screen.getByTestId("submitted").textContent).toContain("terms=yes");
    expect(screen.getByTestId("submitted").textContent).toContain("remote=enabled");
  });

  test("rejected controlled change does not dispatch native input/change events", async () => {
    const view = render(CheckboxForm, { props: { cancelTerms: true } });
    const form = view.container.querySelector("form")!;
    const events: string[] = [];
    form.addEventListener("input", () => events.push("input"));
    form.addEventListener("change", () => events.push("change"));

    await userEvent.click(checkboxNamed("Accept the terms"));
    await nextTick();
    expect(checkboxNamed("Accept the terms").getAttribute("aria-checked")).toBe("false");
    expect(events).toEqual([]);
  });

  test("form reset restores standalone and grouped checkboxes, honoring preventDefault and stopPropagation", async () => {
    render(CheckboxForm);
    const form = document.querySelector("form")!;
    const terms = checkboxNamed("Accept the terms");
    const partial = checkboxNamed("Partial selection");
    const parent = checkboxNamed("All toppings");

    await userEvent.click(terms);
    await userEvent.click(partial);
    await userEvent.click(checkboxNamed("Olives"));
    expect(terms.getAttribute("aria-checked")).toBe("true");
    expect(partial.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("toppings-model").textContent).toBe("cheese,olives");

    const prevent = (event: Event) => event.preventDefault();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    window.addEventListener("reset", prevent);
    try {
      form.reset();
      vi.runAllTimers();
      await nextTick();
      expect(terms.getAttribute("aria-checked")).toBe("true");
      expect(screen.getByTestId("toppings-model").textContent).toBe("cheese,olives");
    } finally {
      window.removeEventListener("reset", prevent);
      vi.useRealTimers();
    }

    const stopOnly = (event: Event) => event.stopPropagation();
    form.addEventListener("reset", stopOnly);
    form.reset();
    await waitFor(() => {
      expect(terms.getAttribute("aria-checked")).toBe("false");
      expect(partial.getAttribute("aria-checked")).toBe("mixed");
      expect(screen.getByTestId("toppings-model").textContent).toBe("cheese");
      expect(parent.getAttribute("aria-checked")).toBe("mixed");
    });
    form.removeEventListener("reset", stopOnly);
  });

  test("indicator holds exit keyframes keyed on data-state=unchecked and unmounts infinite exit animations", async () => {
    const finiteView = render(AnimatedCheckbox, { props: { mode: "finite" } });
    const finiteBox = checkboxNamed("Animated check");
    expect(finiteBox.querySelector(".anim-indicator")).not.toBeNull();

    await userEvent.click(finiteBox);
    const exiting = finiteBox.querySelector<HTMLElement>('.anim-indicator[data-state="unchecked"]');
    expect(exiting).not.toBeNull();
    const exitAnimations = exiting!.getAnimations();
    expect(
      exitAnimations.some((animation) => (animation as CSSAnimation).animationName === "joki-checkbox-exit"),
    ).toBe(true);
    for (const animation of exitAnimations) animation.finish();
    await waitFor(() => expect(finiteBox.querySelector(".anim-indicator")).toBeNull());
    finiteView.unmount();

    render(AnimatedCheckbox, { props: { mode: "infinite" } });
    const infiniteBox = checkboxNamed("Animated check");
    await userEvent.click(infiniteBox);
    await waitFor(() => expect(infiniteBox.querySelector(".anim-indicator")).toBeNull());
  });

  test("supports custom element via `as`, forwards attrs and listeners, keepMounted indicator, and exposes focus()", async () => {
    const view = render(CustomElementCheckbox);
    const box = checkboxNamed("Dark mode");

    expect(box.tagName).toBe("SPAN");
    expect(box.classList.contains("custom-checkbox")).toBe(true);
    expect(box.getAttribute("title")).toBe("Custom checkbox");
    expect(box.tabIndex).toBe(0);
    expect(box.querySelector<HTMLElement>("i.custom-indicator")?.dataset.state).toBe("unchecked");

    await userEvent.click(screen.getByRole("button", { name: "Focus checkbox" }));
    expect(document.activeElement).toBe(box);

    await userEvent.keyboard(" ");
    expect(box.getAttribute("aria-checked")).toBe("true");
    expect(box.querySelector<HTMLElement>("i.custom-indicator")?.dataset.state).toBe("checked");

    await userEvent.click(screen.getByText("Dark mode"));
    expect(box.getAttribute("aria-checked")).toBe("false");
    expect(view.emitted("checkboxClick")).toBeUndefined();

    await userEvent.click(box);
    expect(box.getAttribute("aria-checked")).toBe("true");
    expect(view.emitted("checkboxClick")).toEqual([[]]);
  });

  test("JokiCheckboxIndicator throws a helpful error when used outside JokiCheckbox", () => {
    expect(() => render(JokiCheckboxIndicator)).toThrow("<JokiCheckboxIndicator> must be used inside <JokiCheckbox>");
  });
});

describe("JokiCheckboxGroup", () => {
  test("submits checked children in document order and parent reflects, controls, and toggles them without submitting itself", async () => {
    render(CheckboxForm);
    const group = await screen.findByRole("group", { name: "Toppings" });
    expect(group).toBeTruthy();

    const parent = checkboxNamed("All toppings");
    const cheese = checkboxNamed("Cheese");
    const mushrooms = checkboxNamed("Mushrooms");
    const olives = checkboxNamed("Olives");

    expect(parent.getAttribute("aria-checked")).toBe("mixed");
    expect(parent.dataset.state).toBe("indeterminate");
    expect(parent.getAttribute("aria-controls")).toBe(`${cheese.id} ${mushrooms.id} ${olives.id}`);

    await userEvent.click(olives);
    expect(screen.getByTestId("toppings-model").textContent).toBe("cheese,olives");
    await userEvent.click(mushrooms);
    expect(screen.getByTestId("toppings-model").textContent).toBe("cheese,mushrooms,olives");
    expect(parent.getAttribute("aria-checked")).toBe("true");
    expect(formDataString()).toContain("toppings=cheese&toppings=mushrooms&toppings=olives");
    expect(formDataString()).not.toContain("toppings=on");

    await userEvent.click(parent);
    expect(parent.getAttribute("aria-checked")).toBe("false");
    expect(cheese.getAttribute("aria-checked")).toBe("false");
    expect(mushrooms.getAttribute("aria-checked")).toBe("false");
    expect(olives.getAttribute("aria-checked")).toBe("false");
    expect(formDataString()).not.toContain("toppings=");

    await userEvent.click(parent);
    expect(parent.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("toppings-model").textContent).toBe("cheese,mushrooms,olives");
    expect(formDataString()).not.toContain("toppings=on");
  });

  test("uncontrolled defaultValue group tracks local state, submits values, and resets to defaultValue", async () => {
    render(UncontrolledGroupForm);
    const parent = checkboxNamed("All letters");
    const alpha = checkboxNamed("Alpha");
    const beta = checkboxNamed("Beta");

    expect(alpha.getAttribute("aria-checked")).toBe("true");
    expect(beta.getAttribute("aria-checked")).toBe("false");
    await waitFor(() => expect(parent.getAttribute("aria-checked")).toBe("mixed"));
    expect(formDataString()).toBe("letters=alpha");

    await userEvent.click(beta);
    expect(parent.getAttribute("aria-checked")).toBe("true");
    expect(formDataString()).toBe("letters=alpha&letters=beta");

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => {
      expect(alpha.getAttribute("aria-checked")).toBe("true");
      expect(beta.getAttribute("aria-checked")).toBe("false");
      expect(parent.getAttribute("aria-checked")).toBe("mixed");
    });
    expect(formDataString()).toBe("letters=alpha");
  });

  test("grouped checkboxes follow the group's external form attribute and ignore their own form prop", async () => {
    render(UncontrolledGroupForm, { props: { externalForm: true } });
    const lettersForm = document.getElementById("letters-form") as HTMLFormElement;
    const otherForm = document.getElementById("other-form") as HTMLFormElement;
    const alpha = checkboxNamed("Alpha");

    expect([...new FormData(lettersForm).entries()]).toEqual([["letters", "alpha"]]);
    expect([...new FormData(otherForm).entries()]).toEqual([]);
    expect(lettersForm.checkValidity()).toBe(true);

    await userEvent.click(alpha);
    expect([...new FormData(lettersForm).entries()]).toEqual([]);
    expect(lettersForm.checkValidity()).toBe(false);

    lettersForm.reset();
    await waitFor(() => expect(alpha.getAttribute("aria-checked")).toBe("true"));
    expect([...new FormData(lettersForm).entries()]).toEqual([["letters", "alpha"]]);
    expect(lettersForm.checkValidity()).toBe(true);
  });

  test("rejected controlled group form reset keeps hidden child inputs in sync with modelValue", async () => {
    const model = ref<string[]>(["a"]);
    let ignoreUpdate = false;

    const view = render(
      withProps(ControlledCheckboxGroup, () => ({
        modelValue: model.value,
        "onUpdate:modelValue": (next: string[]) => {
          if (!ignoreUpdate) model.value = next;
        },
      })),
    );

    await userEvent.click(checkboxNamed("Item B"));
    expect(model.value).toEqual(["a", "b"]);
    expect(formDataString()).toBe("items=a&items=b");

    ignoreUpdate = true;
    const form = view.container.querySelector("form")!;
    form.reset();
    expect(formDataString()).toBe("items=a");
    await waitFor(() => expect(formDataString()).toBe("items=a&items=b"));

    expect(checkboxNamed("Item B").getAttribute("aria-checked")).toBe("true");
  });

  test("required group blocks submission until an enabled child is checked and focuses the first enabled child", async () => {
    render(CheckboxForm, { props: { requireToppings: true } });
    const form = document.querySelector("form")!;
    const cheese = checkboxNamed("Cheese");
    const olives = checkboxNamed("Olives");

    await userEvent.click(cheese);
    expect(form.checkValidity()).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByTestId("submit-count").textContent).toBe("0");
    await waitFor(() => expect(document.activeElement).toBe(cheese));

    olives.focus();
    await userEvent.keyboard(" ");
    expect(olives.getAttribute("aria-checked")).toBe("true");
    expect(form.checkValidity()).toBe(true);

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByTestId("submit-count").textContent).toBe("1"));
    expect(screen.getByTestId("submitted").textContent).toContain("toppings=olives");
  });

  test("integrates with JokiField for standalone checkboxes, groups, and nested child fields", async () => {
    render(CheckboxFieldFixture);

    const policy = checkboxNamed("Agree to policy");
    const rolesGroup = await screen.findByRole("group", { name: "Roles" });
    const viewer = checkboxNamed("Viewer");

    await waitFor(() => {
      expect(policy.getAttribute("aria-describedby")).toBeTruthy();
      expect(rolesGroup.getAttribute("aria-describedby")).toBeTruthy();
      expect(viewer.getAttribute("aria-describedby")).toBeTruthy();
    });
    expect(viewer.getAttribute("aria-describedby")).not.toBe(rolesGroup.getAttribute("aria-describedby"));

    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => {
      expect(screen.getByText("Policy agreement is required")).toBeTruthy();
      expect(policy.getAttribute("aria-invalid")).toBe("true");
    });

    await userEvent.click(policy);
    await waitFor(() => expect(policy.getAttribute("aria-invalid")).toBeNull());

    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => {
      expect(screen.getByText("Choose a role")).toBeTruthy();
      expect(rolesGroup.getAttribute("aria-invalid")).toBe("true");
      expect(document.activeElement).toBe(checkboxNamed("Admin"));
    });

    await userEvent.click(checkboxNamed("Editor"));
    await waitFor(() => expect(rolesGroup.getAttribute("aria-invalid")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByTestId("submit-count").textContent).toBe("1"));
  });

  test("JokiField disabled propagates to standalone checkbox and checkbox group", async () => {
    render(CheckboxFieldFixture, { props: { disabledField: true, disabledGroupField: true } });

    expect(checkboxNamed("Agree to policy").getAttribute("aria-disabled")).toBe("true");
    const rolesGroup = await screen.findByRole("group", { name: "Roles" });
    expect(rolesGroup.getAttribute("aria-disabled")).toBe("true");
    expect(checkboxNamed("All roles").getAttribute("aria-disabled")).toBe("true");
    expect(checkboxNamed("Admin").getAttribute("aria-disabled")).toBe("true");
  });
});

describe("server rendering and hydration", () => {
  test("server HTML renders hidden native inputs and mixed parent state before hydration", async () => {
    const html = await renderToHtml("./fixtures/CheckboxForm.vue", {
      initialTerms: false,
      requireTerms: true,
      requireToppings: true,
      initialToppings: ["cheese"],
    });

    const host = document.body.appendChild(document.createElement("div"));
    try {
      host.innerHTML = html;
      const form = host.querySelector("form")!;
      const inputs = [...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"][aria-hidden="true"]')];
      expect(inputs.length).toBeGreaterThanOrEqual(9);
      for (const input of inputs) {
        expect(input.tabIndex).toBe(-1);
      }

      const parent = [...host.querySelectorAll('[role="checkbox"]')].find((el) =>
        el.closest("label")?.textContent?.includes("All toppings"),
      )!;
      expect(parent.getAttribute("aria-checked")).toBe("mixed");
      expect((parent as HTMLElement).dataset.state).toBe("indeterminate");

      const initial = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
      expect(initial).toContain("toppings=cheese");
      expect(initial).not.toContain("toppings=mushrooms");
      expect(initial).not.toContain("toppings=on");
      expect(initial).not.toContain("locked=");

      expect(form.checkValidity()).toBe(false);

      const cheeseInput = form.querySelector<HTMLInputElement>('input[name="toppings"][value="cheese"]')!;
      cheeseInput.checked = false;
      form.reset();
      expect(cheeseInput.checked).toBe(true);
    } finally {
      host.remove();
    }
  });

  test("hydrates without mismatches and works interactively afterward", async () => {
    const html = await renderToHtml("./fixtures/CheckboxForm.vue", {
      initialTerms: true,
      initialToppings: ["cheese"],
    });
    await hydrate(CheckboxForm, { html, props: { initialTerms: true, initialToppings: ["cheese"] } });

    const terms = checkboxNamed("Accept the terms");
    const parent = checkboxNamed("All toppings");
    expect(terms.getAttribute("aria-checked")).toBe("true");
    expect(parent.getAttribute("aria-checked")).toBe("mixed");

    await userEvent.click(terms);
    expect(terms.getAttribute("aria-checked")).toBe("false");
    expect(formDataString()).not.toContain("terms=");

    await userEvent.click(parent);
    expect(parent.getAttribute("aria-checked")).toBe("true");
    expect(formDataString()).toContain("toppings=cheese&toppings=mushrooms&toppings=olives");
  });
});

test("passes the WAI-ARIA checkbox pattern check, left to right and right to left", async () => {
  await checkPatternInBothDirections("checkbox", async (container) => {
    render(CheckboxForm, { container, props: { readonlyMode: false } });
  });
});

test("passes the WAI-ARIA checkbox pattern check when readonly", async () => {
  await checkPatternInBothDirections("checkbox", async (container) => {
    render(CheckboxForm, { container, props: { readonlyMode: true } });
  });
});
