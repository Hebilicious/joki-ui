import { hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import { selectTab } from "../../src/early/index.ts";
import { idPart } from "../../src/shared/id-part.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import InstallTabs from "./fixtures/InstallTabs.vue";

const tab = (name: string) => screen.getByRole("tab", { name });
const selectedTab = () => screen.getByRole("tab", { selected: true });
const shownPanel = () => screen.getByRole("tabpanel");
const panels = (container: ParentNode) => [...container.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
const focused = (name: string) => waitFor(() => expect(document.activeElement).toBe(tab(name)));

describe("JokiTabs", () => {
  test("arrow keys skip the disabled tab and select the tab they focus, which v-model reports", async () => {
    const view = render(InstallTabs);
    expect(selectedTab()).toBe(tab("npm"));
    await userEvent.click(tab("npm"));
    await userEvent.keyboard("{ArrowRight}");
    await focused("yarn");
    expect(selectedTab()).toBe(tab("yarn"));
    expect(shownPanel().textContent).toBe("yarn add joki-ui");
    await userEvent.keyboard("{End}");
    await focused("bun");
    await userEvent.keyboard("{Home}");
    await focused("npm");
    expect(view.emitted("change")).toEqual([["yarn"], ["bun"], ["npm"]]);
  });

  test("a click on a disabled tab selects nothing", async () => {
    const view = render(InstallTabs);
    // Playwright waits for an aria-disabled element to become enabled; a person can still click it.
    await userEvent.click(tab("pnpm"), { force: true });
    expect(selectedTab()).toBe(tab("npm"));
    expect(view.emitted("change")).toBeUndefined();
  });

  test.each([
    { loop: true, after: "npm" },
    { loop: false, after: "bun" },
  ])("with loop $loop, ArrowRight on the last tab moves to $after", async ({ loop, after }) => {
    render(InstallTabs, { props: { initial: "bun", loop } });
    tab("bun").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused(after);
    expect(selectedTab()).toBe(tab(after));
  });

  test("with manual activation, arrow keys move focus only, Enter selects, and Tab leaves the list from the focused tab", async () => {
    const view = render(InstallTabs, { props: { activation: "manual" } });
    tab("npm").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused("yarn");
    expect(selectedTab()).toBe(tab("npm"));
    await userEvent.keyboard("{ArrowRight}");
    await focused("bun");
    await userEvent.keyboard("{Enter}");
    expect(selectedTab()).toBe(tab("bun"));
    await userEvent.keyboard("{ArrowLeft}");
    await focused("yarn");
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(shownPanel());
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await focused("bun");
    expect(view.emitted("change")).toEqual([["bun"]]);
  });

  test("a vertical list reports its orientation and leaves ArrowLeft and ArrowRight alone", async () => {
    render(InstallTabs, { props: { orientation: "vertical" } });
    expect(screen.getByRole("tablist").getAttribute("aria-orientation")).toBe("vertical");
    tab("npm").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(tab("npm"));
    await userEvent.keyboard("{ArrowDown}");
    await focused("yarn");
  });

  test("manual tabs rendered as div activate on Enter and Space", async () => {
    const view = render(InstallTabs, { props: { activation: "manual", as: "div" } });
    expect(tab("npm").tagName).toBe("DIV");
    tab("npm").focus();
    await userEvent.keyboard("{ArrowRight}");
    await focused("yarn");
    expect(selectedTab()).toBe(tab("npm"));
    await userEvent.keyboard("{Enter}");
    expect(selectedTab()).toBe(tab("yarn"));
    await userEvent.keyboard("{ArrowRight}");
    await focused("bun");
    await userEvent.keyboard(" ");
    expect(selectedTab()).toBe(tab("bun"));
    expect(view.emitted("change")).toEqual([["yarn"], ["bun"]]);
  });

  test("a tab rendered as a link points at its panel, and a click selects it without following the link", async () => {
    render(InstallTabs, { props: { as: "a" } });
    const before = location.href;
    expect(tab("yarn").tagName).toBe("A");
    expect(tab("yarn").getAttribute("href")).toBe(`#${tab("yarn").getAttribute("aria-controls")}`);
    await userEvent.click(tab("yarn"));
    expect(selectedTab()).toBe(tab("yarn"));
    expect(location.href).toBe(before);
  });

  test("with hiddenUntilFound, a find-in-page match in a hidden panel selects its tab", async () => {
    const view = render(InstallTabs, { props: { hiddenUntilFound: true } });
    const bun = panels(view.container).at(-1)!;
    expect(bun.getAttribute("hidden")).toBe("until-found");
    // What the browser does when find in page matches: it shows the panel, then fires beforematch on it.
    bun.removeAttribute("hidden");
    bun.dispatchEvent(new Event("beforematch"));
    await waitFor(() => expect(selectedTab()).toBe(tab("bun")));
    expect(panels(view.container)[0]!.getAttribute("hidden")).toBe("until-found");
    expect(view.emitted("change")).toEqual([["bun"]]);
  });

  test.each([
    { orientation: "horizontal", activation: "automatic" },
    { orientation: "vertical", activation: "manual" },
  ] as const)("$orientation tabs with $activation activation pass the tabs pattern check, in both directions", async (props) => {
    await checkPatternInBothDirections("tabs", async (container) => {
      render(InstallTabs, { container, props });
    });
  });
});

describe("JokiTabs on the server", () => {
  test("every panel is in the server HTML, and the ones whose tab isn't selected have hidden", async () => {
    for (const hiddenUntilFound of [false, true]) {
      const page = document.createElement("div");
      page.innerHTML = await renderToHtml("./fixtures/InstallTabs.vue", { hiddenUntilFound });
      expect(panels(page).map((panel) => [panel.textContent, panel.getAttribute("hidden")])).toEqual([
        ["npm install joki-ui", null],
        ["pnpm add joki-ui", hiddenUntilFound ? "until-found" : ""],
        ["yarn add joki-ui", hiddenUntilFound ? "until-found" : ""],
        ["bun add joki-ui", hiddenUntilFound ? "until-found" : ""],
      ]);
    }
  });

  test("hydration keeps the tab a script selected before it, and v-model reports that tab", async () => {
    const props = { initial: "npm" };
    const html = await renderToHtml("./fixtures/InstallTabs.vue", props);
    const { container } = await hydrate(InstallTabs, {
      html,
      props,
      // What a script in the page's head does with a choice it remembered: select yarn, as the tabs would.
      beforeHydrate(page) {
        for (const element of page.querySelectorAll<HTMLElement>('[role="tab"], [role="tabpanel"]')) {
          const isYarn = element.id.endsWith("-yarn");
          element.dataset.state = isYarn ? "active" : "inactive";
          if (element.role === "tab") {
            element.setAttribute("aria-selected", String(isYarn));
            element.tabIndex = isYarn ? 0 : -1;
          } else element.hidden = !isYarn;
        }
      },
    });
    expect(within(container).getByRole("tab", { selected: true }).textContent?.trim()).toBe("yarn");
    expect(within(container).getByRole("tabpanel").textContent).toBe("yarn add joki-ui");
    await waitFor(() => expect(container.querySelector("output")?.textContent).toBe("yarn"));
  });

  test("hydration adoption respects valueChange cancellation in controlled and uncontrolled modes", async () => {
    for (const baseProps of [
      { initial: "npm", cancelValueChange: true },
      { defaultValue: "npm", cancelValueChange: true },
    ]) {
      const beforeChanges: string[] = [];
      const updates: string[] = [];
      const html = await renderToHtml("./fixtures/InstallTabs.vue", baseProps);
      const view = await hydrate(InstallTabs, {
        html,
        props: {
          ...baseProps,
          onBeforeChangeHook: (value: string) => beforeChanges.push(value),
          onUpdateHook: (value: string) => updates.push(value),
        },
        beforeHydrate(page) {
          const list = within(page).getByRole<HTMLElement>("tablist");
          expect(selectTab(list, "yarn")).toBe(true);
        },
      });
      expect(beforeChanges).toEqual(["yarn"]);
      expect(updates).toEqual([]);
      await waitFor(() =>
        expect(within(view.container).getByRole("tab", { selected: true }).textContent?.trim()).toBe("npm"),
      );
      expect(within(view.container).getByRole("tabpanel").textContent).toBe("npm install joki-ui");
      view.unmount();
    }
  });

  test("idPart is injective across arbitrary distinct strings and prevents tab/stepper/early panel ID collisions", async () => {
    expect(idPart(":a")).not.toBe(idPart("Ϊ"));
    expect(idPart(":")).not.toBe(idPart("_3a_"));

    fc.assert(
      fc.property(fc.string(), fc.string(), (a, b) => {
        const encodedA = idPart(a);
        const encodedB = idPart(b);
        expect(encodedA).toMatch(/^[A-Za-z0-9_-]*$/);
        if (a !== b) {
          expect(encodedA).not.toBe(encodedB);
        }
      }),
      { numRuns: 1000, seed: 154 },
    );

    const html = await renderToHtml("./fixtures/SpecialValueTabs.vue");
    const page = document.createElement("div");
    page.innerHTML = html;
    document.body.append(page);
    try {
      const list = within(page).getByRole<HTMLElement>("tablist", { name: "Special tabs" });
      const tabs = within(list).getAllByRole("tab");
      const tabPanelIds = tabs.map((element) => element.getAttribute("aria-controls"));
      expect(new Set(tabPanelIds).size).toBe(3);

      expect(selectTab(list, "Ϊ")).toBe(true);
      expect(within(page).getByRole("tabpanel").textContent).toBe("Panel Ϊ");
      expect(selectTab(list, "_3a_")).toBe(true);
      expect(within(page).getByRole("tabpanel").textContent).toBe("Panel _3a_");

      const stepButtons = [
        ...within(page)
          .getByRole("list", { name: "Special steps" })
          .querySelectorAll<HTMLElement>("button"),
      ];
      expect(new Set(stepButtons.map((button) => button.id)).size).toBe(3);
    } finally {
      page.remove();
    }
  });
});
