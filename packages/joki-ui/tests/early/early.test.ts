import { hydrate, renderToHtml, screen, waitFor, within, withModel } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import { openDialogOnInput, selectTab, selectTabsOnInput } from "../../src/early/index.ts";
import ProfileDialog from "../dialog/fixtures/ProfileDialog.vue";
import InstallTabs from "../tabs/fixtures/InstallTabs.vue";

/* Each test file runs in a page of its own, so the listeners these functions add to the document last for this file
   only. */

describe("openDialogOnInput", () => {
  test("opens the server-rendered dialog on its trigger before hydration; JokiDialog adopts it with the typed text, and the shortcut still opens it after hydration", async () => {
    const opened: HTMLDialogElement[] = [];
    const install = (onOpen: (dialog: HTMLDialogElement) => void) =>
      openDialogOnInput({
        control: 'button[aria-haspopup="dialog"]',
        dialog: "dialog",
        shortcut: (event) => event.ctrlKey && event.key === "k",
        onOpen,
      });
    const cleanup = install((dialog) => {
      opened.push(dialog);
      dialog.querySelector("input")?.focus();
    });
    // Installed once per document: a second call for the same dialog adds no listeners.
    install(() => {
      throw new Error("The second call installed listeners");
    });

    const html = await renderToHtml("../dialog/fixtures/ProfileDialog.vue", { open: false });
    try {
      await hydrate(withModel(ProfileDialog, { open: false }, "open"), {
        html,
        async beforeHydrate(container) {
          await userEvent.click(within(container).getByRole("button", { name: "Edit profile" }));
          await userEvent.keyboard("vapor");
        },
      });
      const openState = () => screen.getByTestId("open-state").textContent;
      const dialog = screen.getByRole<HTMLDialogElement>("dialog", { name: "Profile settings" });
      const field = within(dialog).getByRole<HTMLInputElement>("textbox", { name: "Display name" });
      expect(opened).toEqual([dialog]);
      await waitFor(() => expect(openState()).toBe("open"));
      expect(document.activeElement).toBe(field);
      expect(field.value).toBe("vapor");

      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(openState()).toBe("closed"));
      // After hydration the script opens the dialog without JokiDialog, and v-model:open follows, so Escape closes it.
      await userEvent.keyboard("{Control>}k{/Control}");
      await waitFor(() => expect(openState()).toBe("open"));
      expect(dialog.open).toBe(true);
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(openState()).toBe("closed"));
      expect(dialog.open).toBe(false);

      // The hydrated trigger opens the dialog before the click reaches the script's listener on the document, which then
      // finds it open and leaves it to JokiDialog; Escape returns focus to the trigger.
      const trigger = screen.getByRole("button", { name: "Edit profile" });
      await userEvent.click(trigger);
      await waitFor(() => expect(openState()).toBe("open"));
      expect(document.activeElement).toBe(field);
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(openState()).toBe("closed"));
      expect(document.activeElement).toBe(trigger);
      expect(opened).toHaveLength(2); // The click before hydration and the shortcut.
    } finally {
      cleanup();
    }
  });

  test("cleanup disposer removes click and shortcut listeners and allows reinstalling", async () => {
    const html = await renderToHtml("../dialog/fixtures/ProfileDialog.vue", { open: false });
    const page = document.createElement("div");
    page.innerHTML = html;
    document.body.append(page);

    const opened: string[] = [];
    const cleanup = openDialogOnInput({
      control: 'button[aria-haspopup="dialog"]',
      dialog: "dialog",
      shortcut: (event) => event.ctrlKey && event.key === "k",
      onOpen: () => opened.push("first"),
    });

    try {
      const dialog = page.querySelector<HTMLDialogElement>("dialog")!;
      cleanup();
      await userEvent.click(within(page).getByRole("button", { name: "Edit profile" }));
      await userEvent.keyboard("{Control>}k{/Control}");
      expect(dialog.open).toBe(false);
      expect(opened).toEqual([]);

      const reinstallCleanup = openDialogOnInput({
        control: 'button[aria-haspopup="dialog"]',
        dialog: "dialog",
        shortcut: (event) => event.ctrlKey && event.key === "k",
        onOpen: () => opened.push("second"),
      });
      try {
        await userEvent.keyboard("{Control>}k{/Control}");
        expect(dialog.open).toBe(true);
        expect(opened).toEqual(["second"]);
        dialog.close();
      } finally {
        reinstallCleanup();
      }
    } finally {
      cleanup();
      page.remove();
    }
  });
});

/** Every attribute of the tabs and the panels, in page order, without the attributes' order. */
function tabsAndPanels(page: ParentNode) {
  return [...page.querySelectorAll('[role="tab"], [role="tabpanel"]')].map((element) =>
    Object.fromEntries([...element.attributes].map((attribute) => [attribute.name, attribute.value])),
  );
}

describe("selectTabsOnInput", () => {
  test.each([
    { name: "automatic", as: "button", hiddenUntilFound: false, activation: "automatic" },
    { name: "linked", as: "a", hiddenUntilFound: true, activation: "automatic" },
    { name: "manual", as: "button", hiddenUntilFound: false, activation: "manual" },
    { name: "manual-div", as: "div", hiddenUntilFound: false, activation: "manual" },
  ] as const)(
    "$name: the arrows and a click select tabs before hydration as JokiTabs renders them, and JokiTabs adopts the last one",
    async ({ name, activation, ...props }) => {
      const chosen: string[] = [];
      const html = await renderToHtml("../tabs/fixtures/InstallTabs.vue", props);
      const expected = document.createElement("div");
      expected.innerHTML = await renderToHtml("../tabs/fixtures/InstallTabs.vue", { ...props, initial: "bun" });
      const before = location.href;

      const { container } = await hydrate(InstallTabs, {
        html,
        props,
        async beforeHydrate(page) {
          page.classList.add(name);
          selectTabsOnInput({ list: `.${name} [role="tablist"]`, activation, onSelect: (_, value) => chosen.push(value) });
          within(page).getByRole("tab", { name: "npm" }).focus();
          // ArrowRight skips the disabled pnpm.
          await userEvent.keyboard("{ArrowRight}");
          expect(document.activeElement).toBe(within(page).getByRole("tab", { name: "yarn" }));
          if (activation === "manual") await userEvent.keyboard("{Enter}");
          await userEvent.click(within(page).getByRole("tab", { name: "bun" }));
          // The page now holds what the server renders with bun selected.
          expect(tabsAndPanels(page)).toEqual(tabsAndPanels(expected));
        },
      });
      expect(chosen).toEqual(["yarn", "bun"]);
      expect(location.href).toBe(before);
      await waitFor(() => expect(container.querySelector("output")?.textContent).toBe("bun"));
      expect(container.querySelector('[role="tabpanel"]:not([hidden])')?.textContent).toBe("bun add joki-ui");
    },
  );

  test("ignores JokiCarouselIndicatorGroup and non-Joki tablists while handling JokiTabs, and tears down on cleanup", async () => {
    const chosen: string[] = [];
    const html = await renderToHtml("./fixtures/TabsWithCarousel.vue");
    const page = document.createElement("div");
    page.innerHTML = html;
    document.body.append(page);

    const cleanup = selectTabsOnInput({ onSelect: (_, value) => chosen.push(value) });
    try {
      const jokiList = within(page).getByRole("tablist", { name: "Package managers" });
      expect(jokiList.hasAttribute("data-joki-tabs")).toBe(true);
      within(jokiList).getByRole("tab", { name: "npm" }).focus();
      await userEvent.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(within(jokiList).getByRole("tab", { name: "pnpm" }));
      expect(chosen).toEqual(["pnpm"]);

      for (const [listName, tabName] of [
        ["Slide indicators", "Go to slide 1"],
        ["External tabs", "External 1"],
      ] as const) {
        const otherList = within(page).getByRole("tablist", { name: listName });
        expect(otherList.hasAttribute("data-joki-tabs")).toBe(false);
        const firstTab = within(otherList).getByRole("tab", { name: tabName });
        let defaultPrevented = false;
        const observeKey = (event: KeyboardEvent) => {
          defaultPrevented = event.defaultPrevented;
        };
        document.addEventListener("keydown", observeKey);
        firstTab.focus();
        await userEvent.keyboard("{ArrowRight}");
        document.removeEventListener("keydown", observeKey);
        expect(document.activeElement).toBe(firstTab);
        expect(defaultPrevented).toBe(false);
      }
      expect(chosen).toEqual(["pnpm"]);

      cleanup();
      await userEvent.click(within(jokiList).getByRole("tab", { name: "npm" }));
      expect(chosen).toEqual(["pnpm"]);
    } finally {
      cleanup();
      page.remove();
    }
  });

  test("selectTab preserves each panel's own hiddenUntilFound policy across switches", async () => {
    const panelHiddenUntilFound = { npm: false, pnpm: false, yarn: true, bun: false };
    const html = await renderToHtml("../tabs/fixtures/InstallTabs.vue", {
      hiddenUntilFound: false,
      panelHiddenUntilFound,
    });
    const expectedYarn = document.createElement("div");
    expectedYarn.innerHTML = await renderToHtml("../tabs/fixtures/InstallTabs.vue", {
      initial: "yarn",
      hiddenUntilFound: false,
      panelHiddenUntilFound,
    });

    const page = document.createElement("div");
    page.innerHTML = html;
    document.body.append(page);
    try {
      const list = within(page).getByRole<HTMLElement>("tablist");
      const npmPanel = document.getElementById(within(list).getByRole("tab", { name: "npm" }).getAttribute("aria-controls")!)!;
      const yarnPanel = document.getElementById(within(list).getByRole("tab", { name: "yarn" }).getAttribute("aria-controls")!)!;
      expect(npmPanel.getAttribute("hidden")).toBeNull();
      expect(yarnPanel.getAttribute("hidden")).toBe("until-found");

      expect(selectTab(list, "yarn")).toBe(true);
      expect(npmPanel.getAttribute("hidden")).toBe("");
      expect(yarnPanel.getAttribute("hidden")).toBeNull();
      expect(tabsAndPanels(page)).toEqual(tabsAndPanels(expectedYarn));

      expect(selectTab(list, "npm")).toBe(true);
      expect(npmPanel.getAttribute("hidden")).toBeNull();
      expect(yarnPanel.getAttribute("hidden")).toBe("until-found");
    } finally {
      page.remove();
    }
  });
});
