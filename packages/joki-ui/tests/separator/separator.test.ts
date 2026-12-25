import { hydrate, render, renderToHtml, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { describe, expect, test } from "vite-plus/test";
import { ref } from "vue";

import JokiSeparator from "../../src/separator/JokiSeparator.vue";
import type { SeparatorOrientation } from "../../src/separator/separator.js";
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
      props: { orientation: "diagonal" as unknown as SeparatorOrientation },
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
    const orientation = ref<SeparatorOrientation>("horizontal");
    const decorative = ref(false);
    render(
      withProps(SeparatorFixture, () => ({
        orientation: orientation.value,
        decorative: decorative.value,
        showSlot: true,
      })),
    );
    const el = divider();
    expect(el.getAttribute("role")).toBe("separator");
    expect(el.getAttribute("aria-orientation")).toBe("horizontal");
    expect(el.getAttribute("data-orientation")).toBe("horizontal");
    expect(el.textContent?.trim()).toBe("horizontal");

    orientation.value = "vertical";
    await waitFor(() => expect(el.getAttribute("aria-orientation")).toBe("vertical"));
    expect(el.getAttribute("data-orientation")).toBe("vertical");
    expect(el.textContent?.trim()).toBe("vertical");

    decorative.value = true;
    await waitFor(() => expect(el.getAttribute("role")).toBe("none"));
    expect(el.hasAttribute("aria-orientation")).toBe(false);
    expect(el.getAttribute("data-orientation")).toBe("vertical");

    decorative.value = false;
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
    test.each([
      {
        name: "horizontal",
        props: { orientation: "horizontal" as const },
        tagName: "DIV",
        role: "separator",
        ariaOrientation: "horizontal",
        dataOrientation: "horizontal",
      },
      {
        name: "vertical hr",
        props: { orientation: "vertical" as const, as: "hr" },
        tagName: "HR",
        role: "separator",
        ariaOrientation: "vertical",
        dataOrientation: "vertical",
      },
      {
        name: "decorative",
        props: { orientation: "vertical" as const, decorative: true },
        tagName: "DIV",
        role: "none",
        ariaOrientation: null,
        dataOrientation: "vertical",
      },
    ])("renders $name separator to HTML and hydrates cleanly", async ({
      props,
      tagName,
      role,
      ariaOrientation,
      dataOrientation,
    }) => {
      const html = await renderToHtml("./fixtures/SeparatorFixture.vue", props);
      const parsed = new DOMParser().parseFromString(html, "text/html").querySelector(".fixture-separator")!;
      expect(parsed.tagName).toBe(tagName);
      expect(parsed.getAttribute("role")).toBe(role);
      expect(parsed.getAttribute("aria-orientation")).toBe(ariaOrientation);
      expect(parsed.getAttribute("data-orientation")).toBe(dataOrientation);

      await hydrate(SeparatorFixture, { html, props });
      const el = divider();
      expect(el.tagName).toBe(tagName);
      expect(el.getAttribute("role")).toBe(role);
      expect(el.getAttribute("aria-orientation")).toBe(ariaOrientation);
      expect(el.getAttribute("data-orientation")).toBe(dataOrientation);
      if (role === "none") expect(screen.queryByRole("separator")).toBeNull();
    });
  });
});
