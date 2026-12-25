import { hydrate, render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import JokiSeparator from "../../src/separator/JokiSeparator.vue";
import SeparatorFixture from "./fixtures/SeparatorFixture.vue";

const divider = () => document.querySelector<HTMLElement>(".fixture-separator")!;

describe("JokiSeparator", () => {
  test("announces horizontal orientation by default and is not focusable", () => {
    render(SeparatorFixture);
    const separator = screen.getByRole("separator");
    expect(separator.tagName).toBe("DIV");
    expect(separator.getAttribute("aria-orientation")).toBe("horizontal");
    expect(separator.getAttribute("data-orientation")).toBe("horizontal");
    expect(separator.hasAttribute("tabindex")).toBe(false);
  });

  test("announces vertical orientation and carries data-orientation for styling", () => {
    render(SeparatorFixture, { props: { orientation: "vertical" } });
    const separator = screen.getByRole("separator");
    expect(separator.getAttribute("aria-orientation")).toBe("vertical");
    expect(separator.getAttribute("data-orientation")).toBe("vertical");
    expect(separator.hasAttribute("tabindex")).toBe(false);
  });

  test("falls back to horizontal for an invalid runtime orientation", () => {
    render(JokiSeparator, {
      props: { orientation: "diagonal" as unknown as "horizontal" },
    });
    const separator = screen.getByRole("separator");
    expect(separator.getAttribute("aria-orientation")).toBe("horizontal");
    expect(separator.getAttribute("data-orientation")).toBe("horizontal");
  });

  test("decorative mode sets role=none, omits aria-orientation, and keeps data-orientation", () => {
    render(SeparatorFixture, { props: { orientation: "vertical", decorative: true } });
    expect(screen.queryByRole("separator")).toBeNull();
    const el = divider();
    expect(el.getAttribute("role")).toBe("none");
    expect(el.hasAttribute("aria-orientation")).toBe(false);
    expect(el.getAttribute("data-orientation")).toBe("vertical");
  });

  test("updates orientation and decorative state reactively", async () => {
    render(SeparatorFixture, { props: { showControls: true, showSlot: true } });
    const el = divider();
    expect(el.getAttribute("role")).toBe("separator");
    expect(el.getAttribute("aria-orientation")).toBe("horizontal");
    expect(el.getAttribute("data-orientation")).toBe("horizontal");
    expect(el.textContent?.trim()).toBe("horizontal");

    await userEvent.click(screen.getByRole("button", { name: "Set vertical" }));
    await waitFor(() => expect(el.getAttribute("aria-orientation")).toBe("vertical"));
    expect(el.getAttribute("data-orientation")).toBe("vertical");
    expect(el.textContent?.trim()).toBe("vertical");

    await userEvent.click(screen.getByRole("button", { name: "Toggle decorative" }));
    await waitFor(() => expect(el.getAttribute("role")).toBe("none"));
    expect(el.hasAttribute("aria-orientation")).toBe(false);
    expect(el.getAttribute("data-orientation")).toBe("vertical");

    await userEvent.click(screen.getByRole("button", { name: "Toggle decorative" }));
    await waitFor(() => expect(el.getAttribute("role")).toBe("separator"));
    expect(el.getAttribute("aria-orientation")).toBe("vertical");
  });

  test("supports custom element via `as` and forwards call-site attributes", () => {
    render(SeparatorFixture, { props: { as: "hr", orientation: "vertical", title: "Section break" } });
    const separator = screen.getByRole("separator");
    expect(separator.tagName).toBe("HR");
    expect(separator.classList.contains("fixture-separator")).toBe(true);
    expect(separator.getAttribute("title")).toBe("Section break");
    expect(separator.getAttribute("aria-orientation")).toBe("vertical");
    expect(separator.getAttribute("data-orientation")).toBe("vertical");
  });

  describe("server rendering", () => {
    test("renders horizontal, vertical, and decorative separators to HTML and hydrates cleanly", async () => {
      const horizontalHtml = await renderToHtml("./fixtures/SeparatorFixture.vue", {
        orientation: "horizontal",
      });
      const parsedHorizontal = new DOMParser()
        .parseFromString(horizontalHtml, "text/html")
        .querySelector(".fixture-separator")!;
      expect(parsedHorizontal.getAttribute("role")).toBe("separator");
      expect(parsedHorizontal.getAttribute("aria-orientation")).toBe("horizontal");
      expect(parsedHorizontal.getAttribute("data-orientation")).toBe("horizontal");

      const horizontalView = await hydrate(SeparatorFixture, {
        html: horizontalHtml,
        props: { orientation: "horizontal" },
      });
      expect(screen.getByRole("separator").getAttribute("aria-orientation")).toBe("horizontal");
      horizontalView.unmount();

      const verticalHtml = await renderToHtml("./fixtures/SeparatorFixture.vue", {
        orientation: "vertical",
        as: "hr",
      });
      const parsedVertical = new DOMParser()
        .parseFromString(verticalHtml, "text/html")
        .querySelector(".fixture-separator")!;
      expect(parsedVertical.tagName).toBe("HR");
      expect(parsedVertical.getAttribute("role")).toBe("separator");
      expect(parsedVertical.getAttribute("aria-orientation")).toBe("vertical");
      expect(parsedVertical.getAttribute("data-orientation")).toBe("vertical");

      const verticalView = await hydrate(SeparatorFixture, {
        html: verticalHtml,
        props: { orientation: "vertical", as: "hr" },
      });
      expect(screen.getByRole("separator").tagName).toBe("HR");
      verticalView.unmount();

      const decorativeHtml = await renderToHtml("./fixtures/SeparatorFixture.vue", {
        orientation: "vertical",
        decorative: true,
      });
      const parsedDecorative = new DOMParser()
        .parseFromString(decorativeHtml, "text/html")
        .querySelector(".fixture-separator")!;
      expect(parsedDecorative.getAttribute("role")).toBe("none");
      expect(parsedDecorative.hasAttribute("aria-orientation")).toBe(false);
      expect(parsedDecorative.getAttribute("data-orientation")).toBe("vertical");

      await hydrate(SeparatorFixture, {
        html: decorativeHtml,
        props: { orientation: "vertical", decorative: true },
      });
      expect(screen.queryByRole("separator")).toBeNull();
      expect(divider().getAttribute("role")).toBe("none");
    });
  });
});
