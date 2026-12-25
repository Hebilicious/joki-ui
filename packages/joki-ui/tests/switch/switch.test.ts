import { hydrate, render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import JokiSwitchThumb from "../../src/switch/JokiSwitchThumb.vue";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import CustomElementSwitch from "./fixtures/CustomElementSwitch.vue";
import SwitchForm from "./fixtures/SwitchForm.vue";

const switchNamed = (name: string) => screen.getByRole("switch", { name });
const formDataString = () => {
  const form = document.querySelector("form")!;
  return [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
};

describe("JokiSwitch", () => {
  test("starts in its default state and thumb follows data-state", async () => {
    render(SwitchForm);
    const wifi = switchNamed("Wi-Fi");
    const airplane = switchNamed("Airplane mode");

    expect(wifi.getAttribute("aria-checked")).toBe("true");
    expect(wifi.dataset.state).toBe("checked");
    expect(wifi.querySelector<HTMLElement>(".switch-thumb")?.dataset.state).toBe("checked");

    expect(airplane.getAttribute("aria-checked")).toBe("false");
    expect(airplane.dataset.state).toBe("unchecked");
    expect(airplane.querySelector<HTMLElement>(".switch-thumb")?.dataset.state).toBe("unchecked");

    await userEvent.click(airplane);
    expect(airplane.getAttribute("aria-checked")).toBe("true");
    expect(airplane.dataset.state).toBe("checked");
    expect(airplane.querySelector<HTMLElement>(".switch-thumb")?.dataset.state).toBe("checked");
  });

  test("clicking toggles it and v-model stays in sync both ways", async () => {
    render(SwitchForm);
    const wifi = switchNamed("Wi-Fi");
    const model = () => screen.getByTestId("wifi-model").textContent;

    expect(model()).toBe("true");
    await userEvent.click(wifi);
    expect(wifi.getAttribute("aria-checked")).toBe("false");
    expect(model()).toBe("false");

    await userEvent.click(wifi);
    expect(wifi.getAttribute("aria-checked")).toBe("true");
    expect(model()).toBe("true");

    await userEvent.click(screen.getByRole("button", { name: "Toggle Wi-Fi externally" }));
    await waitFor(() => expect(wifi.getAttribute("aria-checked")).toBe("false"));
    expect(wifi.dataset.state).toBe("unchecked");
    expect(formDataString()).not.toContain("wifi=");
  });

  test("clicking a linked or wrapping label toggles the switch", async () => {
    render(SwitchForm);
    await userEvent.click(screen.getByText("Wi-Fi"));
    expect(switchNamed("Wi-Fi").getAttribute("aria-checked")).toBe("false");

    await userEvent.click(screen.getByText("Airplane mode"));
    expect(switchNamed("Airplane mode").getAttribute("aria-checked")).toBe("true");
  });

  test("Enter submits the owning form and never toggles the switch", async () => {
    render(SwitchForm);
    const airplane = switchNamed("Airplane mode");
    airplane.focus();
    await userEvent.keyboard("{Enter}");
    expect(airplane.getAttribute("aria-checked")).toBe("false");
    await waitFor(() => expect(screen.getByTestId("submit-count").textContent).toBe("1"));
    expect(screen.getByTestId("submitted").textContent).toContain("wifi=on");
    expect(screen.getByTestId("submitted").textContent).not.toContain("airplane=");
  });

  test("disabled switch cannot toggle and is excluded from form submission", async () => {
    render(SwitchForm);
    const locked = switchNamed("Locked setting") as HTMLButtonElement;
    expect(locked.disabled).toBe(true);
    expect(locked.getAttribute("aria-disabled")).toBe("true");
    expect(locked.hasAttribute("data-disabled")).toBe(true);
    expect(locked.querySelector<HTMLElement>(".switch-thumb")?.hasAttribute("data-disabled")).toBe(true);
    expect(formDataString()).not.toContain("locked=");

    locked.click();
    expect(locked.getAttribute("aria-checked")).toBe("true");
  });

  test("disabled fieldset disables switches inside it and excludes them from submission", async () => {
    render(SwitchForm);
    const gift = switchNamed("Gift wrap");
    expect(formDataString()).toContain("gift=on");

    await userEvent.click(screen.getByRole("button", { name: "Toggle fieldset" }));
    await waitFor(() => expect(gift.hasAttribute("data-disabled")).toBe(true));
    expect(gift.getAttribute("aria-disabled")).toBe("true");
    expect(formDataString()).not.toContain("gift=");

    gift.click();
    expect(gift.getAttribute("aria-checked")).toBe("true");

    await userEvent.click(screen.getByRole("button", { name: "Toggle fieldset" }));
    await waitFor(() => expect(gift.hasAttribute("data-disabled")).toBe(false));
    expect(formDataString()).toContain("gift=on");
  });

  test("readonly switch stays focusable and submitted, ignores toggles, and submits on Enter", async () => {
    render(SwitchForm, { props: { readonlyMode: true } });
    const ro = switchNamed("Read-only setting");
    expect(ro.getAttribute("aria-readonly")).toBe("true");
    expect(ro.hasAttribute("data-readonly")).toBe(true);
    expect(ro.querySelector<HTMLElement>(".switch-thumb")?.hasAttribute("data-readonly")).toBe(true);
    expect(formDataString()).toContain("readonly-setting=on");

    await userEvent.click(ro);
    expect(document.activeElement).toBe(ro);
    expect(ro.getAttribute("aria-checked")).toBe("true");

    await userEvent.keyboard(" ");
    expect(ro.getAttribute("aria-checked")).toBe("true");

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByTestId("submit-count").textContent).toBe("1"));
    expect(ro.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("submitted").textContent).toContain("readonly-setting=on");
  });

  test("required switch blocks submission until checked and redirects invalid focus to the visible switch", async () => {
    render(SwitchForm, { props: { requireTerms: true } });
    const form = document.querySelector("form")!;
    const terms = switchNamed("Accept terms");

    expect(terms.getAttribute("aria-required")).toBe("true");
    expect(terms.hasAttribute("data-required")).toBe(true);
    expect(form.checkValidity()).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByTestId("submit-count").textContent).toBe("0");
    await waitFor(() => expect(document.activeElement).toBe(terms));

    await userEvent.click(terms);
    expect(form.checkValidity()).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByTestId("submit-count").textContent).toBe("1"));
    expect(screen.getByTestId("submitted").textContent).toContain("terms=yes");
  });

  test("form submit includes checked values, outside form attribute works, and native input/change events fire", async () => {
    render(SwitchForm);
    const form = document.querySelector("form")!;
    const events: string[] = [];
    form.addEventListener("input", () => events.push("input"));
    form.addEventListener("change", () => events.push("change"));

    await userEvent.click(switchNamed("Airplane mode"));
    await waitFor(() => expect(events).toEqual(["input", "change"]));

    await userEvent.click(switchNamed("Remote sync"));
    expect(formDataString()).toContain("airplane=on");
    expect(formDataString()).toContain("remote=enabled");

    await userEvent.click(switchNamed("Wi-Fi"));
    expect(formDataString()).not.toContain("wifi=");
  });

  test("form reset restores both v-model and uncontrolled switches to their defaults", async () => {
    render(SwitchForm);
    const wifi = switchNamed("Wi-Fi");
    const airplane = switchNamed("Airplane mode");

    await userEvent.click(wifi);
    await userEvent.click(airplane);
    expect(wifi.getAttribute("aria-checked")).toBe("false");
    expect(airplane.getAttribute("aria-checked")).toBe("true");

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => {
      expect(wifi.getAttribute("aria-checked")).toBe("true");
      expect(airplane.getAttribute("aria-checked")).toBe("false");
      expect(screen.getByTestId("wifi-model").textContent).toBe("true");
    });
    expect(formDataString()).toContain("wifi=on");
    expect(formDataString()).not.toContain("airplane=");
  });

  test("a prevented form reset leaves switch state unchanged, stopPropagation resets, and a same-task toggle wins over reset", async () => {
    render(SwitchForm);
    const form = document.querySelector("form")!;
    const prevent = (event: Event) => event.preventDefault();

    await userEvent.click(switchNamed("Wi-Fi"));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    window.addEventListener("reset", prevent);
    try {
      form.reset();
      vi.runAllTimers();
      await nextTick();
      expect(switchNamed("Wi-Fi").getAttribute("aria-checked")).toBe("false");
    } finally {
      window.removeEventListener("reset", prevent);
      vi.useRealTimers();
    }

    const stopOnly = (event: Event) => event.stopPropagation();
    form.addEventListener("reset", stopOnly);
    form.reset();
    await waitFor(() => expect(switchNamed("Wi-Fi").getAttribute("aria-checked")).toBe("true"));
    form.removeEventListener("reset", stopOnly);

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      form.reset();
      switchNamed("Wi-Fi").click();
      vi.runAllTimers();
      await nextTick();
      expect(switchNamed("Wi-Fi").getAttribute("aria-checked")).toBe("false");
      expect(formDataString()).not.toContain("wifi=");

      form.reset();
      form.addEventListener("reset", prevent);
      form.reset();
      form.removeEventListener("reset", prevent);
      vi.runAllTimers();
      await nextTick();
      expect(switchNamed("Wi-Fi").getAttribute("aria-checked")).toBe("true");
      expect(formDataString()).toContain("wifi=on");
    } finally {
      vi.useRealTimers();
    }
  });

  test("a rejected controlled switch change does not dispatch native input/change events", async () => {
    const view = render(SwitchForm, { props: { cancelWifi: true } });
    const form = view.container.querySelector("form")!;
    const events: string[] = [];
    form.addEventListener("input", () => events.push("input"));
    form.addEventListener("change", () => events.push("change"));

    await userEvent.click(switchNamed("Wi-Fi"));
    await Promise.resolve();
    expect(switchNamed("Wi-Fi").getAttribute("aria-checked")).toBe("true");
    expect(events).toEqual([]);
  });

  test("supports custom element via `as`, forwards attrs and listeners, and exposes focus()", async () => {
    const view = render(CustomElementSwitch);
    const sw = switchNamed("Dark mode");

    expect(sw.tagName).toBe("SPAN");
    expect(sw.classList.contains("custom-switch")).toBe(true);
    expect(sw.getAttribute("title")).toBe("Custom switch");
    expect(sw.tabIndex).toBe(0);
    expect(sw.querySelector<HTMLElement>("i.custom-thumb")?.dataset.state).toBe("unchecked");

    await userEvent.click(screen.getByRole("button", { name: "Focus switch" }));
    expect(document.activeElement).toBe(sw);

    await userEvent.keyboard(" ");
    expect(sw.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("enabled").textContent).toBe("true");

    await userEvent.click(screen.getByText("Dark mode"));
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(view.emitted("switchClick")).toBeUndefined();

    await userEvent.click(sw);
    expect(sw.getAttribute("aria-checked")).toBe("true");
    expect(view.emitted("switchClick")).toEqual([[]]);
  });

  test("JokiSwitchThumb throws a helpful error when used outside JokiSwitch", () => {
    expect(() => render(JokiSwitchThumb)).toThrow("<JokiSwitchThumb> must be used inside <JokiSwitch>");
  });

  describe("server rendering and hydration", () => {
    test("server HTML renders the hidden native input so form submit, validation and reset work before hydration", async () => {
      const html = await renderToHtml("./fixtures/SwitchForm.vue", {
        initialWifi: true,
        initialAirplane: false,
        requireTerms: true,
      });

      const host = document.body.appendChild(document.createElement("div"));
      try {
        host.innerHTML = html;
        const form = host.querySelector("form")!;
        const inputs = [...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"][aria-hidden="true"]')];
        expect(inputs.length).toBeGreaterThanOrEqual(5);
        for (const input of inputs) {
          expect(input.tabIndex).toBe(-1);
        }

        const initial = [...new FormData(form).entries()].map(([k, v]) => `${k}=${String(v)}`).join("&");
        expect(initial).toContain("wifi=on");
        expect(initial).not.toContain("airplane=");
        expect(initial).not.toContain("locked=");

        expect(form.checkValidity()).toBe(false);

        const wifiInput = form.querySelector<HTMLInputElement>('input[name="wifi"]')!;
        wifiInput.checked = false;
        form.reset();
        expect(wifiInput.checked).toBe(true);
      } finally {
        host.remove();
      }
    });

    test("hydrates without mismatches and works interactively afterward", async () => {
      const html = await renderToHtml("./fixtures/SwitchForm.vue", { initialWifi: true });
      await hydrate(SwitchForm, { html });

      const wifi = switchNamed("Wi-Fi");
      expect(wifi.getAttribute("aria-checked")).toBe("true");
      expect(wifi.dataset.state).toBe("checked");

      await userEvent.click(wifi);
      expect(wifi.getAttribute("aria-checked")).toBe("false");
      expect(formDataString()).not.toContain("wifi=");
    });
  });

  test("passes the WAI-ARIA switch pattern check, left to right and right to left", async () => {
    await checkPatternInBothDirections("switch", async (container) => {
      render(SwitchForm, { container, props: { readonlyMode: true } });
    });
  });
});
