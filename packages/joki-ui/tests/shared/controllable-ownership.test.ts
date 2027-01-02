import { hydrate, render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import ControllableHarness from "./fixtures/ControllableHarness.vue";

describe("unified controlled and uncontrolled state ownership", () => {
  test("JokiDialog: uncontrolled defaultOpen, controlled accepted, and controlled declined", async () => {
    const uncontrolled = render(ControllableHarness, {
      props: { family: "dialog", mode: "uncontrolled", initialOpen: true },
    });
    const uDialog = () => uncontrolled.container.querySelector("dialog")!;
    await waitFor(() => expect(uDialog().open).toBe(true));
    await userEvent.click(screen.getByRole("button", { name: "Close dialog" }));
    await waitFor(() => expect(uDialog().open).toBe(false));
    uncontrolled.unmount();

    const accepted = render(ControllableHarness, {
      props: { family: "dialog", mode: "accepted", initialOpen: false },
    });
    const aDialog = () => accepted.container.querySelector("dialog")!;
    expect(aDialog().open).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Open dialog" }));
    await waitFor(() => expect(aDialog().open).toBe(true));
    accepted.unmount();

    const declined = render(ControllableHarness, {
      props: { family: "dialog", mode: "declined", initialOpen: false },
    });
    const dDialog = () => declined.container.querySelector("dialog")!;
    await userEvent.click(screen.getByRole("button", { name: "Open dialog" }));
    expect(declined.emitted("proposal")).toEqual([[true]]);
    expect(dDialog().open).toBe(false);
    declined.unmount();

    const declinedClose = render(ControllableHarness, {
      props: { family: "dialog", mode: "declined", initialOpen: true },
    });
    const dcDialog = () => declinedClose.container.querySelector("dialog")!;
    await waitFor(() => expect(dcDialog().open).toBe(true));
    dcDialog().close();
    await waitFor(() => expect(dcDialog().open).toBe(true));
    expect(declinedClose.emitted("proposal")).toEqual([[false]]);
  });

  test("JokiPopover: uncontrolled defaultOpen, controlled accepted, and controlled declined", async () => {
    const uncontrolled = render(ControllableHarness, {
      props: { family: "popover", mode: "uncontrolled", initialOpen: true },
    });
    expect(screen.getByRole("button", { name: "Toggle popover" }).getAttribute("aria-expanded")).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "Toggle popover" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Toggle popover" }).getAttribute("aria-expanded")).toBe("false"),
    );
    uncontrolled.unmount();

    const accepted = render(ControllableHarness, {
      props: { family: "popover", mode: "accepted", initialOpen: false },
    });
    await userEvent.click(screen.getByRole("button", { name: "Toggle popover" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Toggle popover" }).getAttribute("aria-expanded")).toBe("true"),
    );
    accepted.unmount();

    const declined = render(ControllableHarness, {
      props: { family: "popover", mode: "declined", initialOpen: false },
    });
    await userEvent.click(screen.getByRole("button", { name: "Toggle popover" }));
    expect(declined.emitted("proposal")).toEqual([[true]]);
    expect(screen.getByRole("button", { name: "Toggle popover" }).getAttribute("aria-expanded")).toBe("false");
  });

  test("JokiTabs: uncontrolled defaultValue, controlled accepted, and controlled declined", async () => {
    const uncontrolled = render(ControllableHarness, {
      props: { family: "tabs", mode: "uncontrolled", initialValue: "two" },
    });
    expect(screen.getByRole("tab", { name: "Two" }).getAttribute("aria-selected")).toBe("true");
    await userEvent.click(screen.getByRole("tab", { name: "One" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "One" }).getAttribute("aria-selected")).toBe("true"));
    uncontrolled.unmount();

    const accepted = render(ControllableHarness, {
      props: { family: "tabs", mode: "accepted", initialValue: "one" },
    });
    await userEvent.click(screen.getByRole("tab", { name: "Two" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Two" }).getAttribute("aria-selected")).toBe("true"));
    accepted.unmount();

    const declined = render(ControllableHarness, {
      props: { family: "tabs", mode: "declined", initialValue: "one" },
    });
    await userEvent.click(screen.getByRole("tab", { name: "Two" }));
    expect(declined.emitted("proposal")).toEqual([["two"]]);
    expect(screen.getByRole("tab", { name: "One" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tab", { name: "Two" }).getAttribute("aria-selected")).toBe("false");
  });

  test("JokiSelect: uncontrolled defaultValue persists selection, controlled accepted and declined", async () => {
    const uncontrolled = render(ControllableHarness, {
      props: { family: "select", mode: "uncontrolled", initialValue: "alpha" },
    });
    expect(screen.getByRole("combobox").textContent?.trim()).toBe("alpha");
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByRole("option", { name: "Beta" }));
    await waitFor(() => expect(screen.getByRole("combobox").textContent?.trim()).toBe("beta"));
    uncontrolled.unmount();

    const accepted = render(ControllableHarness, {
      props: { family: "select", mode: "accepted", initialValue: "alpha" },
    });
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByRole("option", { name: "Beta" }));
    await waitFor(() => expect(screen.getByRole("combobox").textContent?.trim()).toBe("beta"));
    accepted.unmount();

    const declined = render(ControllableHarness, {
      props: { family: "select", mode: "declined", initialValue: "alpha" },
    });
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByRole("option", { name: "Beta" }));
    expect(declined.emitted("proposal")).toEqual([["beta"]]);
    expect(screen.getByRole("combobox").textContent?.trim()).toBe("alpha");
  });

  test("JokiCombobox: uncontrolled defaultValue persists, controlled declined reconciles visible query", async () => {
    const uncontrolled = render(ControllableHarness, {
      props: { family: "combobox", mode: "uncontrolled", initialValue: "alpha" },
    });
    const input = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Combo" });
    expect(input().value).toBe("Alpha");
    await userEvent.click(input());
    await userEvent.click(await screen.findByRole("option", { name: "Beta" }));
    await waitFor(() => expect(input().value).toBe("Beta"));
    uncontrolled.unmount();

    const accepted = render(ControllableHarness, {
      props: { family: "combobox", mode: "accepted", initialValue: "alpha" },
    });
    await userEvent.click(input());
    await userEvent.click(await screen.findByRole("option", { name: "Beta" }));
    await waitFor(() => expect(input().value).toBe("Beta"));
    accepted.unmount();

    const declined = render(ControllableHarness, {
      props: { family: "combobox", mode: "declined", initialValue: "alpha" },
    });
    expect(input().value).toBe("Alpha");
    await userEvent.click(input());
    await userEvent.click(await screen.findByRole("option", { name: "Beta" }));
    expect(declined.emitted("proposal")).toEqual([["beta"]]);
    await waitFor(() => expect(input().value).toBe("Alpha"));

    await userEvent.click(screen.getByRole("button", { name: "Clear combo" }));
    expect(declined.emitted("proposal")).toEqual([["beta"], [null]]);
    await waitFor(() => expect(input().value).toBe("Alpha"));
    declined.unmount();

    const resetView = render(ControllableHarness, {
      props: { family: "combobox", mode: "uncontrolled", defaultValueProp: "alpha" },
    });
    expect(input().value).toBe("Alpha");
    await resetView.rerender({ family: "combobox", mode: "uncontrolled", defaultValueProp: "beta" });
    expect(input().value).toBe("Alpha");
    await userEvent.click(screen.getByRole("button", { name: "Reset form" }));
    await waitFor(() => expect(input().value).toBe("Beta"));
    await resetView.rerender({ family: "combobox", mode: "uncontrolled", defaultValueProp: undefined });
    expect(input().value).toBe("Beta");
    await userEvent.click(screen.getByRole("button", { name: "Reset form" }));
    await waitFor(() => expect(input().value).toBe(""));
    resetView.unmount();

    const releaseView = render(ControllableHarness, {
      props: { family: "combobox", mode: "uncontrolled", controlledProp: "beta", defaultValueProp: "alpha" },
    });
    expect(input().value).toBe("Beta");
    await releaseView.rerender({
      family: "combobox",
      mode: "uncontrolled",
      controlledProp: undefined,
      defaultValueProp: "alpha",
    });
    await waitFor(() => expect(input().value).toBe("Alpha"));
  });

  test("JokiAccordion: uncontrolled defaultValue, controlled accepted, and controlled declined without sibling collapse", async () => {
    const uncontrolled = render(ControllableHarness, {
      props: { family: "accordion", mode: "uncontrolled", initialList: ["first"] },
    });
    const details = (root: HTMLElement) => [...root.querySelectorAll("details")];
    expect(details(uncontrolled.container)[0]!.open).toBe(true);
    expect(details(uncontrolled.container)[1]!.open).toBe(false);
    await userEvent.click(screen.getByText("Second section"));
    await waitFor(() => expect(details(uncontrolled.container)[1]!.open).toBe(true));
    expect(details(uncontrolled.container)[0]!.open).toBe(false);
    uncontrolled.unmount();

    const accepted = render(ControllableHarness, {
      props: { family: "accordion", mode: "accepted", initialList: ["first"] },
    });
    await userEvent.click(screen.getByText("Second section"));
    await waitFor(() => expect(details(accepted.container)[1]!.open).toBe(true));
    accepted.unmount();

    const declined = render(ControllableHarness, {
      props: { family: "accordion", mode: "declined", initialList: ["first"] },
    });
    expect(details(declined.container)[0]!.open).toBe(true);
    await userEvent.click(screen.getByText("Second section"));
    expect(declined.emitted("proposal")).toEqual([[["second"]]]);
    expect(details(declined.container)[0]!.open).toBe(true);
    expect(details(declined.container)[1]!.open).toBe(false);
  });

  test("JokiTree: uncontrolled defaultValue/defaultExpanded, controlled accepted, and controlled declined", async () => {
    const uncontrolled = render(ControllableHarness, {
      props: { family: "tree", mode: "uncontrolled", initialValue: "about", initialList: ["docs"] },
    });
    expect(screen.getByRole("treeitem", { name: "About" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("treeitem", { name: "Intro" })).toBeDefined();
    await userEvent.click(screen.getByRole("treeitem", { name: "Intro" }));
    await waitFor(() =>
      expect(screen.getByRole("treeitem", { name: "Intro" }).getAttribute("aria-selected")).toBe("true"),
    );
    uncontrolled.unmount();

    const accepted = render(ControllableHarness, {
      props: { family: "tree", mode: "accepted", initialValue: "about", initialList: [] },
    });
    await userEvent.click(screen.getByRole("treeitem", { name: "Docs" }));
    await waitFor(() =>
      expect(screen.getByRole("treeitem", { name: "Docs" }).getAttribute("aria-selected")).toBe("true"),
    );
    expect(screen.getByRole("treeitem", { name: "Intro" })).toBeDefined();
    accepted.unmount();

    const declined = render(ControllableHarness, {
      props: { family: "tree", mode: "declined", initialValue: "about", initialList: [] },
    });
    await userEvent.click(screen.getByRole("treeitem", { name: "Docs" }));
    expect(declined.emitted("proposal")?.length).toBeGreaterThan(0);
    expect(screen.getByRole("treeitem", { name: "About" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("treeitem", { name: "Docs" }).getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("treeitem", { name: "Intro" })).toBeNull();
  });

  test("JokiTabs and JokiToolbarInput SSR hydration adoption", async () => {
    const tabProposals: unknown[] = [];
    const tabsHtml = await renderToHtml("./fixtures/ControllableHarness.vue", {
      family: "tabs",
      mode: "uncontrolled",
    });
    const hydratedTabs = await hydrate(ControllableHarness, {
      html: tabsHtml,
      props: {
        family: "tabs",
        mode: "uncontrolled",
        onProposal: (value: unknown) => tabProposals.push(value),
      },
    });
    expect(tabProposals).toEqual([]);
    hydratedTabs.unmount();

    const toolbarProposals: unknown[] = [];
    const toolbarHtml = await renderToHtml("./fixtures/ControllableHarness.vue", {
      family: "toolbar-input",
      mode: "uncontrolled",
      initialValue: "seed",
    });
    const hydratedToolbar = await hydrate(ControllableHarness, {
      html: toolbarHtml,
      props: {
        family: "toolbar-input",
        mode: "uncontrolled",
        initialValue: "seed",
        onProposal: (value: unknown) => toolbarProposals.push(value),
      },
      beforeHydrate(container) {
        const el = container.querySelector<HTMLInputElement>("input")!;
        el.value = "";
      },
    });
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Filter" }).value).toBe("");
    expect(toolbarProposals).toEqual([""]);
    hydratedToolbar.unmount();

    const toolbarReset = render(ControllableHarness, {
      props: { family: "toolbar-input", mode: "uncontrolled", defaultValueProp: "seed" },
    });
    const filterInput = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Filter" });
    expect(filterInput().value).toBe("seed");
    await toolbarReset.rerender({ family: "toolbar-input", mode: "uncontrolled", defaultValueProp: "updated" });
    expect(filterInput().value).toBe("seed");
    await userEvent.click(screen.getByRole("button", { name: "Reset toolbar" }));
    await waitFor(() => expect(filterInput().value).toBe("updated"));
    await toolbarReset.rerender({ family: "toolbar-input", mode: "uncontrolled", defaultValueProp: undefined });
    expect(filterInput().value).toBe("updated");
    await userEvent.click(screen.getByRole("button", { name: "Reset toolbar" }));
    await waitFor(() => expect(filterInput().value).toBe(""));
    toolbarReset.unmount();
  });
});
