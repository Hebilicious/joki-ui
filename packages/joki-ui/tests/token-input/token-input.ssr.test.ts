import { hydrate, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import TokenInputSsrFixture from "./fixtures/TokenInputSsrFixture.vue";

describe("JokiTokenInput SSR and hydration", () => {
  test("a value with tokens shows in the server markup and hydrates without mismatches", async () => {
    const props = { initialText: "Summarize [@a.ts](file:src/a.ts) please" };
    const html = await renderToHtml("./fixtures/TokenInputSsrFixture.vue", props);

    expect(html).toContain("Summarize");
    expect(html).toContain("data-joki-token-host");
    expect(html).toContain("a.ts");
    expect(html).toContain("please");
    expect(html).toContain('name="prompt"');

    const { container } = await hydrate(TokenInputSsrFixture, { html, props });
    const editor = within(container).getByRole("textbox", { name: "Prompt" });
    expect(editor.textContent).toContain("Summarize");

    await waitFor(() => {
      const tokens = [...container.querySelectorAll("[data-joki-token]")].map((el) => el.textContent?.trim());
      expect(tokens).toEqual(["a.ts ×"]);
    });

    editor.focus();
    const sel = document.getSelection()!;
    sel.selectAllChildren(editor);
    sel.collapseToEnd();
    await userEvent.keyboard(" @b");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Enter}");

    await waitFor(() => {
      expect(container.querySelectorAll("[data-joki-token]")).toHaveLength(2);
    });
  });

  test("text typed before hydration stays, beside the tokens", async () => {
    const props = { initialText: "Summarize [@a.ts](file:src/a.ts)" };
    const html = await renderToHtml("./fixtures/TokenInputSsrFixture.vue", props);

    const { container } = await hydrate(TokenInputSsrFixture, {
      html,
      props,
      async beforeHydrate(root) {
        const editor = within(root).getByRole<HTMLElement>("textbox", { name: "Prompt" });
        editor.focus();
        const sel = document.getSelection()!;
        sel.selectAllChildren(editor);
        sel.collapseToEnd();
        await userEvent.keyboard(" please");
      },
    });

    const editor = within(container).getByRole("textbox", { name: "Prompt" });
    await waitFor(() => {
      const tokens = [...container.querySelectorAll("[data-joki-token]")].map((el) => el.textContent?.trim());
      expect(tokens).toEqual(["a.ts ×"]);
      expect(editor.textContent).toContain("please");
    });

    await userEvent.keyboard(" now");
    await waitFor(() => {
      expect(editor.textContent).toContain("please now");
    });
    const formData = new FormData(container.querySelector("form")!);
    expect(formData.get("prompt")).toBe("Summarize [@a.ts](file:src/a.ts) please now");
  });

  test("clearing a non-empty server-rendered editor before hydration stays empty after hydration", async () => {
    const props = { initialText: "Summarize [@a.ts](file:src/a.ts)" };
    const html = await renderToHtml("./fixtures/TokenInputSsrFixture.vue", props);

    const { container } = await hydrate(TokenInputSsrFixture, {
      html,
      props,
      beforeHydrate(root) {
        const editor = within(root).getByRole<HTMLElement>("textbox", { name: "Prompt" });
        editor.replaceChildren();
      },
    });

    const editor = within(container).getByRole("textbox", { name: "Prompt" });
    await waitFor(() => {
      expect(editor.getAttribute("data-state")).toBe("empty");
      expect(container.querySelectorAll("[data-joki-token]")).toHaveLength(0);
    });
    const formData = new FormData(container.querySelector("form")!);
    expect(formData.get("prompt")).toBe("");
  });
});
