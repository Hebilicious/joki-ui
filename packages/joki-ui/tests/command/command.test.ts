import { fireEvent, hydrate, render, renderToHtml, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import JokiCommandPage from "../../src/command/JokiCommandPage.vue";
import type { CommandPagesChangeDetails } from "../../src/command/command-pages-machine.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { confirmCompositionWithEnter } from "../shared/support/input-method.ts";
import CommandPagesFixture, { type CommandPagesController } from "./fixtures/CommandPagesFixture.vue";
import type { PaletteCommand } from "./fixtures/command-pages-data.js";
import SearchResults, { type SearchResult } from "./fixtures/SearchResults.vue";

const RESULTS: readonly SearchResult[] = [
  { label: "Getting started", section: "Guide" },
  { label: "Installation", section: "Guide" },
  { label: "Deprecated setup", section: "Guide", disabled: true },
  { label: "createApp", section: "API" },
  { label: "defineConfig", section: "API" },
];

const field = () => screen.getByRole("combobox", { name: "Search the docs" });
const option = (name: string) => screen.getByRole("option", { name });
const labels = () => screen.queryAllByRole("option").map((item) => item.textContent?.trim());

async function highlighted(name: string): Promise<void> {
  await waitFor(() => expect(field().getAttribute("aria-activedescendant")).toBe(option(name).id));
  expect(option(name).hasAttribute("data-highlighted")).toBe(true);
}

let documentListeners = new AbortController();
afterEach(() => {
  documentListeners.abort();
  documentListeners = new AbortController();
});

function renderResults(props: { results?: readonly SearchResult[]; loop?: boolean } = {}, container?: HTMLElement) {
  const options = { props: { results: RESULTS, ...props } };
  return container === undefined ? render(SearchResults, options) : render(SearchResults, { ...options, container });
}

describe("JokiCommand keys", () => {
  test("the arrow keys go round the ends, skipping a disabled result, while focus stays in the field", async () => {
    renderResults();
    field().focus();
    await highlighted("Getting started");
    await userEvent.keyboard("{ArrowUp}");
    await highlighted("defineConfig");
    await userEvent.keyboard("{ArrowDown}");
    await highlighted("Getting started");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await highlighted("createApp");
    expect(document.activeElement).toBe(field());
  });

  test("with loop off, the arrow keys stop at the ends", async () => {
    renderResults({ loop: false });
    field().focus();
    await userEvent.keyboard("{ArrowUp}");
    await highlighted("Getting started");
    await userEvent.keyboard("{End}{ArrowDown}");
    await highlighted("defineConfig");
  });

  test("Enter chooses the highlighted result, and a click chooses a result, but not a disabled one", async () => {
    const view = renderResults();
    field().focus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await userEvent.click(option("createApp"));
    // Playwright waits for an element with aria-disabled to be enabled before it clicks, so the click is forced.
    await userEvent.click(option("Deprecated setup"), { force: true });
    expect(view.emitted("select")).toEqual([[RESULTS[1]], [RESULTS[3]]]);
    expect(document.activeElement).toBe(field());
  });

  test("Enter and Escape that end an input method composition neither choose nor clear, however the browser reports it", async () => {
    const view = renderResults();
    await userEvent.type(field(), "ins");
    confirmCompositionWithEnter(field(), "isComposing");
    confirmCompositionWithEnter(field(), "safari-keycode-229");
    fireEvent.keyDown(field(), { key: "Escape", isComposing: true });
    await nextTick();
    expect(view.emitted("select")).toBeUndefined();
    expect(field()).toHaveProperty("value", "ins");
  });

  test("Escape clears the query, and with the field empty leaves Escape to the page", async () => {
    renderResults();
    const pageSaw: boolean[] = [];
    document.addEventListener("keydown", (event) => pageSaw.push(event.defaultPrevented), {
      signal: documentListeners.signal,
    });
    await userEvent.type(field(), "ins");
    pageSaw.length = 0;
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(field()).toHaveProperty("value", ""));
    await userEvent.keyboard("{Escape}");
    expect(pageSaw).toEqual([true, false]);
  });
});

describe("JokiCommand results", () => {
  test("new results highlight their first enabled result, so Enter chooses the best match", async () => {
    const view = renderResults();
    field().focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await highlighted("createApp");
    const next: readonly SearchResult[] = [
      { label: "Deprecated setup", section: "Guide", disabled: true },
      { label: "defineConfig", section: "API" },
    ];
    await view.rerender({ results: next });
    await highlighted("defineConfig");
    await userEvent.keyboard("{Enter}");
    expect(view.emitted("select")).toEqual([[next[1]]]);
  });

  test("Command filters nothing: typing leaves the results the app passed", async () => {
    renderResults();
    await userEvent.type(field(), "zzz");
    expect(field()).toHaveProperty("value", "zzz");
    expect(labels()).toEqual(RESULTS.map((result) => result.label));
  });

  test("Status says the count politely as results change, and Empty shows only without results", async () => {
    const view = renderResults();
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent?.trim()).toBe("5 results");
    expect(screen.queryByText("No results")).toBeNull();
    await view.rerender({ results: RESULTS.slice(0, 1) });
    expect(status.textContent?.trim()).toBe("1 result");
    await view.rerender({ results: [] });
    expect(status.textContent?.trim()).toBe("0 results");
    expect(screen.getByText("No results")).toBeTruthy();
    expect(field().hasAttribute("aria-activedescendant")).toBe(false);
  });

  test("results sit in groups named by their labels", () => {
    renderResults();
    const api = screen.getByRole("group", { name: "API" });
    expect([...api.querySelectorAll('[role="option"]')].map((item) => item.textContent?.trim())).toEqual([
      "createApp",
      "defineConfig",
    ]);
  });
});

describe("JokiCommand pointer", () => {
  test("the pointer highlights a result only when it really moves, not when a result moves under it", async () => {
    renderResults();
    let last = new PointerEvent("pointermove");
    document.addEventListener("pointermove", (event) => (last = event), {
      capture: true,
      signal: documentListeners.signal,
    });
    await userEvent.hover(option("Installation"));
    await highlighted("Installation");
    field().focus();
    await userEvent.keyboard("{ArrowDown}");
    await highlighted("createApp");
    const resting = { clientX: last.clientX, clientY: last.clientY, pointerType: "mouse", bubbles: true };
    option("defineConfig").dispatchEvent(new PointerEvent("pointermove", resting));
    await nextTick();
    await highlighted("createApp");
    await userEvent.hover(option("Getting started"));
    await highlighted("Getting started");
  });
});

describe("JokiCommand against its WAI-ARIA patterns, left to right and right to left", () => {
  test("the field passes the combobox pattern check, with its listbox always shown", async () => {
    await checkPatternInBothDirections(
      "combobox",
      async (container) => {
        renderResults({}, container);
      },
      { alwaysExpanded: true },
    );
  });

  test("the results pass the listbox pattern check", async () => {
    await checkPatternInBothDirections("listbox", async (container) => {
      renderResults({}, container);
      field().focus();
    });
  });

  test("an open command page passes both combobox and listbox pattern checks", async () => {
    await checkPatternInBothDirections(
      "combobox",
      async (container) => {
        render(CommandPagesFixture, { container, props: { defaultPages: ["theme"] } });
      },
      { alwaysExpanded: true },
    );
    await checkPatternInBothDirections("listbox", async (container) => {
      render(CommandPagesFixture, { container, props: { defaultPages: ["theme"] } });
      screen.getByRole("combobox", { name: "Search commands" }).focus();
    });
  });
});

const commandInput = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Search commands" });

async function highlightedCommand(name: string): Promise<void> {
  await waitFor(() => expect(commandInput().getAttribute("aria-activedescendant")).toBe(option(name).id));
  expect(option(name).hasAttribute("data-highlighted")).toBe(true);
}

describe("JokiCommand pages", () => {
  test("a command opens its page on Enter or click, empties the field, highlights the best match, and Backspace goes back restoring each page's text", async () => {
    const changes: { pages: readonly string[]; reason: string; hasEvent: boolean }[] = [];
    const selected: PaletteCommand[] = [];
    render(CommandPagesFixture, {
      props: {
        onPagesChange: (next: readonly string[], details: CommandPagesChangeDetails) => {
          changes.push({ pages: [...next], reason: details.reason, hasEvent: details.event !== undefined });
        },
        onSelect: (item: PaletteCommand) => {
          selected.push(item);
        },
      },
    });

    await userEvent.type(commandInput(), "them");
    await highlightedCommand("Change theme…");
    await userEvent.keyboard("{Enter}");

    await waitFor(() => expect(labels()).toEqual(["Light", "Dark", "System", "Accent color…"]));
    expect(commandInput().value).toBe("");
    await highlightedCommand("Light");
    expect(document.activeElement).toBe(commandInput());
    expect(selected).toEqual([]);

    await userEvent.type(commandInput(), "acc");
    await userEvent.click(option("Accent color…"));

    await waitFor(() => expect(labels()).toEqual(["Blue", "Green", "Amber"]));
    expect(commandInput().value).toBe("");
    await highlightedCommand("Blue");
    expect(document.activeElement).toBe(commandInput());

    await userEvent.type(commandInput(), "bl");
    await userEvent.keyboard("{Backspace}");
    expect(commandInput().value).toBe("b");
    expect(screen.getByTestId("active-page").textContent).toBe("accent");

    await userEvent.keyboard("{Backspace}");
    expect(commandInput().value).toBe("");
    expect(screen.getByTestId("active-page").textContent).toBe("accent");

    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(commandInput().value).toBe("acc"));
    await highlightedCommand("Accent color…");
    expect(screen.getByTestId("active-page").textContent).toBe("theme");

    await userEvent.clear(commandInput());
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(commandInput().value).toBe("them"));
    await highlightedCommand("Change theme…");
    expect(screen.getByTestId("active-page").textContent).toBe("root");

    await userEvent.clear(commandInput());
    await userEvent.keyboard("{Backspace}");
    await nextTick();
    expect(screen.getByTestId("active-page").textContent).toBe("root");

    await userEvent.click(option("Locked page…"), { force: true });
    await nextTick();
    expect(screen.getByTestId("active-page").textContent).toBe("root");
    expect(selected).toEqual([]);

    expect(changes).toEqual([
      { pages: ["theme"], reason: "item-press", hasEvent: true },
      { pages: ["theme", "accent"], reason: "item-press", hasEvent: true },
      { pages: ["theme"], reason: "back", hasEvent: true },
      { pages: [], reason: "back", hasEvent: true },
    ]);
  });

  test("Escape clears text first, then goes back a page with escape-key reason, and at root bubbles to the page", async () => {
    const changes: { pages: readonly string[]; reason: string }[] = [];
    render(CommandPagesFixture, {
      props: {
        onPagesChange: (next: readonly string[], details: CommandPagesChangeDetails) => {
          changes.push({ pages: [...next], reason: details.reason });
        },
      },
    });

    const pageSaw: boolean[] = [];
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") pageSaw.push(event.defaultPrevented);
      },
      { signal: documentListeners.signal },
    );

    await userEvent.type(commandInput(), "them");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByTestId("active-page").textContent).toBe("theme"));

    await userEvent.type(commandInput(), "da");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(commandInput().value).toBe(""));
    expect(screen.getByTestId("active-page").textContent).toBe("theme");
    expect(labels()).toEqual(["Light", "Dark", "System", "Accent color…"]);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByTestId("active-page").textContent).toBe("root"));
    expect(commandInput().value).toBe("them");
    await highlightedCommand("Change theme…");

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(commandInput().value).toBe(""));

    await userEvent.keyboard("{Escape}");
    expect(pageSaw).toEqual([true, true, true, false]);
    expect(changes).toEqual([
      { pages: ["theme"], reason: "item-press" },
      { pages: [], reason: "escape-key" },
    ]);
  });

  test("Backspace during an input method composition does not leave the current page", async () => {
    render(CommandPagesFixture, { props: { defaultPages: ["theme"] } });
    commandInput().focus();
    fireEvent.keyDown(commandInput(), { key: "Backspace", isComposing: true });
    fireEvent.keyDown(commandInput(), { key: "Backspace", keyCode: 229 });
    await nextTick();
    expect(screen.getByTestId("active-page").textContent).toBe("theme");
  });

  test("controlled v-model:pages supports external updates, imperative push/pop/setPages, cancel(), and frozen props", async () => {
    const pages = shallowRef<readonly string[]>([]);
    const cancelReason = shallowRef<"back" | undefined>(undefined);
    const freezeControlled = shallowRef(false);
    const reasons: string[] = [];
    const exposed: { current: CommandPagesController | null } = { current: null };

    render(
      withProps(CommandPagesFixture, () => ({
        pages: pages.value,
        cancelReason: cancelReason.value,
        freezeControlled: freezeControlled.value,
        onReady: (controller: CommandPagesController) => {
          exposed.current = controller;
        },
        "onUpdate:pages": (next: readonly string[]) => {
          pages.value = [...next];
        },
        onPagesChange: (_next: readonly string[], details: CommandPagesChangeDetails) => {
          reasons.push(`${details.reason}:${details.canceled ? "canceled" : "ok"}`);
        },
      })),
    );
    await userEvent.type(commandInput(), "them");
    expect(exposed.current?.push("theme")).toBe(true);
    await waitFor(() => expect(pages.value).toEqual(["theme"]));
    expect(commandInput().value).toBe("");
    await highlightedCommand("Light");

    cancelReason.value = "back";
    await nextTick();
    await userEvent.keyboard("{Backspace}");
    await nextTick();
    expect(pages.value).toEqual(["theme"]);
    expect(commandInput().value).toBe("");

    cancelReason.value = undefined;
    await nextTick();

    await userEvent.type(commandInput(), "acc");
    expect(exposed.current?.push("accent")).toBe(true);
    await waitFor(() => expect(pages.value).toEqual(["theme", "accent"]));
    expect(commandInput().value).toBe("");

    pages.value = ["theme"];
    await waitFor(() => expect(screen.getByTestId("active-page").textContent).toBe("theme"));
    expect(exposed.current?.pop()).toBe(true);
    await waitFor(() => expect(pages.value).toEqual([]));
    expect(commandInput().value).toBe("them");

    expect(exposed.current?.pop()).toBe(false);
    expect(exposed.current?.setPages([])).toBe(false);

    expect(exposed.current?.push("theme")).toBe(true);
    expect(exposed.current?.push("accent")).toBe(true);
    await waitFor(() => expect(pages.value).toEqual(["theme", "accent"]));
    expect(commandInput().value).toBe("");
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(pages.value).toEqual(["theme"]));
    expect(commandInput().value).toBe("");
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(pages.value).toEqual([]));
    expect(commandInput().value).toBe("them");

    freezeControlled.value = true;
    await nextTick();
    await userEvent.keyboard("{Enter}");
    await nextTick();
    await nextTick();
    expect(pages.value).toEqual([]);
    expect(commandInput().value).toBe("them");

    expect(reasons).toEqual([
      "imperative:ok",
      "back:canceled",
      "imperative:ok",
      "imperative:ok",
      "imperative:ok",
      "imperative:ok",
      "back:ok",
      "back:ok",
      "item-press:ok",
    ]);
  });

  test("JokiCommandPage and JokiCommandItem page prop compose pages and throw outside JokiCommand", async () => {
    const pages = shallowRef<readonly string[]>([]);
    render(
      withProps(CommandPagesFixture, () => ({
        pages: pages.value,
        usePageComponent: true,
        "onUpdate:pages": (next: readonly string[]) => {
          pages.value = [...next];
        },
      })),
    );

    await userEvent.type(commandInput(), "change");
    expect(screen.getByRole("group", { name: "Settings" })).toBeTruthy();
    await userEvent.keyboard("{Enter}");

    await waitFor(() => expect(labels()).toEqual(["Light", "Dark", "System", "Accent color…"]));
    expect(commandInput().value).toBe("");

    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(commandInput().value).toBe("change"));
    expect(option("Change theme…")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Settings" })).toBeTruthy();

    expect(() => render(JokiCommandPage)).toThrow("<JokiCommandPage> must be used inside <JokiCommand>");
  });

  test("JokiCommandStatus announces the active page and result count politely, with custom slot props", async () => {
    const view = render(CommandPagesFixture);
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.getAttribute("aria-atomic")).toBe("true");
    expect(status.textContent?.trim()).toBe("8 results");

    await userEvent.type(commandInput(), "them");
    await waitFor(() => expect(status.textContent?.trim()).toBe("1 result"));

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(status.textContent?.trim()).toBe("theme: 4 results"));

    await userEvent.type(commandInput(), "da");
    await waitFor(() => expect(status.textContent?.trim()).toBe("theme: 1 result"));

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(status.textContent?.trim()).toBe("theme: 4 results"));

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(status.textContent?.trim()).toBe("1 result"));

    view.unmount();

    render(CommandPagesFixture, { props: { defaultPages: ["theme"], customStatus: true } });
    expect(screen.getByRole("status").textContent?.trim()).toBe("theme (4)");
  });
});

describe("JokiCommand SSR and hydration", () => {
  test("server-renders an open page and JokiCommandPage, then hydrates without mismatches and navigates back", async () => {
    const html = await renderToHtml("./fixtures/CommandPagesFixture.vue", {
      defaultPages: ["theme"],
      usePageComponent: true,
    });
    const doc = new DOMParser().parseFromString(html, "text/html");

    const ssrInput = doc.querySelector<HTMLInputElement>('input[role="combobox"]');
    const ssrOptions = [...doc.querySelectorAll('[role="option"]')].map((el) => el.textContent?.trim());
    const ssrStatus = doc.querySelector('[role="status"]');
    expect(ssrOptions).toEqual(["Light", "Dark", "System", "Accent color…"]);
    expect(ssrStatus?.textContent?.trim()).toBe("theme: 4 results");
    expect(ssrInput?.getAttribute("aria-activedescendant")).toBe(doc.querySelector('[role="option"]')?.id);

    await hydrate(CommandPagesFixture, {
      html,
      props: { defaultPages: ["theme"], usePageComponent: true },
    });

    await highlightedCommand("Light");
    commandInput().focus();
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(screen.getByTestId("active-page").textContent).toBe("root"));
    await highlightedCommand("Calendar");
    expect(screen.getByRole("status").textContent?.trim()).toBe("8 results");
  });
});
