import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import JokiMenuCheckboxItem from "../../src/menu/JokiMenuCheckboxItem.vue";
import JokiMenuRadioGroup from "../../src/menu/JokiMenuRadioGroup.vue";
import JokiMenuRadioItem from "../../src/menu/JokiMenuRadioItem.vue";
import JokiMenuTrigger from "../../src/menu/JokiMenuTrigger.vue";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import ActionsMenu from "./fixtures/ActionsMenu.vue";
import CheckableMenu from "./fixtures/CheckableMenu.vue";

const button = (name = "Actions") => screen.getByRole("button", { name });
const focused = (name: string) =>
  waitFor(() => expect(document.activeElement).toBe(screen.getByRole("menuitem", { name })));
const focusedRole = (role: "menuitem" | "menuitemcheckbox" | "menuitemradio", name: RegExp | string) =>
  waitFor(() => expect(document.activeElement).toBe(screen.getByRole(role, { name })));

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

  test("parts rendered outside their root name the root they need", () => {
    expect(() => render(JokiMenuTrigger)).toThrow("<JokiMenuTrigger> must be used inside <JokiMenu>");
    expect(() => render(JokiMenuCheckboxItem)).toThrow("<JokiMenuCheckboxItem> must be used inside <JokiMenu>");
    expect(() => render(JokiMenuRadioGroup)).toThrow("<JokiMenuRadioGroup> must be used inside <JokiMenu>");
    expect(() => render(JokiMenuRadioItem, { props: { value: "name" } })).toThrow(
      "<JokiMenuRadioItem> must be used inside <JokiMenuRadioGroup>",
    );
  });

  test("an open menu passes the menu pattern check, left to right and right to left", async () => {
    await checkPatternInBothDirections("menu", async (container) => {
      render(ActionsMenu, { container });
      within(container).getByRole("button", { name: "Actions" }).focus();
      await userEvent.keyboard("{ArrowDown}");
    });
  });
});

describe("JokiMenu checkbox items and radio groups", () => {
  test("checkbox items toggle via click, Enter, and Space, update aria-checked and data-state, and keep the menu open", async () => {
    const view = render(CheckableMenu);
    await userEvent.click(button("View"));
    const sidebar = () => screen.getByRole("menuitemcheckbox", { name: /Show sidebar/ });

    expect(sidebar().getAttribute("aria-checked")).toBe("true");
    expect(sidebar().getAttribute("data-state")).toBe("checked");
    expect(sidebar().textContent).toContain("✓");

    await userEvent.click(sidebar());
    expect(sidebar().getAttribute("aria-checked")).toBe("false");
    expect(sidebar().getAttribute("data-state")).toBe("unchecked");
    expect(screen.getByRole("menu", { name: "View" })).toBeTruthy();

    sidebar().focus();
    await userEvent.keyboard(" ");
    expect(sidebar().getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("menu", { name: "View" })).toBeTruthy();

    await userEvent.keyboard("{Enter}");
    expect(sidebar().getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("menu", { name: "View" })).toBeTruthy();
    expect(view.emitted("sidebarChange")).toEqual([[false], [true], [false]]);
  });

  test("controlled checkbox ignores updates the owner rejects, and uncontrolled state persists across close and reopen", async () => {
    const view = render(CheckableMenu, { props: { cancelSidebar: true } });
    await userEvent.click(button("View"));

    const sidebar = screen.getByRole("menuitemcheckbox", { name: /Show sidebar/ });
    await userEvent.click(sidebar);
    expect(sidebar.getAttribute("aria-checked")).toBe("true");
    expect(view.emitted("sidebarChange")).toEqual([[false]]);

    const wrap = screen.getByRole("menuitemcheckbox", { name: "Word wrap" });
    expect(wrap.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(wrap);
    expect(wrap.getAttribute("aria-checked")).toBe("false");

    const compact = screen.getByRole("menuitemradio", { name: "Compact" });
    await userEvent.click(compact);
    expect(compact.getAttribute("aria-checked")).toBe("true");

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu", { name: "View" })).toBeNull();

    await userEvent.click(button("View"));
    expect(screen.getByRole("menuitemcheckbox", { name: "Word wrap" }).getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("menuitemradio", { name: "Compact" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("menuitemradio", { name: "Comfortable" }).getAttribute("aria-checked")).toBe("false");
  });

  test("radio items keep one choice via click, Enter, and Space, stay open by default, and skip duplicate emits", async () => {
    const view = render(CheckableMenu);
    await userEvent.click(button("View"));

    const name = () => screen.getByRole("menuitemradio", { name: /Name/ });
    const date = () => screen.getByRole("menuitemradio", { name: "Date" });

    expect(name().getAttribute("aria-checked")).toBe("true");
    expect(name().getAttribute("data-state")).toBe("checked");
    expect(date().getAttribute("aria-checked")).toBe("false");
    expect(date().getAttribute("data-state")).toBe("unchecked");

    await userEvent.click(name());
    expect(view.emitted("sortChange")).toBeUndefined();

    await userEvent.click(date());
    expect(date().getAttribute("aria-checked")).toBe("true");
    expect(name().getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("menu", { name: "View" })).toBeTruthy();

    name().focus();
    await userEvent.keyboard(" ");
    expect(name().getAttribute("aria-checked")).toBe("true");
    expect(date().getAttribute("aria-checked")).toBe("false");

    date().focus();
    await userEvent.keyboard("{Enter}");
    expect(date().getAttribute("aria-checked")).toBe("true");
    expect(name().getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("menu", { name: "View" })).toBeTruthy();
    expect(view.emitted("sortChange")).toEqual([["date"], ["name"], ["date"]]);
  });

  test("closeOnSelect controls menu dismissal on checkbox, radio, and plain menu items", async () => {
    const view = render(CheckableMenu, { props: { closeOnCheck: true, closeOnRadio: true } });
    await userEvent.click(button("View"));

    await userEvent.click(screen.getByRole("menuitem", { name: "Refresh" }));
    expect(view.emitted("action")).toEqual([["refresh"]]);
    expect(screen.getByRole("menu", { name: "View" })).toBeTruthy();

    await userEvent.click(screen.getByRole("menuitemcheckbox", { name: /Show sidebar/ }));
    expect(screen.queryByRole("menu", { name: "View" })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(button("View")));

    await userEvent.click(button("View"));
    await userEvent.click(screen.getByRole("menuitemradio", { name: /Name/ }));
    expect(screen.queryByRole("menu", { name: "View" })).toBeNull();
    expect(view.emitted("sortChange")).toBeUndefined();
    await waitFor(() => expect(document.activeElement).toBe(button("View")));
  });

  test("disabled checkbox items, radio items, and radio groups do nothing and are skipped by arrows", async () => {
    const view = render(CheckableMenu, { props: { groupDisabled: true } });
    button("View").focus();
    await userEvent.keyboard("{ArrowDown}");
    await focusedRole("menuitem", "Reset");

    const locked = screen.getByRole("menuitemcheckbox", { name: "Lock layout" });
    expect(locked.getAttribute("aria-disabled")).toBe("true");
    locked.click();
    expect(locked.getAttribute("aria-checked")).toBe("true");

    const date = screen.getByRole("menuitemradio", { name: "Date" });
    expect(date.getAttribute("aria-disabled")).toBe("true");
    date.click();
    expect(date.getAttribute("aria-checked")).toBe("false");
    expect(view.emitted("sortChange")).toBeUndefined();

    await userEvent.keyboard("{ArrowDown}");
    await focusedRole("menuitemcheckbox", /Show sidebar/);
    await userEvent.keyboard("{ArrowDown}");
    await focusedRole("menuitemcheckbox", "Word wrap");
    await userEvent.keyboard("{ArrowDown}");
    await focusedRole("menuitemradio", "Comfortable");
  });

  test("arrows, hidden-item skipping, typeahead, and reordered groups follow DOM order across item roles", async () => {
    const view = render(CheckableMenu);
    button("View").focus();
    await userEvent.keyboard("{ArrowDown}");
    await focusedRole("menuitem", "Reset");

    screen.getByRole("menuitemcheckbox", { name: "Word wrap" }).setAttribute("hidden", "");
    await userEvent.keyboard("{ArrowDown}");
    await focusedRole("menuitemcheckbox", /Show sidebar/);
    await userEvent.keyboard("{ArrowDown}");
    await focusedRole("menuitemradio", /Name/);

    await userEvent.keyboard("d");
    await focusedRole("menuitemradio", "Date");

    await view.rerender({ reversed: true });
    const comfortable = screen.getByRole("menuitemradio", { name: "Comfortable" });
    comfortable.focus();
    await userEvent.keyboard("{Home}");
    await focusedRole("menuitemradio", "Comfortable");
    await userEvent.keyboard("{End}");
    await focusedRole("menuitemcheckbox", "Word wrap");
  });

  test("non-button checkbox and radio items (as=div) activate via Space, Enter, and click", async () => {
    render(CheckableMenu, { props: { itemAs: "div", checkableOnly: true } });
    await userEvent.click(button("View"));

    const sidebar = screen.getByRole("menuitemcheckbox", { name: /Show sidebar/ });
    expect(sidebar.tagName).toBe("DIV");
    await waitFor(() => expect(document.activeElement).toBe(sidebar));

    await userEvent.keyboard(" ");
    expect(sidebar.getAttribute("aria-checked")).toBe("false");

    await userEvent.keyboard("{Enter}");
    expect(sidebar.getAttribute("aria-checked")).toBe("true");

    const date = screen.getByRole("menuitemradio", { name: "Date" });
    expect(date.tagName).toBe("DIV");
    date.focus();
    await userEvent.keyboard(" ");
    expect(date.getAttribute("aria-checked")).toBe("true");
  });

  test.each([
    { label: "mixed items", props: {} },
    { label: "checkable-only items", props: { checkableOnly: true } },
  ])("a menu with $label passes the menu pattern check, left to right and right to left", async ({ props }) => {
    await checkPatternInBothDirections("menu", async (container) => {
      render(CheckableMenu, { container, props });
      within(container).getByRole("button", { name: "View" }).focus();
      await userEvent.keyboard("{ArrowDown}");
    });
  });
});

describe("JokiMenu checkbox and radio on the server", () => {
  test("renders open menu checkbox and radio ARIA states in SSR HTML and hydrates without mismatch", async () => {
    const props = { initialOpen: true, initialSidebar: true, initialSort: "date" };
    const html = await renderToHtml("./fixtures/CheckableMenu.vue", props);
    const page = document.createElement("div");
    page.innerHTML = html;

    const sidebar = page.querySelector('[role="menuitemcheckbox"]')!;
    expect(sidebar.getAttribute("aria-checked")).toBe("true");
    expect(sidebar.getAttribute("data-state")).toBe("checked");

    const sortGroup = page.querySelector('[role="group"][aria-label="Sort by"]')!;
    const radios = [...sortGroup.querySelectorAll('[role="menuitemradio"]')];
    expect(radios.map((el) => [el.textContent?.trim(), el.getAttribute("aria-checked"), el.getAttribute("data-state")])).toEqual([
      ["Name", "false", "unchecked"],
      ["Date", "true", "checked"],
      ["Size", "false", "unchecked"],
    ]);

    const { container } = await hydrate(CheckableMenu, { html, props });
    const hydratedSidebar = within(container).getByRole("menuitemcheckbox", { name: /Show sidebar/ });
    expect(hydratedSidebar.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(hydratedSidebar);
    expect(hydratedSidebar.getAttribute("aria-checked")).toBe("false");

    const hydratedName = within(container).getByRole("menuitemradio", { name: /Name/ });
    await userEvent.click(hydratedName);
    expect(hydratedName.getAttribute("aria-checked")).toBe("true");
    expect(within(container).getByRole("menuitemradio", { name: "Date" }).getAttribute("aria-checked")).toBe("false");
  });
});
