import { fireEvent, render, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";

import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { confirmCompositionWithEnter } from "../shared/support/input-method.ts";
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

// Listeners a test adds to the document, removed after it.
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
    // A browser may report a pointer move with no movement when the list changes or scrolls under a resting
    // pointer. It reaches whatever result now lies under the pointer, at the coordinates of the last real move.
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
    // A person reaches the results from the field, which keeps focus while the keys move the highlight.
    await checkPatternInBothDirections("listbox", async (container) => {
      renderResults({}, container);
      field().focus();
    });
  });
});
