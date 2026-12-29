import { hydrate, render, renderToHtml, screen, waitFor, within, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import type { MenuActionContext } from "../../src/index.ts";
import JokiMenuCheckboxItem from "../../src/menu/JokiMenuCheckboxItem.vue";
import JokiMenuRadioGroup from "../../src/menu/JokiMenuRadioGroup.vue";
import JokiMenuRadioItem from "../../src/menu/JokiMenuRadioItem.vue";
import JokiMenuTrigger from "../../src/menu/JokiMenuTrigger.vue";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import ActionMenu from "./fixtures/ActionMenu.vue";
import ActionMenubar from "./fixtures/ActionMenubar.vue";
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
    const view = render(CheckableMenu, { props: { closeOnSelect: true } });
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

    screen.getByRole("menuitemcheckbox", { name: "Word wrap" }).setAttribute("hidden", "");
    await userEvent.keyboard("{ArrowUp}");
    await focusedRole("menuitemcheckbox", /Show sidebar/);

    const menu = screen.getByRole("menu", { name: "View" });
    menu.prepend(within(menu).getByRole("group", { name: "Density" }));
    await userEvent.keyboard("{Home}");
    await focusedRole("menuitemradio", "Comfortable");
  });

  test("non-button checkbox and radio items (as=div) activate via Space, Enter, and click", async () => {
    render(CheckableMenu, { props: { itemAs: "div" } });
    await userEvent.click(button("View"));

    const reset = screen.getByRole("menuitem", { name: "Reset" });
    expect(reset.tagName).toBe("DIV");
    await waitFor(() => expect(document.activeElement).toBe(reset));

    const sidebar = screen.getByRole("menuitemcheckbox", { name: /Show sidebar/ });
    expect(sidebar.tagName).toBe("DIV");
    sidebar.focus();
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

  test("a menu with checkbox items and radio groups passes the menu pattern check, left to right and right to left", async () => {
    await checkPatternInBothDirections("menu", async (container) => {
      render(CheckableMenu, { container });
      within(container).getByRole("button", { name: "View" }).focus();
      await userEvent.keyboard("{ArrowDown}");
    });
  });
});

describe("JokiMenu checkbox and radio on the server", () => {
  test("renders open menu checkbox and radio ARIA states in SSR HTML and hydrates without mismatch", async () => {
    const props = { initialOpen: true, initialSort: "date" };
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

interface Deferred {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (reason?: unknown) => void;
}

function createDeferred(): Deferred {
  let resolve!: () => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("JokiMenu @action handler", () => {
  test("passes the chosen item value and an active AbortSignal to @action while preserving @select", async () => {
    const calls: Array<{ readonly value: string; readonly abortedAtStart: boolean; readonly signal: AbortSignal }> = [];
    const view = render(ActionMenu, {
      props: {
        handler: (value: string, { signal }: MenuActionContext) => {
          calls.push({ value, abortedAtStart: signal.aborted, signal });
        },
      },
    });

    await userEvent.click(button());
    await userEvent.click(screen.getByRole("menuitem", { name: /Rename/ }));
    expect(calls.map((c) => [c.value, c.abortedAtStart, c.signal.aborted])).toEqual([["rename", false, false]]);
    expect(view.emitted("select")).toEqual([["rename"]]);
    expect(screen.queryByRole("menu", { name: "Actions" })).toBeNull();

    await userEvent.click(button());
    await userEvent.click(screen.getByRole("menuitem", { name: "Empty value" }));
    expect(calls.map((c) => c.value)).toEqual(["rename", ""]);
    expect(screen.queryByRole("menu", { name: "Actions" })).toBeNull();

    await userEvent.click(button());
    await userEvent.click(screen.getByRole("menuitem", { name: "Plain select" }));
    expect(calls.map((c) => c.value)).toEqual(["rename", ""]);
    expect(view.emitted("select")).toEqual([["rename"], ["plain"]]);
    expect(screen.queryByRole("menu", { name: "Actions" })).toBeNull();
  });

  test("keeps an item pending while a returned Promise runs, ignores repeated presses, and closes on resolve without aborting", async () => {
    let pending: Deferred | null = null;
    const signals: AbortSignal[] = [];
    const calls: string[] = [];

    const view = render(ActionMenu, {
      props: {
        handler: (value: string, { signal }: MenuActionContext) => {
          calls.push(value);
          signals.push(signal);
          pending = createDeferred();
          return pending.promise;
        },
      },
    });

    await userEvent.click(button());
    const archive = screen.getByRole("menuitem", { name: /Archive/ });
    const rename = screen.getByRole("menuitem", { name: /Rename/ });

    expect(archive.hasAttribute("data-pending")).toBe(false);
    expect(archive.hasAttribute("aria-busy")).toBe(false);
    expect(archive.hasAttribute("aria-disabled")).toBe(false);

    archive.click();
    archive.click();
    await nextTick();

    expect(calls).toEqual(["archive"]);
    expect(view.emitted("select")).toEqual([["archive"]]);
    expect(screen.getByRole("menu", { name: "Actions" })).toBeTruthy();
    expect(archive.getAttribute("data-pending")).toBe("");
    expect(archive.getAttribute("aria-busy")).toBe("true");
    expect(archive.getAttribute("aria-disabled")).toBe("true");
    expect(archive.hasAttribute("data-disabled")).toBe(false);
    expect(archive.hasAttribute("data-error")).toBe(false);
    expect(screen.getByTestId("pending-archive").textContent).toBe("true");
    expect(screen.getByTestId("error-archive").textContent).toBe("");
    expect(rename.hasAttribute("data-pending")).toBe(false);
    expect(rename.hasAttribute("aria-busy")).toBe(false);

    archive.focus();
    await userEvent.click(archive, { force: true });
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(calls).toEqual(["archive"]);
    expect(view.emitted("select")).toEqual([["archive"]]);
    expect(signals[0]!.aborted).toBe(false);

    pending!.resolve();
    await waitFor(() => expect(screen.queryByRole("menu", { name: "Actions" })).toBeNull());
    expect(signals[0]!.aborted).toBe(false);
    await waitFor(() => expect(document.activeElement).toBe(button()));
  });

  test("honors closeOnSelect=false after an async action resolves and works on non-button items", async () => {
    let pending: Deferred | null = null;
    render(ActionMenu, {
      props: {
        itemAs: "div",
        stayOpenOnArchive: true,
        handler: () => {
          pending = createDeferred();
          return pending.promise;
        },
      },
    });

    await userEvent.click(button());
    const archive = screen.getByRole("menuitem", { name: /Archive/ });
    expect(archive.tagName).toBe("DIV");
    archive.focus();
    await userEvent.keyboard(" ");

    expect(archive.getAttribute("data-pending")).toBe("");
    expect(archive.getAttribute("aria-busy")).toBe("true");

    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");

    pending!.resolve();
    await waitFor(() => expect(archive.hasAttribute("data-pending")).toBe(false));
    expect(archive.hasAttribute("aria-busy")).toBe(false);
    expect(archive.hasAttribute("aria-disabled")).toBe(false);
    expect(screen.getByRole("menu", { name: "Actions" })).toBeTruthy();
  });

  test("leaves the menu open with error state on rejection or sync throw, and clears error on retry or close", async () => {
    let attempt = 0;
    let pending: Deferred | null = null;
    const signals: AbortSignal[] = [];

    render(ActionMenu, {
      props: {
        handler: (value: string, { signal }: MenuActionContext) => {
          signals.push(signal);
          if (value === "delete") {
            throw { tag: "SyncDenied" };
          }
          attempt += 1;
          pending = createDeferred();
          return pending.promise;
        },
      },
    });

    await userEvent.click(button());
    const archive = screen.getByRole("menuitem", { name: /Archive/ });
    const del = screen.getByRole("menuitem", { name: /Delete/ });

    await userEvent.click(archive);
    expect(archive.getAttribute("data-pending")).toBe("");

    pending!.reject(new Error("Archive failed"));
    await waitFor(() => expect(archive.hasAttribute("data-pending")).toBe(false));

    expect(screen.getByRole("menu", { name: "Actions" })).toBeTruthy();
    expect(archive.hasAttribute("aria-busy")).toBe(false);
    expect(archive.hasAttribute("aria-disabled")).toBe(false);
    expect(archive.getAttribute("data-error")).toBe("");
    expect(screen.getByTestId("pending-archive").textContent).toBe("false");
    expect(screen.getByTestId("error-archive").textContent).toBe("Archive failed");
    expect(signals[0]!.aborted).toBe(false);

    await userEvent.click(del);
    expect(screen.getByRole("menu", { name: "Actions" })).toBeTruthy();
    expect(del.getAttribute("data-error")).toBe("");
    expect(screen.getByTestId("pending-delete").textContent).toBe("false");
    expect(screen.getByTestId("error-delete").textContent).toBe("SyncDenied");

    await userEvent.click(archive);
    expect(attempt).toBe(2);
    expect(archive.hasAttribute("data-error")).toBe(false);
    expect(archive.getAttribute("data-pending")).toBe("");
    expect(screen.getByTestId("pending-archive").textContent).toBe("true");
    expect(screen.getByTestId("error-archive").textContent).toBe("");
    expect(signals.at(-1)!.aborted).toBe(false);

    pending!.resolve();
    await waitFor(() => expect(screen.queryByRole("menu", { name: "Actions" })).toBeNull());

    await userEvent.click(button());
    const reopenedDelete = screen.getByRole("menuitem", { name: /Delete/ });
    expect(reopenedDelete.hasAttribute("data-error")).toBe(false);
    expect(screen.getByTestId("pending-delete").textContent).toBe("false");
    expect(screen.getByTestId("error-delete").textContent).toBe("");
  });

  test("aborts the signal on unmount while pending and ignores late settlement", async () => {
    const open = shallowRef(false);
    let pending: Deferred | null = null;
    let capturedSignal: AbortSignal | null = null;
    let abortEvents = 0;

    const view = render(
      withProps(ActionMenu, () => ({
        open: open.value,
        "onUpdate:open": (next: boolean) => {
          open.value = next;
        },
        handler: (_value: string, { signal }: MenuActionContext) => {
          capturedSignal = signal;
          signal.addEventListener("abort", () => {
            abortEvents += 1;
          });
          pending = createDeferred();
          return pending.promise;
        },
      })),
    );

    await userEvent.click(button());
    const archive = screen.getByRole("menuitem", { name: /Archive/ });
    await userEvent.click(archive);
    expect(archive.getAttribute("data-pending")).toBe("");
    expect(capturedSignal!.aborted).toBe(false);

    view.unmount();
    expect(capturedSignal!.aborted).toBe(true);
    expect(abortEvents).toBe(1);

    pending!.resolve();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await nextTick();
    expect(open.value).toBe(true);
  });

  test("aborts the signal when the menu closes while pending and suppresses late settlement across reopen", async () => {
    const open = shallowRef(false);
    const pendingRuns: Deferred[] = [];
    const signals: AbortSignal[] = [];

    render(
      withProps(ActionMenu, () => ({
        open: open.value,
        "onUpdate:open": (next: boolean) => {
          open.value = next;
        },
        handler: (_value: string, { signal }: MenuActionContext) => {
          signals.push(signal);
          const deferred = createDeferred();
          pendingRuns.push(deferred);
          return deferred.promise;
        },
      })),
    );

    await userEvent.click(button());
    await userEvent.click(screen.getByRole("menuitem", { name: /Archive/ }));
    expect(signals[0]!.aborted).toBe(false);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu", { name: "Actions" })).toBeNull());
    expect(signals[0]!.aborted).toBe(true);

    await userEvent.click(button());
    pendingRuns[0]!.resolve();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await nextTick();
    expect(screen.getByRole("menu", { name: "Actions" })).toBeTruthy();

    await userEvent.click(screen.getByRole("menuitem", { name: /Archive/ }));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu", { name: "Actions" })).toBeNull());
    expect(signals[1]!.aborted).toBe(true);

    await userEvent.click(button());
    pendingRuns[1]!.reject(new Error("late failure"));
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await nextTick();
    expect(screen.getByRole("menu", { name: "Actions" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /Archive/ }).hasAttribute("data-error")).toBe(false);
    expect(screen.getByTestId("error-archive").textContent).toBe("");
  });

  test("aborts a pending menu action when switching menus in a JokiMenubar", async () => {
    let fileSignal: AbortSignal | null = null;
    render(ActionMenubar, {
      props: {
        handler: (_value: string, { signal }: MenuActionContext) => {
          fileSignal = signal;
          return new Promise<void>(() => {});
        },
      },
    });

    await userEvent.click(screen.getByRole("menuitem", { name: "File" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Save" }));
    expect(screen.getByRole("menuitem", { name: "Save" }).getAttribute("data-pending")).toBe("");
    expect(fileSignal!.aborted).toBe(false);

    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(screen.getByRole("menu", { name: "Edit" })).toBeTruthy());
    expect(fileSignal!.aborted).toBe(true);
  });

  test("hydrates an ActionMenu rendered on the server without mismatch and runs async @action", async () => {
    const props = { open: true, deferArchive: true };
    const html = await renderToHtml("./fixtures/ActionMenu.vue", props);
    const page = document.createElement("div");
    page.innerHTML = html;

    const ssrArchive = [...page.querySelectorAll('[role="menuitem"]')].find((el) =>
      el.textContent?.includes("Archive"),
    )!;
    expect(ssrArchive.hasAttribute("data-pending")).toBe(false);
    expect(ssrArchive.hasAttribute("data-error")).toBe(false);
    expect(ssrArchive.hasAttribute("aria-busy")).toBe(false);

    const { container } = await hydrate(ActionMenu, { html, props });

    const archive = within(container).getByRole("menuitem", { name: /Archive/ });
    await userEvent.click(archive);
    expect(archive.getAttribute("data-pending")).toBe("");
    expect(archive.getAttribute("aria-busy")).toBe("true");
    within(container).getByRole("button", { name: "Finish archive" }).click();
    await waitFor(() => expect(within(container).queryByRole("menu", { name: "Actions" })).toBeNull());
    expect(within(container).getByTestId("archive-aborted").textContent).toBe("false");
  });
});
