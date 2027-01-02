import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test } from "vite-plus/test";

import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import ShippingCollapsible from "./fixtures/ShippingCollapsible.vue";

const trigger = () => screen.getByText("Shipping", { selector: "summary" });
const details = () => trigger().parentElement as HTMLDetailsElement;
const panel = () => details().querySelector<HTMLElement>(".shipping-panel")!;
const reported = () => screen.getByRole("status").textContent;
const panelHeight = () => details().style.getPropertyValue("--joki-collapsible-panel-height");

describe("JokiCollapsible", () => {
  test("renders a native details whose summary opens it, and v-model follows both ways", async () => {
    render(ShippingCollapsible);
    expect(details()).toBeInstanceOf(HTMLDetailsElement);
    expect(details().classList.contains("shipping")).toBe(true);
    await userEvent.click(trigger());
    await waitFor(() => expect(reported()).toBe("open"));
    expect(details().open).toBe(true);
    for (const part of [details(), trigger(), panel()]) expect(part.dataset.state).toBe("open");
    await userEvent.click(screen.getByRole("button", { name: "Toggle from outside" }));
    await waitFor(() => expect(details().open).toBe(false));
    expect(trigger().dataset.state).toBe("closed");
  });

  test("a disabled collapsible stays closed on a click or Enter, and its summary stays focusable", async () => {
    render(ShippingCollapsible, { props: { disabled: true } });
    expect(trigger().getAttribute("aria-disabled")).toBe("true");
    expect(details().hasAttribute("data-disabled")).toBe(true);
    await userEvent.click(trigger());
    expect(document.activeElement).toBe(trigger());
    await userEvent.keyboard("{Enter}");
    expect(details().open).toBe(false);
    expect(reported()).toBe("closed");
  });

  describe("find in page", () => {
    const page = location.href;
    afterEach(() => history.replaceState(null, "", page));

    // Chromium opens a closed details for a fragment target inside it the way it does for a find in page match, and
    // its `window.find` does not reveal one, so the fragment stands in for the find.
    test("the browser opening the details for text inside it opens the collapsible", async () => {
      render(ShippingCollapsible);
      location.hash = "#returns";
      await waitFor(() => expect(reported()).toBe("open"));
      expect(details().open).toBe(true);
    });
  });

  describe("--joki-collapsible-panel-height", () => {
    /** Three steps, 0, half and full height, and a delay that starts the transition at its middle: the height shows
     * the transition's two ends without timing it. Chromium neither lists nor reports this pseudo-element's
     * transitions, so the computed height is what a test can read. */
    function addHeightTransition(container: HTMLElement): void {
      const style = container.appendChild(document.createElement("style"));
      style.textContent = `
        .shipping::details-content { height: 0; overflow: clip; transition: height 600s steps(3, jump-none) -300s; }
        .shipping[open]::details-content { height: var(--joki-collapsible-panel-height); }`;
    }
    const contentHeight = () => getComputedStyle(details(), "::details-content").height;
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

    test.each([
      ["a click on the summary", () => userEvent.click(trigger())],
      ["v-model:open", () => userEvent.click(screen.getByRole("button", { name: "Toggle from outside" }))],
    ])("holds the closed panel's height as %s opens it, so a height transition runs from 0 to it", async (_, opens) => {
      const { container } = render(ShippingCollapsible);
      addHeightTransition(container);
      const full = panel().getBoundingClientRect().height;
      await opens();
      await waitFor(() => expect(contentHeight()).toBe(`${full / 2}px`));
    });

    test("a panel whose content grew while closed opens towards its new height", async () => {
      const { container } = render(ShippingCollapsible);
      addHeightTransition(container);
      await userEvent.click(screen.getByRole("button", { name: "Add a line" }));
      const full = panel().getBoundingClientRect().height;
      await userEvent.click(trigger());
      await waitFor(() => expect(contentHeight()).toBe(`${full / 2}px`));
    });

    test.each([
      ["a closed", false],
      ["an open", true],
    ])("mounting %s collapsible reads no layout, so it forces no style and layout pass", async (_, initialOpen) => {
      // `getBoundingClientRect` makes the browser compute style and layout at once, while the page hydrates.
      const original = Element.prototype.getBoundingClientRect;
      let reads = 0;
      Element.prototype.getBoundingClientRect = function (this: Element) {
        if (this.classList.contains("shipping-panel")) reads += 1;
        return original.call(this);
      };
      try {
        render(ShippingCollapsible, { props: { initialOpen } });
        await frame();
        await frame();
        expect(reads).toBe(0);
      } finally {
        Element.prototype.getBoundingClientRect = original;
      }
    });

    test("follows the panel when its content grows while open", async () => {
      render(ShippingCollapsible, { props: { initialOpen: true } });
      await waitFor(() => expect(panelHeight()).toBe(`${panel().getBoundingClientRect().height}px`));
      const before = panelHeight();
      await userEvent.click(screen.getByRole("button", { name: "Add a line" }));
      await waitFor(() => expect(panelHeight()).not.toBe(before));
      expect(panelHeight()).toBe(`${panel().getBoundingClientRect().height}px`);
    });
  });

  describe("server rendering", () => {
    test("the server writes an open details, so it shows open before any script runs", async () => {
      const html = await renderToHtml("./fixtures/ShippingCollapsible.vue", { initialOpen: true });
      const parsed = new DOMParser().parseFromString(html, "text/html").querySelector("details");
      expect(parsed?.open).toBe(true);
    });

    test("hydration keeps a details that the page opened before hydration open", async () => {
      const html = await renderToHtml("./fixtures/ShippingCollapsible.vue");
      await hydrate(ShippingCollapsible, {
        html,
        beforeHydrate(container) {
          container.querySelector("details")!.open = true;
        },
      });
      expect(details().open).toBe(true);
      await waitFor(() => expect(reported()).toBe("open"));
      expect(trigger().dataset.state).toBe("open");
    });
  });

  test("passes the disclosure pattern check, left to right and right to left", async () => {
    await checkPatternInBothDirections("disclosure", async (container) => {
      render(ShippingCollapsible, { container });
      return within(container).getByText("Shipping", { selector: "summary" }).parentElement!;
    });
  });
});
