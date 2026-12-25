import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";

import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import AppMenubar from "./fixtures/AppMenubar.vue";

const menubar = () => screen.getByRole("menubar", { name: "Application" });
const trigger = (name: string) => within(menubar()).getByRole("menuitem", { name });
const menuNamed = (name: string) => screen.queryByRole("menu", { name });
const expectFocus = (el: Element) => waitFor(() => expect(document.activeElement).toBe(el));

async function tabToBar() {
  screen.getByRole("button", { name: "Before" }).focus();
  await userEvent.tab();
}

describe("JokiMenubar", () => {
  test("renders role menubar, aria-orientation, data-state, and menuitem triggers", () => {
    render(AppMenubar);
    const bar = menubar();
    expect(bar.getAttribute("aria-orientation")).toBe("horizontal");
    expect(bar.dataset.orientation).toBe("horizontal");
    expect(bar.dataset.state).toBe("closed");

    const file = trigger("File");
    expect(file.getAttribute("aria-haspopup")).toBe("menu");
    expect(file.getAttribute("aria-expanded")).toBe("false");
    expect(file.getAttribute("tabindex")).toBe("0");
    expect(trigger("Edit").getAttribute("tabindex")).toBe("-1");
    expect(trigger("Help").getAttribute("aria-disabled")).toBe("true");
  });

  test("is one tab stop on the first trigger and remembers the trigger used last", async () => {
    render(AppMenubar);
    await tabToBar();
    await expectFocus(trigger("File"));

    await userEvent.keyboard("{ArrowRight}");
    await expectFocus(trigger("Edit"));
    expect(trigger("Edit").getAttribute("tabindex")).toBe("0");
    expect(trigger("File").getAttribute("tabindex")).toBe("-1");

    await userEvent.tab();
    await expectFocus(screen.getByRole("button", { name: "After" }));

    await userEvent.tab({ shift: true });
    await expectFocus(trigger("Edit"));
  });

  test("ArrowLeft/Right, Home, End, and typeahead move across closed triggers and wrap when loop is true", async () => {
    render(AppMenubar);
    await tabToBar();
    await expectFocus(trigger("File"));

    await userEvent.keyboard("{ArrowRight}");
    await expectFocus(trigger("Edit"));
    await userEvent.keyboard("{ArrowRight}");
    await expectFocus(trigger("View"));
    await userEvent.keyboard("{ArrowRight}");
    await expectFocus(trigger("Help"));
    await userEvent.keyboard("{ArrowRight}");
    await expectFocus(trigger("File"));

    await userEvent.keyboard("{ArrowLeft}");
    await expectFocus(trigger("Help"));
    await userEvent.keyboard("{Home}");
    await expectFocus(trigger("File"));
    await userEvent.keyboard("{End}");
    await expectFocus(trigger("Help"));

    await userEvent.keyboard("v");
    await expectFocus(trigger("View"));
    expect(screen.queryAllByRole("menu")).toHaveLength(0);
  });

  test("stops at the ends when loop is false", async () => {
    render(AppMenubar, { props: { loop: false } });
    await tabToBar();
    await expectFocus(trigger("File"));

    await userEvent.keyboard("{ArrowLeft}");
    await expectFocus(trigger("File"));
    await userEvent.keyboard("{End}");
    await expectFocus(trigger("Help"));
    await userEvent.keyboard("{ArrowRight}");
    await expectFocus(trigger("Help"));
  });

  test.each([
    { label: "ArrowDown", key: "{ArrowDown}" },
    { label: "Enter", key: "{Enter}" },
    { label: "Space", key: " " },
  ])("$label opens a menu at its first item", async ({ key }) => {
    render(AppMenubar);
    await tabToBar();
    await userEvent.keyboard(key);

    await waitFor(() => expect(menuNamed("File")).not.toBeNull());
    expect(menubar().dataset.state).toBe("open");
    expect(trigger("File").getAttribute("aria-expanded")).toBe("true");
    await expectFocus(screen.getByRole("menuitem", { name: "New Tab" }));
  });

  test("ArrowUp opens a menu at its last item", async () => {
    render(AppMenubar);
    await tabToBar();
    await userEvent.keyboard("{ArrowUp}");

    await waitFor(() => expect(menuNamed("File")).not.toBeNull());
    await expectFocus(screen.getByRole("menuitem", { name: "Print…" }));
  });

  test("moving across open menus opens the next at its first item and closes the previous", async () => {
    render(AppMenubar);
    await tabToBar();
    await userEvent.keyboard("{ArrowDown}");
    await expectFocus(screen.getByRole("menuitem", { name: "New Tab" }));

    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(menuNamed("Edit")).not.toBeNull());
    expect(menuNamed("File")).toBeNull();
    await expectFocus(screen.getByRole("menuitem", { name: "Undo" }));

    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(menuNamed("File")).not.toBeNull());
    expect(menuNamed("Edit")).toBeNull();
    await expectFocus(screen.getByRole("menuitem", { name: "New Tab" }));
  });

  test("moving from an open menu to a disabled trigger closes the menu and focuses the disabled trigger", async () => {
    render(AppMenubar);
    await tabToBar();
    await userEvent.keyboard("{ArrowDown}");
    await expectFocus(screen.getByRole("menuitem", { name: "New Tab" }));

    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(menuNamed("File")).toBeNull());
    expect(screen.queryAllByRole("menu")).toHaveLength(0);
    await expectFocus(trigger("Help"));
    expect(trigger("Help").getAttribute("tabindex")).toBe("0");

    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");
    expect(screen.queryAllByRole("menu")).toHaveLength(0);
  });

  test("Escape closes the open menu and returns focus to its trigger, including after switching", async () => {
    render(AppMenubar);
    await tabToBar();
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowRight}");
    await expectFocus(screen.getByRole("menuitem", { name: "Undo" }));

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(menuNamed("Edit")).toBeNull());
    expect(menubar().dataset.state).toBe("closed");
    expect(trigger("Edit").getAttribute("aria-expanded")).toBe("false");
    await expectFocus(trigger("Edit"));
  });

  test("Tab and Shift+Tab in an open menu close it and move past or before the menubar", async () => {
    render(AppMenubar);
    await tabToBar();
    await userEvent.keyboard("{ArrowDown}");
    await expectFocus(screen.getByRole("menuitem", { name: "New Tab" }));

    await userEvent.tab();
    await waitFor(() => expect(menuNamed("File")).toBeNull());
    await expectFocus(screen.getByRole("button", { name: "After" }));

    await userEvent.tab({ shift: true });
    await expectFocus(trigger("File"));
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowDown}");
    await expectFocus(screen.getByRole("menuitem", { name: "Undo" }));

    await userEvent.tab({ shift: true });
    await waitFor(() => expect(menuNamed("Edit")).toBeNull());
    await expectFocus(screen.getByRole("button", { name: "Before" }));
  });

  test("choosing an item emits select, closes the menu, and focuses its trigger", async () => {
    const view = render(AppMenubar);
    await tabToBar();
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");

    expect(view.emitted("choose")).toEqual([["new-window"]]);
    await waitFor(() => expect(menuNamed("File")).toBeNull());
    await expectFocus(trigger("File"));
  });

  test("hovering while open switches menus and ArrowDown focuses the first item", async () => {
    render(AppMenubar);
    await userEvent.click(trigger("File"));
    await waitFor(() => expect(menuNamed("File")).not.toBeNull());

    await userEvent.hover(trigger("View"));
    await waitFor(() => expect(menuNamed("View")).not.toBeNull());
    expect(menuNamed("File")).toBeNull();

    await userEvent.keyboard("{ArrowDown}");
    await expectFocus(screen.getByRole("menuitem", { name: "Show bookmarks" }));
  });

  test("crossing another trigger inside the aiming triangle keeps the open menu, and resting switches to it", async () => {
    render(AppMenubar);
    await userEvent.click(trigger("File"));
    await waitFor(() => expect(menuNamed("File")).not.toBeNull());

    const fileTrigger = trigger("File");
    const editTrigger = trigger("Edit");
    const fileMenu = menuNamed("File")!;
    const fileRect = fileTrigger.getBoundingClientRect();
    const editRect = editTrigger.getBoundingClientRect();
    const menuRect = fileMenu.getBoundingClientRect();

    fileTrigger.dispatchEvent(
      new PointerEvent("pointerleave", {
        bubbles: false,
        pointerType: "mouse",
        clientX: fileRect.right - 2,
        clientY: fileRect.top + 4,
      }),
    );

    editTrigger.dispatchEvent(
      new PointerEvent("pointerenter", {
        bubbles: false,
        pointerType: "mouse",
        clientX: editRect.left + 4,
        clientY: Math.min(editRect.bottom - 1, menuRect.top - 1),
      }),
    );
    await nextTick();
    expect(menuNamed("File")).not.toBeNull();
    expect(menuNamed("Edit")).toBeNull();

    await waitFor(() => expect(menuNamed("Edit")).not.toBeNull());
    expect(menuNamed("File")).toBeNull();
  });

  test("disabled menubar keeps its tab stop, allows arrow navigation, and opens nothing", async () => {
    render(AppMenubar, { props: { disabled: true } });
    await tabToBar();
    await expectFocus(trigger("File"));
    expect(trigger("File").getAttribute("aria-disabled")).toBe("true");
    expect(menubar().hasAttribute("data-disabled")).toBe(true);

    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");
    expect(screen.queryAllByRole("menu")).toHaveLength(0);

    await userEvent.keyboard("{ArrowRight}");
    await expectFocus(trigger("Edit"));
    await userEvent.click(trigger("Edit"), { force: true });
    expect(screen.queryAllByRole("menu")).toHaveLength(0);
  });

  test("right-to-left swaps ArrowLeft/ArrowRight across closed and open menus and aligns menu to right edge", async () => {
    const rtlContainer = document.body.appendChild(document.createElement("div"));
    rtlContainer.dir = "rtl";
    rtlContainer.style.padding = "40px";
    try {
      const view = render(AppMenubar, { container: rtlContainer });
      const bar = within(rtlContainer).getByRole("menubar", { name: "Application" });
      const fileBtn = within(bar).getByRole("menuitem", { name: "File" });
      const editBtn = within(bar).getByRole("menuitem", { name: "Edit" });

      fileBtn.focus();
      await userEvent.keyboard("{ArrowLeft}");
      await expectFocus(editBtn);
      await userEvent.keyboard("{ArrowRight}");
      await expectFocus(fileBtn);

      await userEvent.keyboard("{ArrowDown}");
      await expectFocus(within(rtlContainer).getByRole("menuitem", { name: "New Tab" }));
      await userEvent.keyboard("{ArrowLeft}");
      await waitFor(() => expect(within(rtlContainer).queryByRole("menu", { name: "Edit" })).not.toBeNull());
      await expectFocus(within(rtlContainer).getByRole("menuitem", { name: "Undo" }));

      const menuRect = within(rtlContainer).getByRole("menu", { name: "Edit" }).getBoundingClientRect();
      const btnRect = editBtn.getBoundingClientRect();
      expect(menuRect.top).toBeGreaterThanOrEqual(btnRect.bottom - 1);
      expect(Math.abs(menuRect.right - btnRect.right)).toBeLessThanOrEqual(2);
      view.unmount();
    } finally {
      rtlContainer.remove();
    }
  });

  test("vertical menubar moves with Up/Down, opens to the side with Right, and closes back with Left", async () => {
    render(AppMenubar, { props: { orientation: "vertical" } });
    expect(menubar().getAttribute("aria-orientation")).toBe("vertical");

    await tabToBar();
    await expectFocus(trigger("File"));
    await userEvent.keyboard("{ArrowDown}");
    await expectFocus(trigger("Edit"));

    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(menuNamed("Edit")).not.toBeNull());
    await expectFocus(screen.getByRole("menuitem", { name: "Undo" }));

    const menuRect = menuNamed("Edit")!.getBoundingClientRect();
    const btnRect = trigger("Edit").getBoundingClientRect();
    expect(menuRect.left).toBeGreaterThanOrEqual(btnRect.right - 1);

    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(menuNamed("Edit")).toBeNull());
    await expectFocus(trigger("Edit"));
  });

  test("SSR renders exactly one tab stop and hydrates without mismatches", async () => {
    const html = await renderToHtml("./fixtures/AppMenubar.vue");
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const stops = [...parsed.querySelectorAll('[role="menubar"] [tabindex="0"]')].map((el) => el.textContent?.trim());
    expect(stops).toEqual(["File"]);

    const disabledFirstHtml = await renderToHtml("./fixtures/AppMenubar.vue", { firstDisabled: true });
    const parsedDisabledFirst = new DOMParser().parseFromString(disabledFirstHtml, "text/html");
    const enabledStops = [...parsedDisabledFirst.querySelectorAll('[role="menubar"] [tabindex="0"]')].map((el) =>
      el.textContent?.trim(),
    );
    expect(enabledStops).toEqual(["Edit"]);

    await hydrate(AppMenubar, { html });
    await tabToBar();
    await expectFocus(trigger("File"));
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(menuNamed("File")).not.toBeNull());
    await expectFocus(screen.getByRole("menuitem", { name: "New Tab" }));
  });

  test("passes the WAI-ARIA menubar pattern check in both directions (horizontal and vertical)", async () => {
    await checkPatternInBothDirections("menubar", async (container) => {
      render(AppMenubar, { container });
    });
    await checkPatternInBothDirections("menubar", async (container) => {
      render(AppMenubar, { container, props: { orientation: "vertical" } });
    });
  });
});
