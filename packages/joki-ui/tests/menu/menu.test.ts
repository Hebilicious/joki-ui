import { render, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import JokiMenuTrigger from "../../src/menu/JokiMenuTrigger.vue";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import ActionsMenu from "./fixtures/ActionsMenu.vue";

const button = () => screen.getByRole("button", { name: "Actions" });
const focused = (name: string) =>
  waitFor(() => expect(document.activeElement).toBe(screen.getByRole("menuitem", { name })));

describe("JokiMenu", () => {
  test("ArrowDown moves past an unavailable item, and moving chooses nothing", async () => {
    const view = render(ActionsMenu);
    button().focus();
    await userEvent.keyboard("{ArrowDown}");
    await focused("Rename");
    await userEvent.keyboard("{ArrowDown}");
    await focused("Archive");
    expect(view.emitted("choose")).toBeUndefined();
  });

  test.each([
    { open: "ArrowDown", first: "Rename", next: "Archive" },
    { open: "ArrowUp", first: "Delete", next: "Archive" },
  ])("a key pressed right after $open opens the menu is kept", async ({ open, first, next }) => {
    render(ActionsMenu);
    button().focus();
    await userEvent.keyboard(`{${open}}`);
    await focused(first);
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: open, bubbles: true }));
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: next }));
    // Two frames: the opening focus moved items one frame late and undid the key.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: next }));
  });

  test("the last arrow before rendering wins, and the next opening uses normal focus", async () => {
    render(ActionsMenu);
    button().focus();
    for (const key of ["ArrowDown", "ArrowUp"]) {
      button().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    }
    await focused("Delete");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(button());
    await focused("Rename");
  });

  test("ArrowUp opens on the last item, and Enter runs it", async () => {
    const view = render(ActionsMenu);
    button().focus();
    await userEvent.keyboard("{ArrowUp}");
    await focused("Delete");
    await userEvent.keyboard("{Enter}");
    expect(view.emitted("choose")).toEqual([["delete"]]);
  });

  test("a part rendered outside its root names the root it needs", () => {
    expect(() => render(JokiMenuTrigger)).toThrow("<JokiMenuTrigger> must be used inside <JokiMenu>");
  });

  test("an open menu passes the menu pattern check, left to right and right to left", async () => {
    await checkPatternInBothDirections("menu", async (container) => {
      render(ActionsMenu, { container });
      within(container).getByRole("button", { name: "Actions" }).focus();
      await userEvent.keyboard("{ArrowDown}");
    });
  });
});
