import { fireEvent, hydrate, render, renderToHtml, screen, waitFor, within, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import JokiComboboxClear from "../../src/combobox/JokiComboboxClear.vue";
import JokiComboboxContent from "../../src/combobox/JokiComboboxContent.vue";
import JokiComboboxEmpty from "../../src/combobox/JokiComboboxEmpty.vue";
import JokiComboboxGroup from "../../src/combobox/JokiComboboxGroup.vue";
import JokiComboboxGroupLabel from "../../src/combobox/JokiComboboxGroupLabel.vue";
import JokiComboboxInput from "../../src/combobox/JokiComboboxInput.vue";
import JokiComboboxList from "../../src/combobox/JokiComboboxList.vue";
import JokiComboboxOption from "../../src/combobox/JokiComboboxOption.vue";
import JokiComboboxStatus from "../../src/combobox/JokiComboboxStatus.vue";
import JokiComboboxTrigger from "../../src/combobox/JokiComboboxTrigger.vue";
import type { AsyncOptionsLoader } from "../../src/combobox/use-async-options.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { confirmCompositionWithEnter } from "../shared/support/input-method.ts";
import AsyncIssueCombobox, { type IssueItem } from "./fixtures/AsyncIssueCombobox.vue";
import ComboboxInField from "./fixtures/ComboboxInField.vue";
import CountryCombobox, { type CountryOption } from "./fixtures/CountryCombobox.vue";
import TypedComboboxFixture from "./fixtures/TypedComboboxFixture.vue";

const COUNTRIES: readonly CountryOption[] = [
  { value: "ar", label: "Argentina", region: "Americas" },
  { value: "au", label: "Australia", region: "Oceania" },
  { value: "at", label: "Austria", region: "Europe" },
  { value: "be", label: "Belgium", region: "Europe" },
  { value: "br", label: "Brazil", region: "Americas" },
  { value: "ca", label: "Canada", region: "Americas" },
  { value: "cl", label: "Chile", region: "Americas" },
  { value: "dk", label: "Denmark", region: "Europe", disabled: true },
  { value: "fr", label: "France", region: "Europe" },
  { value: "de", label: "Germany", region: "Europe" },
];

const REVERSED: readonly CountryOption[] = [...COUNTRIES].reverse();
const REPLACED: readonly CountryOption[] = [
  { value: "es", label: "Spain", region: "Europe" },
  { value: "fr", label: "France", region: "Europe" },
  { value: "it", label: "Italy", region: "Europe" },
  { value: "br", label: "Brazil", region: "Americas" },
];

const combobox = (name = "Country") => screen.getByRole<HTMLInputElement>("combobox", { name });
const listbox = () => screen.getByRole("listbox");
const option = (name: string) => screen.getByRole("option", { name });

function activeOptionLabel(name = "Country"): string | null {
  const id = combobox(name).getAttribute("aria-activedescendant");
  return id ? (document.getElementById(id)?.textContent?.trim() ?? null) : null;
}

function optionLabels(): string[] {
  return screen.queryAllByRole("option").map((el) => el.textContent?.trim() ?? "");
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

let documentListeners = new AbortController();
afterEach(() => {
  documentListeners.abort();
  documentListeners = new AbortController();
});

describe("JokiCombobox input, highlight, and choosing", () => {
  test("typing opens the list, arrows skip disabled items while keeping focus in input, Enter chooses with caret at end", async () => {
    render(CountryCombobox, { props: { options: COUNTRIES, filterLocally: true } });
    const input = combobox();
    expect(input.getAttribute("aria-autocomplete")).toBe("list");
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.hasAttribute("aria-controls")).toBe(false);

    await userEvent.type(input, "e");
    await screen.findByRole("listbox");
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(input.getAttribute("aria-controls")).toBe(listbox().id);

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Argentina"));
    expect(option("Argentina").hasAttribute("data-highlighted")).toBe(true);
    expect(input.getAttribute("aria-activedescendant")).toBe(option("Argentina").id);

    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Chile"));
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("France"));
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Chile"));
    expect(document.activeElement).toBe(input);

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(input.value).toBe("Chile");
    expect(document.activeElement).toBe(input);
    await userEvent.type(input, "!");
    expect(input.value).toBe("Chile!");
  });

  test("clicking an enabled option chooses it and keeps focus in the input; disabled option cannot be chosen or hovered", async () => {
    render(CountryCombobox, { props: { options: COUNTRIES, filterLocally: true } });
    const input = combobox();
    await userEvent.type(input, "e");
    await screen.findByRole("listbox");

    await userEvent.hover(option("Chile"));
    await waitFor(() => expect(activeOptionLabel()).toBe("Chile"));
    await userEvent.hover(option("Denmark"), { force: true });
    await nextTick();
    expect(activeOptionLabel()).toBe("Chile");

    await userEvent.click(option("Denmark"), { force: true });
    await nextTick();
    expect(screen.queryByRole("listbox")).not.toBeNull();
    expect(input.value).toBe("e");

    await userEvent.click(option("Chile"));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(input.value).toBe("Chile");
    expect(document.activeElement).toBe(input);

    await userEvent.keyboard("{ArrowDown}");
    await screen.findByRole("listbox");
    expect(option("Chile").getAttribute("aria-selected")).toBe("true");
    expect(option("Chile").dataset.state).toBe("checked");
  });

  test("Enter and Escape during IME composition neither choose nor close", async () => {
    render(CountryCombobox, { props: { options: COUNTRIES, filterLocally: true, autoHighlight: true } });
    const input = combobox();
    await userEvent.type(input, "bra");
    await waitFor(() => expect(activeOptionLabel()).toBe("Brazil"));

    confirmCompositionWithEnter(input, "isComposing");
    confirmCompositionWithEnter(input, "safari-keycode-229");
    fireEvent.keyDown(input, { key: "Escape", isComposing: true });
    await nextTick();
    expect(screen.queryByRole("listbox")).not.toBeNull();
    expect(input.value).toBe("bra");
  });

  test("autoHighlight highlights the first enabled match while typing and skips disabled matches", async () => {
    render(CountryCombobox, { props: { options: COUNTRIES, filterLocally: true, autoHighlight: true } });
    const input = combobox();
    await userEvent.type(input, "den");
    await screen.findByRole("listbox");
    expect(option("Denmark").getAttribute("aria-disabled")).toBe("true");
    expect(activeOptionLabel()).toBeNull();

    await userEvent.clear(input);
    await userEvent.type(input, "ger");
    await waitFor(() => expect(activeOptionLabel()).toBe("Germany"));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(input.value).toBe("Germany");
  });

  test("typing inside an existing chosen label keeps the caret in place", async () => {
    render(CountryCombobox, { props: { options: COUNTRIES, modelValue: "fr" } });
    const input = combobox();
    expect(input.value).toBe("France");
    input.focus();
    input.setSelectionRange(1, 1);
    await userEvent.keyboard("xy");
    expect(input.value).toBe("Fxyrance");
    expect(input.selectionStart).toBe(3);
  });

  test("empty message appears when no options match", async () => {
    render(CountryCombobox, { props: { options: COUNTRIES, filterLocally: true } });
    await userEvent.type(combobox(), "zzz");
    await screen.findByRole("listbox");
    expect(screen.getByText("No countries found")).toBeTruthy();
    expect(optionLabels()).toEqual([]);
  });
});

describe("JokiCombobox Escape, closing, trigger, and clear", () => {
  test("Escape closes open list, reverts uncommitted text, keeps focus, and passes through when closed", async () => {
    render(CountryCombobox, { props: { options: COUNTRIES, modelValue: "fr", filterLocally: true } });
    const input = combobox();
    const pageSaw: boolean[] = [];
    document.addEventListener("keydown", (event) => pageSaw.push(event.defaultPrevented), {
      signal: documentListeners.signal,
    });

    await userEvent.clear(input);
    await userEvent.type(input, "bra");
    await screen.findByRole("listbox");
    pageSaw.length = 0;

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(input.value).toBe("France");
    expect(document.activeElement).toBe(input);

    await userEvent.keyboard("{Escape}");
    expect(pageSaw).toEqual([false]);
  });

  test("Escape after deleting text restores the cleared value and label; Tab after deleting keeps it cleared", async () => {
    const chosen = shallowRef<string | null>("fr");
    render(
      withProps(CountryCombobox, () => ({
        options: COUNTRIES,
        filterLocally: true,
        modelValue: chosen.value,
        "onUpdate:modelValue": (next: string | null) => {
          chosen.value = next;
        },
      })),
    );
    const input = combobox();
    expect(input.value).toBe("France");

    await userEvent.clear(input);
    await screen.findByRole("listbox");
    expect(chosen.value).toBeNull();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(chosen.value).toBe("fr");
    expect(input.value).toBe("France");

    await userEvent.clear(input);
    await screen.findByRole("listbox");
    expect(chosen.value).toBeNull();

    await userEvent.tab();
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(chosen.value).toBeNull();
    expect(input.value).toBe("");
    expect(document.activeElement).not.toBe(input);
  });

  test("trigger button toggles the popup without stealing focus; clear empties value and input", async () => {
    const chosen = shallowRef<string | null>("be");
    render(
      withProps(CountryCombobox, () => ({
        options: COUNTRIES,
        modelValue: chosen.value,
        "onUpdate:modelValue": (next: string | null) => {
          chosen.value = next;
        },
      })),
    );
    const trigger = screen.getByRole("button", { name: "Show Country" });
    expect(trigger.getAttribute("tabindex")).toBe("-1");

    await userEvent.click(trigger);
    await screen.findByRole("listbox");
    expect(document.activeElement).toBe(combobox());

    await userEvent.click(trigger);
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());

    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(combobox().value).toBe(""));
    expect(chosen.value).toBeNull();
    expect(document.activeElement).toBe(combobox());
  });

  test("clicking outside closes the list and reverts uncommitted text", async () => {
    render(CountryCombobox, { props: { options: COUNTRIES, modelValue: "fr", filterLocally: true } });
    const input = combobox();
    await userEvent.type(input, "x");
    await screen.findByRole("listbox");
    await userEvent.click(screen.getByRole("button", { name: "After" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(input.value).toBe("France");
  });

  test("Alt+ArrowDown opens without highlighting and Alt+ArrowUp closes", async () => {
    render(CountryCombobox, { props: { options: COUNTRIES } });
    const input = combobox();
    input.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await screen.findByRole("listbox");
    expect(activeOptionLabel()).toBeNull();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });
});

describe("JokiCombobox async options, status, aria-busy, unrendered chosen label, and loadMore", () => {
  test("loading and error statuses set aria-busy on the list and surface in status and empty parts", async () => {
    const view = render(CountryCombobox, { props: { options: [], status: "loading" } });
    combobox().focus();
    await userEvent.keyboard("{ArrowDown}");
    await screen.findByRole("listbox");

    expect(listbox().getAttribute("aria-busy")).toBe("true");
    expect(screen.getByText("Loading countries...")).toBeTruthy();
    expect(screen.getByText("Searching...").dataset.status).toBe("loading");

    await view.rerender({ options: [], status: "error" });
    expect(listbox().hasAttribute("aria-busy")).toBe(false);
    expect(screen.getByText("Failed to load countries")).toBeTruthy();
    expect(screen.getByText("Could not load results").dataset.status).toBe("error");

    await view.rerender({ options: COUNTRIES.slice(0, 2), status: "idle" });
    expect(listbox().hasAttribute("aria-busy")).toBe(false);
    expect(screen.getByText("2 countries")).toBeTruthy();
    expect(screen.queryByText("No countries found")).toBeNull();
  });

  test("a chosen value whose option is not rendered shows its label from itemToLabel and survives async replacement", async () => {
    const view = render(CountryCombobox, {
      props: {
        options: [],
        modelValue: "JOKI-9",
        itemToLabel: (value: string) => (value === "JOKI-9" ? "JOKI-9: Components" : value),
      },
    });
    expect(combobox().value).toBe("JOKI-9: Components");

    await view.rerender({
      options: [{ value: "JOKI-66", label: "JOKI-66: Combobox" }],
      modelValue: "JOKI-9",
      itemToLabel: (value: string) => (value === "JOKI-9" ? "JOKI-9: Components" : value),
    });
    await userEvent.type(combobox(), "66");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(combobox().value).toBe("JOKI-9: Components");
  });

  test("useAsyncOptions aborts superseded requests, remembers chosen label across queries, and triggers loadMore at last option and on error retry", async () => {
    const requests: { query: string; page: number; signal: AbortSignal; defer: ReturnType<typeof deferred<{ items: IssueItem[]; hasMore: boolean }>> }[] = [];
    const load: AsyncOptionsLoader<IssueItem> = (query, { signal, page }) => {
      const defer = deferred<{ items: IssueItem[]; hasMore: boolean }>();
      requests.push({ query, page, signal, defer });
      return defer.promise;
    };

    render(AsyncIssueCombobox, { props: { load, debounce: 0 } });
    const input = combobox("Parent issue");

    await userEvent.type(input, "a");
    await screen.findByRole("listbox");
    expect(requests).toHaveLength(1);
    expect(listbox().getAttribute("aria-busy")).toBe("true");

    await userEvent.type(input, "b");
    expect(requests).toHaveLength(2);
    expect(requests[0]!.signal.aborted).toBe(true);
    expect(requests[1]!.signal.aborted).toBe(false);

    requests[0]!.defer.resolve({ items: [{ value: "stale", label: "Stale issue" }], hasMore: false });
    await nextTick();
    expect(optionLabels()).toEqual([]);

    requests[1]!.defer.resolve({
      items: [
        { value: "JOKI-1", label: "Issue 1" },
        { value: "JOKI-2", label: "Issue 2" },
      ],
      hasMore: true,
    });
    await waitFor(() => expect(optionLabels()).toEqual(["Issue 1", "Issue 2"]));
    expect(listbox().hasAttribute("aria-busy")).toBe(false);

    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel("Parent issue")).toBe("Issue 2"));
    await waitFor(() => expect(requests).toHaveLength(3));
    expect(requests[2]!.page).toBe(1);
    expect(listbox().getAttribute("aria-busy")).toBe("true");

    await userEvent.keyboard("{ArrowUp}{ArrowDown}");
    expect(requests).toHaveLength(3);

    requests[2]!.defer.reject(new Error("network"));
    await waitFor(() => expect(screen.getByRole("status").dataset.status).toBe("error"));
    expect(listbox().hasAttribute("aria-busy")).toBe(false);

    await userEvent.keyboard("{ArrowUp}{ArrowDown}");
    await waitFor(() => expect(requests).toHaveLength(4));
    expect(requests[3]!.page).toBe(1);

    requests[3]!.defer.resolve({
      items: [{ value: "JOKI-3", label: "Issue 3" }],
      hasMore: false,
    });
    await waitFor(() => expect(optionLabels()).toEqual(["Issue 1", "Issue 2", "Issue 3"]));

    await userEvent.click(option("Issue 2"));
    await waitFor(() => expect(input.value).toBe("Issue 2"));

    await userEvent.clear(input);
    await userEvent.type(input, "other");
    const lastReq = requests.at(-1)!;
    lastReq.defer.resolve({ items: [{ value: "JOKI-99", label: "Other 99" }], hasMore: false });
    await waitFor(() => expect(optionLabels()).toEqual(["Other 99"]));

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(input.value).toBe("Issue 2");
  });

  test("useAsyncOptions supports immediate, minLength, debounce, reload, and prevents stale pagination after cancel", async () => {
    const calls: { query: string; page: number; signal: AbortSignal; defer: ReturnType<typeof deferred<{ items: IssueItem[]; hasMore: boolean }>> }[] = [];
    const load: AsyncOptionsLoader<IssueItem> = (query, { signal, page }) => {
      const defer = deferred<{ items: IssueItem[]; hasMore: boolean }>();
      calls.push({ query, page, signal, defer });
      return defer.promise;
    };

    const view1 = render(AsyncIssueCombobox, { props: { load, immediate: true, debounce: 10, minLength: 2 } });
    const input1 = within(view1.container).getByRole<HTMLInputElement>("combobox", { name: "Parent issue" });
    expect(calls).toHaveLength(0);
    await userEvent.type(input1, "a");
    expect(calls).toHaveLength(0);
    await userEvent.type(input1, "b");
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.query).toBe("ab");
    view1.unmount();

    calls.length = 0;
    const view2 = render(AsyncIssueCombobox, { props: { load, immediate: true, debounce: 0, minLength: 0 } });
    await waitFor(() => expect(calls).toHaveLength(1));
    calls[0]!.defer.resolve({ items: [{ value: "JOKI-1", label: "Issue 1" }], hasMore: true });

    const input2 = within(view2.container).getByRole<HTMLInputElement>("combobox", { name: "Parent issue" });
    await userEvent.type(input2, "x");
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]!.query).toBe("x");
    await userEvent.click(within(view2.container).getByRole("button", { name: "Cancel" }));
    expect(calls[1]!.signal.aborted).toBe(true);

    await userEvent.click(within(view2.container).getByRole("button", { name: "Load more" }));
    expect(calls).toHaveLength(2);

    await userEvent.click(within(view2.container).getByRole("button", { name: "Reload" }));
    await waitFor(() => expect(calls).toHaveLength(3));
    expect(calls[2]!.query).toBe("x");
    expect(calls[2]!.page).toBe(0);
    calls[2]!.defer.resolve({ items: [{ value: "JOKI-2", label: "Issue 2" }], hasMore: false });
    await waitFor(() => expect(calls[2]!.signal.aborted).toBe(false));
  });

  test("useAsyncOptions().error is null when clear and resets to null after recovery", async () => {
    let shouldFail = true;
    const load: AsyncOptionsLoader<IssueItem> = async () => {
      if (shouldFail) throw new Error("boom");
      return [{ value: "ok", label: "OK" }];
    };

    render(AsyncIssueCombobox, { props: { load, debounce: 0, minLength: 1 } });
    const errorOutput = () => screen.getByTestId("async-error").textContent;
    expect(errorOutput()).toBe("null");

    const input = combobox("Parent issue");
    await userEvent.type(input, "a");
    await waitFor(() => expect(errorOutput()).toBe("Error: boom"));

    shouldFail = false;
    await userEvent.click(screen.getByRole("button", { name: "Reload" }));
    await waitFor(() => expect(errorOutput()).toBe("null"));

    await userEvent.clear(input);
    expect(errorOutput()).toBe("null");
  });
});

describe("JokiCombobox dynamic items while open", () => {
  test("reordering items keeps highlight and selection on their items and arrows follow the new order", async () => {
    const view = render(CountryCombobox, { props: { options: COUNTRIES, modelValue: "fr" } });
    combobox().focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Australia"));

    await view.rerender({ options: REVERSED, modelValue: "fr" });
    await waitFor(() => expect(optionLabels()).toEqual(REVERSED.map((item) => item.label)));
    expect(activeOptionLabel()).toBe("Australia");
    expect(option("France").getAttribute("aria-selected")).toBe("true");

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Argentina"));
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Austria"));
  });

  test("removing the highlighted item clears highlight without dangling aria-activedescendant and lets arrows start over", async () => {
    const chosen = shallowRef<string | null>("fr");
    const view = render(CountryCombobox, {
      props: {
        options: COUNTRIES,
        modelValue: chosen.value,
        "onUpdate:modelValue": (next: string | null) => {
          chosen.value = next;
          void view.rerender({ options: REPLACED, modelValue: next });
        },
      },
    });
    combobox().focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Australia"));

    await view.rerender({ options: REPLACED, modelValue: chosen.value });
    await waitFor(() => expect(optionLabels()).toEqual(REPLACED.map((item) => item.label)));
    expect(combobox().hasAttribute("aria-activedescendant")).toBe(false);
    expect(screen.queryByRole("listbox")).not.toBeNull();

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Spain"));
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await waitFor(() => expect(combobox().value).toBe("Italy"));
    expect(chosen.value).toBe("it");
  });
});

describe("JokiCombobox groups, field, form, SSR/hydration, and out-of-root", () => {
  test("groups sit inside role=group named by their JokiComboboxGroupLabel", async () => {
    render(CountryCombobox, { props: { options: COUNTRIES, grouped: true } });
    combobox().focus();
    await userEvent.keyboard("{ArrowDown}");
    const europe = await screen.findByRole("group", { name: "Europe" });
    expect(within(europe).getAllByRole("option").map((el) => el.textContent?.trim())).toEqual([
      "Austria",
      "Belgium",
      "Denmark",
      "France",
      "Germany",
    ]);
  });

  test("integrates with JokiField, form submission, required validation, disabled fieldset, and reset", async () => {
    const view = render(ComboboxInField, { props: { options: COUNTRIES, required: true } });
    const input = combobox();
    await waitFor(() => expect(input.getAttribute("aria-describedby")).toBeTruthy());

    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.getByRole("status", { name: "Submitted" }).textContent).toBe("");

    await userEvent.click(input);
    await userEvent.click(option("France"));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByRole("status", { name: "Submitted" }).textContent).toBe("country=fr"));

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(input.value).toBe(""));

    await view.rerender({ options: COUNTRIES, initialValue: "fr", fieldsetDisabled: true });
    await waitFor(() => expect(input.disabled).toBe(true));
    const form = document.querySelector("form")!;
    expect([...new FormData(form).entries()]).toEqual([]);
  });

  test("distinguishes numeric and string option values (1 vs '1') in selection, highlighting, emission, and label", async () => {
    const items = [
      { value: 1, label: "Number One" },
      { value: "1", label: "String One" },
    ] as const;
    const view = render(TypedComboboxFixture, { props: { items } });
    const input = combobox("Choice");

    await userEvent.click(input);
    await screen.findByRole("listbox");

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(option("Number One").hasAttribute("data-highlighted")).toBe(true));
    expect(option("String One").hasAttribute("data-highlighted")).toBe(false);

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(option("String One").hasAttribute("data-highlighted")).toBe(true));
    expect(option("Number One").hasAttribute("data-highlighted")).toBe(false);

    await userEvent.click(option("String One"));
    await waitFor(() => expect(input.value).toBe("String One"));
    expect(view.emitted("proposed")).toEqual([["1"]]);

    await userEvent.click(input);
    await screen.findByRole("listbox");
    expect(option("String One").getAttribute("aria-selected")).toBe("true");
    expect(option("String One").dataset.state).toBe("checked");
    expect(option("Number One").getAttribute("aria-selected")).toBe("false");
    expect(option("Number One").dataset.state).toBe("unchecked");

    await userEvent.click(option("Number One"));
    await waitFor(() => expect(input.value).toBe("Number One"));
    expect(view.emitted("proposed")).toEqual([["1"], [1]]);
  });

  test("a required combobox with an empty-string option reports valid and submits the empty value", async () => {
    const items = [
      { value: "", label: "All countries" },
      { value: "fr", label: "France" },
    ] as const;
    render(TypedComboboxFixture, { props: { items, required: true, name: "country" } });
    const form = document.querySelector("form")!;
    const input = combobox("Choice");

    expect(form.checkValidity()).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.getByRole("status", { name: "Submitted" }).textContent).toBe("");

    await userEvent.click(input);
    await userEvent.click(option("All countries"));
    await waitFor(() => expect(input.value).toBe("All countries"));
    expect(form.checkValidity()).toBe(true);

    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByRole("status", { name: "Submitted" }).textContent).toBe("country="));
  });

  test("reconciles the displayed query when a controlled parent declines a commit after typing", async () => {
    const items = [
      { value: "fr", label: "France" },
      { value: "de", label: "Germany" },
    ] as const;
    const view = render(TypedComboboxFixture, {
      props: { items, initialValue: "fr", decline: true },
    });
    const input = combobox("Choice");
    expect(input.value).toBe("France");

    await userEvent.clear(input);
    await userEvent.type(input, "Ger");
    await userEvent.click(option("Germany"));
    await waitFor(() => expect(input.value).toBe("France"));
    expect(view.emitted("proposed")).toEqual([[null], ["de"]]);
  });

  test("SSR renders chosen label without layout reads and hydrates interactively", async () => {
    const props = {
      options: COUNTRIES,
      modelValue: "fr",
      name: "country",
    };
    const html = await renderToHtml("./fixtures/CountryCombobox.vue", props);
    expect(html).toContain('role="combobox"');
    expect(html).toContain('value="France"');
    expect(html).toContain('name="country"');

    const hydrated = await hydrate(CountryCombobox, { html, props });
    const input = within(hydrated.container).getByRole<HTMLInputElement>("combobox", { name: "Country" });
    expect(input.value).toBe("France");

    input.focus();
    await userEvent.keyboard("{ArrowDown}");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(input.value).toBe("Australia"));
  });

  test("parts used outside their root throw a helpful error", () => {
    const cases: readonly [string, unknown, Record<string, unknown> | undefined][] = [
      ["<JokiComboboxInput> must be used inside <JokiCombobox>", JokiComboboxInput, undefined],
      ["<JokiComboboxTrigger> must be used inside <JokiCombobox>", JokiComboboxTrigger, undefined],
      ["<JokiComboboxClear> must be used inside <JokiCombobox>", JokiComboboxClear, undefined],
      ["<JokiComboboxContent> must be used inside <JokiCombobox>", JokiComboboxContent, undefined],
      ["<JokiComboboxList> must be used inside <JokiCombobox>", JokiComboboxList, undefined],
      ["<JokiComboboxOption> must be used inside <JokiCombobox>", JokiComboboxOption, { index: 0 }],
      ["<JokiComboboxGroup> must be used inside <JokiCombobox>", JokiComboboxGroup, undefined],
      ["<JokiComboboxGroupLabel> must be used inside <JokiComboboxGroup>", JokiComboboxGroupLabel, undefined],
      ["<JokiComboboxEmpty> must be used inside <JokiCombobox>", JokiComboboxEmpty, undefined],
      ["<JokiComboboxStatus> must be used inside <JokiCombobox>", JokiComboboxStatus, undefined],
    ];
    for (const [message, Component, props] of cases) {
      expect(() => render(Component as never, props ? { props } : undefined)).toThrow(message);
    }
  });
});

describe("JokiCombobox against its WAI-ARIA patterns, left to right and right to left", () => {
  test("passes the combobox pattern check", async () => {
    await checkPatternInBothDirections("combobox", async (container) => {
      render(CountryCombobox, { container, props: { options: COUNTRIES } });
    });
  });

  test("open listbox passes the listbox pattern check", async () => {
    await checkPatternInBothDirections("listbox", async (container) => {
      render(CountryCombobox, { container, props: { options: COUNTRIES } });
      within(container).getByRole("combobox", { name: "Country" }).focus();
      await userEvent.keyboard("{ArrowDown}");
    });
  });
});
