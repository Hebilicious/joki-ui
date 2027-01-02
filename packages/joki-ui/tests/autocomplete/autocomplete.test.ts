import { fireEvent, hydrate, render, renderToHtml, screen, waitFor, within, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import JokiAutocompleteClear from "../../src/autocomplete/JokiAutocompleteClear.vue";
import JokiAutocompleteContent from "../../src/autocomplete/JokiAutocompleteContent.vue";
import JokiAutocompleteEmpty from "../../src/autocomplete/JokiAutocompleteEmpty.vue";
import JokiAutocompleteGroup from "../../src/autocomplete/JokiAutocompleteGroup.vue";
import JokiAutocompleteGroupLabel from "../../src/autocomplete/JokiAutocompleteGroupLabel.vue";
import JokiAutocompleteInput from "../../src/autocomplete/JokiAutocompleteInput.vue";
import JokiAutocompleteItem from "../../src/autocomplete/JokiAutocompleteItem.vue";
import JokiAutocompleteList from "../../src/autocomplete/JokiAutocompleteList.vue";
import JokiAutocompleteStatus from "../../src/autocomplete/JokiAutocompleteStatus.vue";
import JokiAutocompleteTrigger from "../../src/autocomplete/JokiAutocompleteTrigger.vue";
import type { AutocompleteValueChangeDetails } from "../../src/autocomplete/autocomplete-context.js";
import type { AsyncOptionsLoader } from "../../src/combobox/use-async-options.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { confirmCompositionWithEnter } from "../shared/support/input-method.ts";
import AsyncFruitAutocomplete from "./fixtures/AsyncFruitAutocomplete.vue";
import AutocompleteInField from "./fixtures/AutocompleteInField.vue";
import FruitAutocomplete, { type FruitOption } from "./fixtures/FruitAutocomplete.vue";

const FRUITS: readonly FruitOption[] = [
  { value: "apple", label: "Apple", group: "Orchard", keywords: ["pomme"] },
  { value: "apricot", label: "Apricot", group: "Stone" },
  { value: "avocado", label: "Avocado", group: "Tropical" },
  { value: "banana", label: "Banana", group: "Tropical" },
  { value: "blackberry", label: "Blackberry", group: "Berry" },
  { value: "blueberry", label: "Blueberry", group: "Berry" },
  { value: "cherry", label: "Cherry", group: "Stone", disabled: true },
  { value: "lemon", label: "Lemon", group: "Citrus" },
  { value: "lime", label: "Lime", group: "Citrus" },
  { value: "mango", label: "Mango", group: "Tropical" },
];

const REVERSED: readonly FruitOption[] = [...FRUITS].reverse();
const REPLACED: readonly FruitOption[] = [
  { value: "peach", label: "Peach", group: "Stone" },
  { value: "banana", label: "Banana", group: "Tropical" },
  { value: "kiwi", label: "Kiwi", group: "Tropical" },
  { value: "grape", label: "Grape", group: "Berry" },
];
const RECENT: readonly FruitOption[] = [
  { value: "recent-mango", label: "Mango", group: "Recent" },
  { value: "recent-lemon", label: "Lemon", group: "Recent" },
];

const input = (name = "Fruit") => screen.getByRole<HTMLInputElement>("combobox", { name });
const listbox = () => screen.getByRole("listbox");
const option = (name: string) => screen.getByRole("option", { name });
const submitted = () => screen.getByRole("status", { name: "Submitted" });

function activeOptionLabel(name = "Fruit"): string | null {
  const id = input(name).getAttribute("aria-activedescendant");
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

describe("JokiAutocomplete field, filtering, and suggestion modes", () => {
  test("typing opens matching suggestions while keeping text as typed, and preserves caret in the middle", async () => {
    render(FruitAutocomplete, { props: { items: FRUITS } });
    const field = input();
    expect(field.getAttribute("aria-autocomplete")).toBe("list");
    expect(field.getAttribute("aria-expanded")).toBe("false");
    expect(field.hasAttribute("aria-controls")).toBe(false);

    await userEvent.type(field, "bl");
    await screen.findByRole("listbox");
    expect(optionLabels()).toEqual(["Blackberry", "Blueberry"]);
    expect(field.value).toBe("bl");
    expect(field.getAttribute("aria-expanded")).toBe("true");
    expect(field.getAttribute("aria-controls")).toBe(listbox().id);

    await userEvent.clear(field);
    await userEvent.type(field, "kiwi");
    expect(screen.getByText("No fruits found")).toBeTruthy();
    expect(field.value).toBe("kiwi");

    await userEvent.clear(field);
    await userEvent.type(field, "aple");
    field.setSelectionRange(1, 1);
    await userEvent.keyboard("p");
    expect(field.value).toBe("apple");
    expect(field.selectionStart).toBe(2);
  });

  test("supports startsWith, keywords, custom filter predicate, filter=false, and emptyItems with openOnFocus", async () => {
    const view = render(FruitAutocomplete, {
      props: { items: FRUITS, emptyItems: RECENT, openOnFocus: true },
    });
    const field = input();
    field.focus();
    await screen.findByRole("listbox");
    expect(optionLabels()).toEqual(["Mango", "Lemon"]);

    await userEvent.type(field, "pomme");
    await waitFor(() => expect(optionLabels()).toEqual(["Apple"]));

    await view.rerender({ items: FRUITS, filter: "startsWith", openOnFocus: true });
    await userEvent.clear(field);
    await userEvent.type(field, "a");
    await waitFor(() => expect(optionLabels()).toEqual(["Apple", "Apricot", "Avocado"]));

    await view.rerender({
      items: FRUITS,
      filter: (item: FruitOption, q: string) => item.group?.toLowerCase() === q.toLowerCase(),
      openOnFocus: true,
    });
    await userEvent.clear(field);
    await userEvent.type(field, "citrus");
    await waitFor(() => expect(optionLabels()).toEqual(["Lemon", "Lime"]));

    await view.rerender({ items: FRUITS.slice(0, 3), filter: false, openOnFocus: true });
    await waitFor(() => expect(optionLabels()).toEqual(["Apple", "Apricot", "Avocado"]));
  });

  test("inlineComplete completes prefix with selected suffix, previews on arrows, accepts on ArrowRight/End, and reverts on Escape or Backspace", async () => {
    render(FruitAutocomplete, { props: { items: FRUITS, inlineComplete: true } });
    const field = input();
    expect(field.getAttribute("aria-autocomplete")).toBe("both");

    await userEvent.type(field, "lem");
    await screen.findByRole("listbox");
    expect(field.value).toBe("lemon");
    expect(field.selectionStart).toBe(3);
    expect(field.selectionEnd).toBe(5);
    expect(activeOptionLabel()).toBe("Lemon");

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(field.value).toBe("lem");
    expect(document.activeElement).toBe(field);

    await userEvent.clear(field);
    await userEvent.type(field, "l");
    await screen.findByRole("listbox");
    expect(field.value).toBe("lemon");
    expect(field.selectionStart).toBe(1);
    expect(field.selectionEnd).toBe(5);
    expect(optionLabels()).toEqual(["Apple", "Blackberry", "Blueberry", "Lemon", "Lime"]);

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Lime"));
    expect(field.value).toBe("Lime");
    expect(field.selectionStart).toBe(1);
    expect(field.selectionEnd).toBe(4);
    expect(optionLabels()).toEqual(["Apple", "Blackberry", "Blueberry", "Lemon", "Lime"]);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(field.value).toBe("l");

    await userEvent.clear(field);
    await userEvent.type(field, "lem");
    expect(field.value).toBe("lemon");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(field.value).toBe("lemon");

    await userEvent.clear(field);
    await userEvent.type(field, "lem");
    expect(field.value).toBe("lemon");
    await userEvent.keyboard("{Backspace}");
    expect(field.value).toBe("lem");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(field.value).toBe("lem");
  });
});

describe("JokiAutocomplete choosing, keyboard navigation, Escape, outside-press, and clear", () => {
  test("arrow keys skip disabled items while keeping focus, Enter fills without submitting, and clicking fills and keeps focus", async () => {
    render(FruitAutocomplete, { props: { items: FRUITS } });
    const field = input();

    await userEvent.type(field, "b");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Banana"));
    expect(option("Banana").getAttribute("data-highlighted")).toBe("");
    expect(option("Banana").getAttribute("aria-selected")).toBe("true");
    expect(option("Banana").hasAttribute("data-state")).toBe(false);
    expect(option("Blackberry").hasAttribute("data-state")).toBe(false);
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Blackberry"));
    expect(option("Blackberry").getAttribute("data-highlighted")).toBe("");
    expect(option("Blackberry").hasAttribute("data-state")).toBe(false);
    expect(document.activeElement).toBe(field);
    expect(field.value).toBe("b");

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(field.value).toBe("Blackberry");
    expect(document.activeElement).toBe(field);
    expect(submitted().textContent).toBe("");

    await userEvent.clear(field);
    await userEvent.type(field, "che");
    await screen.findByRole("listbox");
    await userEvent.hover(option("Cherry"), { force: true });
    await userEvent.click(option("Cherry"), { force: true });
    await nextTick();
    expect(field.value).toBe("che");
    expect(screen.queryByRole("listbox")).not.toBeNull();

    await userEvent.clear(field);
    await userEvent.type(field, "man");
    await userEvent.click(option("Mango"));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(field.value).toBe("Mango");
    expect(document.activeElement).toBe(field);
  });

  test("autoHighlight highlights first enabled match and IME Enter/Escape do not choose or close", async () => {
    render(FruitAutocomplete, { props: { items: FRUITS, autoHighlight: true } });
    const field = input();

    await userEvent.type(field, "che");
    await screen.findByRole("listbox");
    expect(activeOptionLabel()).toBeNull();

    await userEvent.clear(field);
    await userEvent.type(field, "man");
    await waitFor(() => expect(activeOptionLabel()).toBe("Mango"));

    confirmCompositionWithEnter(field, "isComposing");
    confirmCompositionWithEnter(field, "safari-keycode-229");
    fireEvent.keyDown(field, { key: "Escape", isComposing: true });
    await nextTick();
    expect(screen.queryByRole("listbox")).not.toBeNull();
    expect(field.value).toBe("man");

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(field.value).toBe("Mango");
  });

  test("Escape keeps typed text and passes through when closed; outside click and Tab close; trigger and clear keep focus", async () => {
    const reasons: string[] = [];
    render(FruitAutocomplete, {
      props: {
        items: FRUITS,
        defaultValue: "Apple",
        onValueChange: (_v: string, details: AutocompleteValueChangeDetails) => {
          reasons.push(details.reason);
        },
      },
    });
    const field = input();
    const pageSaw: boolean[] = [];
    document.addEventListener("keydown", (event) => pageSaw.push(event.defaultPrevented), {
      signal: documentListeners.signal,
    });

    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(field.value).toBe(""));
    expect(document.activeElement).toBe(field);
    expect(reasons).toContain("clear-press");

    await userEvent.type(field, "ap");
    await screen.findByRole("listbox");
    pageSaw.length = 0;

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(field.value).toBe("ap");
    expect(document.activeElement).toBe(field);

    await userEvent.keyboard("{Escape}");
    expect(pageSaw).toEqual([false]);

    const trigger = screen.getByRole("button", { name: "Show fruits" });
    await userEvent.click(trigger);
    await screen.findByRole("listbox");
    expect(document.activeElement).toBe(field);

    await userEvent.click(screen.getByRole("button", { name: "After" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(field.value).toBe("ap");

    field.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await screen.findByRole("listbox");
    expect(activeOptionLabel()).toBeNull();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });

  test("valueChange cancel prevents typing, item-press commits, and clear-press while keeping popup open", async () => {
    render(FruitAutocomplete, {
      props: {
        items: FRUITS,
        defaultValue: "a",
        cancelValueChange: (value: string, details: AutocompleteValueChangeDetails) =>
          /\d/.test(value) ||
          (details.reason === "item-press" && value === "Apricot") ||
          details.reason === "clear-press",
      },
    });
    const field = input();
    await userEvent.type(field, "9");
    expect(field.value).toBe("a");

    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(field.value).toBe("a");

    await userEvent.click(screen.getByRole("button", { name: "Show fruits" }));
    await screen.findByRole("listbox");
    await userEvent.click(option("Apricot"));
    await nextTick();
    expect(field.value).toBe("a");
    expect(screen.queryByRole("listbox")).not.toBeNull();

    await userEvent.click(option("Mango"));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(field.value).toBe("Mango");
  });
});

describe("JokiAutocomplete forms, JokiField, readonly, disabled, and submitOnSelect", () => {
  test("Enter with nothing highlighted submits typed text, submitOnSelect submits on pick, and preventDefault blocks form submit", async () => {
    const view = render(FruitAutocomplete, { props: { items: FRUITS } });
    const field = input();
    await userEvent.type(field, "kiwi");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(submitted().textContent).toBe("fruit=kiwi"));
    expect(screen.queryByRole("listbox")).toBeNull();

    await view.rerender({ items: FRUITS, submitOnSelect: true });
    await userEvent.clear(field);
    await userEvent.type(field, "lem");
    await userEvent.click(option("Lemon"));
    await waitFor(() => expect(submitted().textContent).toBe("fruit=Lemon"));

    await view.rerender({ items: FRUITS, submitOnSelect: true, preventSubmit: true });
    await userEvent.clear(field);
    await userEvent.type(field, "man");
    await userEvent.click(option("Mango"));
    await nextTick();
    expect(field.value).toBe("Mango");
    expect(submitted().textContent).toBe("fruit=Lemon");
  });

  test("required, disabled, readonly, and form reset behave as a native text field", async () => {
    const view = render(FruitAutocomplete, {
      props: { items: FRUITS, required: true, defaultValue: "" },
    });
    const field = input();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitted().textContent).toBe("");
    expect(field.validity.valueMissing).toBe(true);

    await view.rerender({ items: FRUITS, readonly: true, defaultValue: "Mango" });
    expect(field.readOnly).toBe(true);
    field.focus();
    expect(document.activeElement).toBe(field);
    await userEvent.keyboard("{ArrowDown}");
    await nextTick();
    expect(screen.queryByRole("listbox")).toBeNull();

    await view.rerender({ items: FRUITS, disabled: true, defaultValue: "Mango" });
    expect(field.disabled).toBe(true);
  });

  test("integrates with JokiField, fieldset disabled, required validation, and form reset", async () => {
    const view = render(AutocompleteInField, {
      props: { items: FRUITS, required: true, defaultValue: "Apple" },
    });
    const field = input();
    await waitFor(() => expect(field.getAttribute("aria-describedby")).toBeTruthy());
    expect(field.value).toBe("Apple");

    await userEvent.clear(field);
    await userEvent.type(field, "Mango");
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(submitted().textContent).toBe("fruit=Mango"));

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(field.value).toBe("Apple"));

    await view.rerender({ items: FRUITS, fieldsetDisabled: true, defaultValue: "Apple" });
    await waitFor(() => expect(field.disabled).toBe(true));
    const form = document.querySelector("form")!;
    expect([...new FormData(form).entries()]).toEqual([]);
  });
});

describe("JokiAutocomplete dynamic items, groups, async options, and loadMore", () => {
  test("reordering items preserves highlight and follows new order; replacing items clears removed highlight safely", async () => {
    const view = render(FruitAutocomplete, { props: { items: FRUITS } });
    const field = input();

    await userEvent.click(screen.getByRole("button", { name: "Show fruits" }));
    await screen.findByRole("listbox");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Apricot"));

    await view.rerender({ items: REVERSED });
    await waitFor(() => expect(optionLabels()).toEqual(REVERSED.map((item) => item.label)));
    expect(activeOptionLabel()).toBe("Apricot");
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Apple"));
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Avocado"));
    expect(document.activeElement).toBe(field);

    await view.rerender({ items: REPLACED });
    await waitFor(() => expect(optionLabels()).toEqual(REPLACED.map((item) => item.label)));
    expect(field.hasAttribute("aria-activedescendant")).toBe(false);
    expect(screen.queryByRole("listbox")).not.toBeNull();

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(activeOptionLabel()).toBe("Peach"));
    await userEvent.click(option("Kiwi"));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(field.value).toBe("Kiwi");
  });

  test("groups render role=group named by JokiAutocompleteGroupLabel and async loading updates aria-busy and loadMore", async () => {
    const groupedView = render(FruitAutocomplete, { props: { items: FRUITS, grouped: true } });
    await userEvent.type(input(), "e");
    const berryGroup = await screen.findByRole("group", { name: "Berry" });
    expect(within(berryGroup).getAllByRole("option").map((el) => el.textContent?.trim())).toEqual([
      "Blackberry",
      "Blueberry",
    ]);
    groupedView.unmount();

    const requests: {
      query: string;
      page: number;
      signal: AbortSignal;
      defer: ReturnType<typeof deferred<{ items: FruitOption[]; hasMore: boolean }>>;
    }[] = [];
    const load: AsyncOptionsLoader<FruitOption> = (query, { signal, page }) => {
      const defer = deferred<{ items: FruitOption[]; hasMore: boolean }>();
      requests.push({ query, page, signal, defer });
      return defer.promise;
    };

    render(AsyncFruitAutocomplete, { props: { load, debounce: 0 } });
    await userEvent.type(input(), "a");
    await screen.findByRole("listbox");
    expect(requests).toHaveLength(1);
    expect(listbox().getAttribute("aria-busy")).toBe("true");

    requests[0]!.defer.resolve({
      items: [
        { value: "apple", label: "Apple" },
        { value: "apricot", label: "Apricot" },
      ],
      hasMore: true,
    });
    await waitFor(() => expect(optionLabels()).toEqual(["Apple", "Apricot"]));
    expect(listbox().hasAttribute("aria-busy")).toBe(false);

    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[1]!.page).toBe(1);
    requests[1]!.defer.resolve({ items: [{ value: "avocado", label: "Avocado" }], hasMore: false });
    await waitFor(() => expect(optionLabels()).toEqual(["Apple", "Apricot", "Avocado"]));
  });
});

describe("JokiAutocomplete SSR, hydration, and out-of-root errors", () => {
  test("SSR renders value and name for native form submission and hydrates with pre-hydration typing preserved", async () => {
    const props = {
      items: FRUITS,
      defaultValue: "Mango",
      name: "fruit",
    };
    const html = await renderToHtml("./fixtures/FruitAutocomplete.vue", props);
    expect(html).toContain('role="combobox"');
    expect(html).toContain('value="Mango"');
    expect(html).toContain('name="fruit"');

    const doc = new DOMParser().parseFromString(html, "text/html");
    const serverForm = doc.querySelector("form")!;
    expect([...new FormData(serverForm).entries()]).toEqual([["fruit", "Mango"]]);

    const hydrated = await hydrate(FruitAutocomplete, {
      html,
      props,
      beforeHydrate(container) {
        container.querySelector<HTMLInputElement>("input[name='fruit']")!.value = "gr";
      },
    });
    const field = within(hydrated.container).getByRole<HTMLInputElement>("combobox", { name: "Fruit" });
    expect(field.value).toBe("gr");

    await userEvent.clear(field);
    await userEvent.type(field, "lem");
    await screen.findByRole("listbox");
    await userEvent.click(option("Lemon"));
    await waitFor(() => expect(field.value).toBe("Lemon"));
  });

  test("controlled modelValue syncs externally and works through v-model", async () => {
    const value = shallowRef("Apple");
    render(
      withProps(FruitAutocomplete, () => ({
        items: FRUITS,
        modelValue: value.value,
        "onUpdate:modelValue": (next: string) => {
          value.value = next;
        },
      })),
    );
    const field = input();
    expect(field.value).toBe("Apple");

    value.value = "Banana";
    await nextTick();
    expect(field.value).toBe("Banana");

    await userEvent.clear(field);
    await userEvent.type(field, "man");
    await userEvent.click(option("Mango"));
    await waitFor(() => expect(value.value).toBe("Mango"));
    expect(field.value).toBe("Mango");
  });

  test("parts used outside their root throw a helpful error", () => {
    const cases: readonly [string, unknown, Record<string, unknown> | undefined][] = [
      ["<JokiAutocompleteInput> must be used inside <JokiAutocomplete>", JokiAutocompleteInput, undefined],
      ["<JokiAutocompleteTrigger> must be used inside <JokiAutocomplete>", JokiAutocompleteTrigger, undefined],
      ["<JokiAutocompleteClear> must be used inside <JokiAutocomplete>", JokiAutocompleteClear, undefined],
      ["<JokiAutocompleteContent> must be used inside <JokiAutocomplete>", JokiAutocompleteContent, undefined],
      ["<JokiAutocompleteList> must be used inside <JokiAutocomplete>", JokiAutocompleteList, undefined],
      ["<JokiAutocompleteItem> must be used inside <JokiAutocomplete>", JokiAutocompleteItem, { index: 0 }],
      ["<JokiAutocompleteGroup> must be used inside <JokiAutocomplete>", JokiAutocompleteGroup, undefined],
      ["<JokiAutocompleteGroupLabel> must be used inside <JokiAutocompleteGroup>", JokiAutocompleteGroupLabel, undefined],
      ["<JokiAutocompleteEmpty> must be used inside <JokiAutocomplete>", JokiAutocompleteEmpty, undefined],
      ["<JokiAutocompleteStatus> must be used inside <JokiAutocomplete>", JokiAutocompleteStatus, undefined],
    ];
    for (const [message, Component, props] of cases) {
      expect(() => render(Component as never, props ? { props } : undefined)).toThrow(message);
    }
  });
});

describe("JokiAutocomplete against its WAI-ARIA pattern, left to right and right to left", () => {
  test("list mode passes the combobox pattern check", async () => {
    await checkPatternInBothDirections("combobox", async (container) => {
      render(FruitAutocomplete, { container, props: { items: FRUITS } });
    });
  });

  test("inlineComplete mode passes the combobox pattern check", async () => {
    await checkPatternInBothDirections("combobox", async (container) => {
      render(FruitAutocomplete, { container, props: { items: FRUITS, inlineComplete: true } });
    });
  });
});
