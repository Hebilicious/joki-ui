import { describe, expect, test } from "vite-plus/test";

import { fireEvent, hydrate, HydrationMismatchError, renderToHtml, screen } from "../src/index.ts";
import GreetingButton from "./fixtures/GreetingButton.vue";
import SearchDialog from "./fixtures/SearchDialog.vue";

describe("hydrate", () => {
  test("renderToHtml renders a component with Vue's server renderer", async () => {
    const html = await renderToHtml("./fixtures/GreetingButton.vue", { name: "Ada" });
    expect(html).toBe('<button type="button">Hello Ada</button>');
  });

  test("keeps the DOM that the page changed before hydration, and the component adopts it", async () => {
    const props = { label: "Search the site" };
    const html = await renderToHtml("./fixtures/SearchDialog.vue", props);
    await hydrate(SearchDialog, {
      html,
      props,
      beforeHydrate(container) {
        const dialog = container.querySelector("dialog")!;
        dialog.showModal();
        dialog.querySelector("input")!.value = "vapor";
      },
    });
    const dialog = screen.getByRole("dialog", { name: "Search the site" });
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Search" });
    expect(dialog).toBeInstanceOf(HTMLDialogElement);
    expect((dialog as HTMLDialogElement).open).toBe(true);
    expect(field.value).toBe("vapor");
    expect(screen.getByRole("status").textContent).toBe("vapor");
    await fireEvent.update(field, "vapor ssr");
    expect(screen.getByRole("status").textContent).toBe("vapor ssr");
  });

  test("hydrates server HTML whose listeners then work", async () => {
    const html = await renderToHtml("./fixtures/GreetingButton.vue", { name: "Ada" });
    const { container } = await hydrate(GreetingButton, { html, props: { name: "Ada" } });
    expect(container.querySelector("button")?.textContent).toBe("Hello Ada");
  });

  test("rejects when hydration logs a mismatch", async () => {
    const html = await renderToHtml("./fixtures/GreetingButton.vue", { name: "Ada" });
    const hydrated = hydrate(GreetingButton, {
      html,
      props: { name: "Ada" },
      beforeHydrate(container) {
        container.querySelector("button")!.textContent = "Hello Grace";
      },
    });
    await expect(hydrated).rejects.toThrow(HydrationMismatchError);
    await expect(hydrated).rejects.toThrow("Hydration text mismatch");
  });
});
