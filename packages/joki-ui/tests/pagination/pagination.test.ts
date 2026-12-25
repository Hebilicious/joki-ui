import { cleanup, hydrate, render, renderToHtml, screen, waitFor, within, withProps } from "@joki-ui/vapor-testing";
import * as fc from "fast-check";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import {
  JokiPaginationEllipsis,
  JokiPaginationFirst,
  JokiPaginationItem,
  JokiPaginationLast,
  JokiPaginationLink,
  JokiPaginationList,
  JokiPaginationNext,
  JokiPaginationPrevious,
  paginationRange,
} from "../../src/index.js";
import { clampPage, pageCountOf } from "../../src/pagination/pagination-range.js";
import { confirmCompositionWithEnter } from "../shared/support/input-method.ts";
import PaginationPlayground from "./fixtures/PaginationPlayground.vue";

const nav = () => screen.getByRole("navigation", { name: "Results pages" });
const status = () => screen.getByRole("status", { name: "Last action" });
const stepNames = new Set(["First page", "Previous page", "Next page", "Last page"]);

function part(name: string | number, role: "button" | "link" = "button"): HTMLElement {
  return within(nav()).getByRole(role, { name: String(name) });
}

function currentPages(): string[] {
  return [...nav().querySelectorAll('[aria-current="page"]')].map((el) => el.textContent?.trim() ?? "");
}

function visibleRange(): string {
  return [...nav().querySelectorAll("li")]
    .map((li) => li.textContent?.trim() ?? "")
    .filter((text) => text !== "" && !["First", "Previous", "Next", "Last"].includes(text))
    .join(" ");
}

afterEach(() => {
  cleanup();
  if (window.location.hash) {
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }
});

describe("paginationRange invariants", () => {
  test("holds constant length, ascending valid page numbers, current-page membership, and no 1-page ellipsis across all inputs", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 60 }),
        fc.integer({ min: -5, max: 65 }),
        fc.integer({ min: 0, max: 4 }),
        fc.integer({ min: 0, max: 4 }),
        (pageCount, page, siblingCount, boundaryCount) => {
          const items = paginationRange({ page, pageCount, siblingCount, boundaryCount });
          const expectedLength = Math.min(pageCount, 2 * boundaryCount + 2 * siblingCount + 3);
          expect(items).toHaveLength(expectedLength);

          const expectedCurrent = Math.min(Math.max(Math.round(page), 1), pageCount);
          expect(items).toContain(expectedCurrent);

          const numbers = items.filter((item): item is number => typeof item === "number");
          expect(new Set(numbers).size).toBe(numbers.length);
          for (let i = 0; i < numbers.length; i++) {
            expect(numbers[i]).toBeGreaterThanOrEqual(1);
            expect(numbers[i]).toBeLessThanOrEqual(pageCount);
            if (i > 0) {
              expect(numbers[i]!).toBeGreaterThan(numbers[i - 1]!);
            }
          }

          for (let i = 0; i < items.length; i++) {
            const entry = items[i];
            if (entry === "ellipsis-start" || entry === "ellipsis-end") {
              const prev = i > 0 ? items[i - 1] : 0;
              const next = i + 1 < items.length ? items[i + 1] : pageCount + 1;
              if (typeof prev === "number" && typeof next === "number") {
                expect(next - prev).toBeGreaterThanOrEqual(3);
              }
            }
          }
        },
      ),
      { numRuns: 200 },
    );

    expect(paginationRange({ page: 1, pageCount: 0 })).toEqual([]);
    expect(pageCountOf(0, 10)).toBe(1);
    expect(pageCountOf(95, 10)).toBe(10);
    expect(pageCountOf(100, 0)).toBe(1);
    expect(clampPage(Number.NaN, 5)).toBe(1);
  });
});

describe("JokiPagination", () => {
  test("renders a named navigation landmark with a list, current page, ellipses, and range", () => {
    render(PaginationPlayground);
    expect(nav().tagName).toBe("NAV");
    expect(within(nav()).getByRole("list")).toBeTruthy();
    expect(currentPages()).toEqual(["1"]);
    expect(part(1).getAttribute("data-current")).toBe("");
    expect(part(2).hasAttribute("data-current")).toBe(false);
    expect(visibleRange()).toBe("1 2 3 4 5 … 10");

    const ellipses = nav().querySelectorAll('[aria-hidden="true"]');
    expect(ellipses).toHaveLength(1);
    expect(ellipses[0]?.textContent).toBe("…");
  });

  test("honors defaultPage and widens range with siblingCount and boundaryCount", () => {
    render(PaginationPlayground, {
      props: { pageCount: 20, defaultPage: 10, siblingCount: 2, boundaryCount: 2 },
    });
    expect(currentPages()).toEqual(["10"]);
    expect(visibleRange()).toBe("1 2 … 8 9 10 11 12 … 19 20");
    expect(nav().querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
  });

  test("clicking a page updates aria-current, range, and fires pageChange with item-press", async () => {
    render(PaginationPlayground);
    await userEvent.click(part(5));
    expect(currentPages()).toEqual(["5"]);
    expect(status().textContent).toBe("5:item-press");
    expect(visibleRange()).toBe("1 … 4 5 6 … 10");
  });

  for (const key of ["{Enter}", " "] as const) {
    test(`${key === " " ? "Space" : "Enter"} on a focused page navigates there`, async () => {
      render(PaginationPlayground);
      part(3).focus();
      await userEvent.keyboard(key);
      await waitFor(() => expect(currentPages()).toEqual(["3"]));
    });
  }

  test("IME composition Enter does not activate a custom pagination control", async () => {
    render(PaginationPlayground, { props: { controlAs: "span" } });
    const page3 = part(3);
    page3.focus();
    confirmCompositionWithEnter(page3);
    await nextTick();
    expect(currentPages()).toEqual(["1"]);
  });

  test("Next, Previous, First, and Last step and report their reasons", async () => {
    render(PaginationPlayground, { props: { defaultPage: 5 } });
    await userEvent.click(part("Next page"));
    expect(currentPages()).toEqual(["6"]);
    expect(status().textContent).toBe("6:next-press");

    await userEvent.click(part("Previous page"));
    await userEvent.click(part("Previous page"));
    expect(currentPages()).toEqual(["4"]);
    expect(status().textContent).toBe("4:previous-press");

    await userEvent.click(part("Last page"));
    expect(currentPages()).toEqual(["10"]);
    expect(status().textContent).toBe("10:last-press");

    await userEvent.click(part("First page"));
    expect(currentPages()).toEqual(["1"]);
    expect(status().textContent).toBe("1:first-press");
  });

  test("bounds mark First/Previous or Next/Last aria-disabled, remain focusable, and ignore clicks and keys", async () => {
    render(PaginationPlayground);
    for (const label of ["First page", "Previous page"]) {
      const btn = part(label);
      expect(btn.getAttribute("aria-disabled")).toBe("true");
      expect(btn.getAttribute("data-disabled")).toBe("");
      expect(btn.hasAttribute("disabled")).toBe(false);
      btn.focus();
      expect(document.activeElement).toBe(btn);
      await userEvent.click(btn, { force: true });
      await userEvent.keyboard("{Enter}");
      await userEvent.keyboard(" ");
    }
    expect(currentPages()).toEqual(["1"]);
    expect(status().textContent).toBe("");
    expect(screen.getByTestId("click-count").textContent).toBe("0");
    expect(part("Next page").hasAttribute("aria-disabled")).toBe(false);

    cleanup();
    render(PaginationPlayground, { props: { defaultPage: 10 } });
    for (const label of ["Next page", "Last page"]) {
      const btn = part(label);
      expect(btn.getAttribute("aria-disabled")).toBe("true");
      await userEvent.click(btn, { force: true });
    }
    expect(currentPages()).toEqual(["10"]);
    expect(visibleRange()).toBe("1 … 6 7 8 9 10");
  });

  test("single page disables every step control", () => {
    render(PaginationPlayground, { props: { pageCount: 1 } });
    expect(visibleRange()).toBe("1");
    for (const label of stepNames) {
      expect(part(label).getAttribute("aria-disabled")).toBe("true");
    }
  });

  test("root disabled blocks user interaction while exposed imperative methods still page", async () => {
    render(PaginationPlayground, { props: { disabled: true } });
    expect(nav().getAttribute("data-disabled")).toBe("");
    expect(part(2).getAttribute("aria-disabled")).toBe("true");
    expect(part("Next page").getAttribute("aria-disabled")).toBe("true");

    await userEvent.click(part(2), { force: true });
    await userEvent.click(part("Next page"), { force: true });
    expect(currentPages()).toEqual(["1"]);
    expect(status().textContent).toBe("");

    await userEvent.click(screen.getByRole("button", { name: "Jump to page 7" }));
    expect(currentPages()).toEqual(["7"]);
    expect(status().textContent).toBe("7:imperative");

    await userEvent.click(screen.getByRole("button", { name: "Imperative next" }));
    expect(currentPages()).toEqual(["8"]);
    expect(status().textContent).toBe("8:imperative");
  });

  test("total and pageSize compute pageCount and dynamically clamp when pageSize changes", async () => {
    const total = shallowRef(95);
    const pageSize = shallowRef(10);
    render(
      withProps(PaginationPlayground, () => ({
        total: total.value,
        pageSize: pageSize.value,
        defaultPage: 8,
      })),
    );
    expect(screen.getByTestId("meta").textContent).toBe("8/10/10");
    expect(currentPages()).toEqual(["8"]);

    pageSize.value = 25;
    await nextTick();
    expect(screen.getByTestId("meta").textContent).toBe("4/4/25");
    expect(currentPages()).toEqual(["4"]);
    expect(visibleRange()).toBe("1 2 3 4");
    expect(part("Next page").getAttribute("aria-disabled")).toBe("true");

    total.value = 0;
    await nextTick();
    expect(screen.getByTestId("meta").textContent).toBe("1/1/25");
    expect(visibleRange()).toBe("1");
  });

  test("getHref renders anchors with hrefs, disabled links without href, navigates, and holds step href across click", async () => {
    render(PaginationPlayground, { props: { links: true, defaultPage: 9 } });
    expect(within(nav()).queryByRole("link", { name: "3" })).toBeNull();
    expect(part(8, "link").getAttribute("href")).toBe("#page-8");
    expect(part(9, "link").getAttribute("aria-current")).toBe("page");
    expect(part("First page", "link").getAttribute("href")).toBe("#page-1");
    expect(part("Next page", "link").getAttribute("href")).toBe("#page-10");

    await userEvent.click(part("Next page", "link"));
    expect(window.location.hash).toBe("#page-10");
    expect(currentPages()).toEqual(["10"]);
    expect(status().textContent).toBe("10:next-press");

    await waitFor(() => {
      const nextLink = part("Next page", "link");
      expect(nextLink.hasAttribute("href")).toBe(false);
      expect(nextLink.getAttribute("role")).toBe("link");
      expect(nextLink.getAttribute("aria-disabled")).toBe("true");
      expect(nextLink.getAttribute("tabindex")).toBe("-1");
    });

    const page8 = part(8, "link");
    page8.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
    await nextTick();
    expect(currentPages()).toEqual(["10"]);
  });

  test("cancel() and caller click preventDefault() keep page unchanged and prevent link navigation", async () => {
    render(PaginationPlayground, { props: { cancelPage: 3 } });
    await userEvent.click(part(3));
    expect(currentPages()).toEqual(["1"]);
    await userEvent.click(part(2));
    expect(currentPages()).toEqual(["2"]);

    cleanup();
    render(PaginationPlayground, { props: { links: true, cancelPage: 3 } });
    await userEvent.click(part(3, "link"));
    expect(window.location.hash).not.toBe("#page-3");
    expect(currentPages()).toEqual(["1"]);

    cleanup();
    render(PaginationPlayground, { props: { links: true, preventClick: true } });
    await userEvent.click(part(2, "link"));
    expect(window.location.hash).not.toBe("#page-2");
    expect(currentPages()).toEqual(["1"]);
    expect(status().textContent).toBe("");
  });

  test("an out-of-range JokiPaginationLink clamps its href to match activation", async () => {
    render(PaginationPlayground, { props: { links: true, pageCount: 10, extraLinkPage: 999 } });
    const extra = part("Out of range page", "link");
    expect(extra.getAttribute("href")).toBe("#page-10");
    await userEvent.click(extra);
    expect(window.location.hash).toBe("#page-10");
    expect(currentPages()).toEqual(["10"]);
  });

  test("controlled v-model:page and v-model follow owner state and respect frozen owner", async () => {
    render(PaginationPlayground, { props: { controlled: true } });
    await userEvent.click(part(4));
    expect(currentPages()).toEqual(["4"]);
    await userEvent.click(part("Next page"));
    expect(currentPages()).toEqual(["5"]);

    cleanup();
    render(PaginationPlayground, { props: { controlledModel: true } });
    await userEvent.click(part(3));
    expect(currentPages()).toEqual(["3"]);

    cleanup();
    render(PaginationPlayground, { props: { controlled: true, freezeControlled: true } });
    await userEvent.click(part(4));
    expect(currentPages()).toEqual(["1"]);
  });

  test("preserves focus inside pagination when index-keyed items shift on page change", async () => {
    render(PaginationPlayground, { props: { keyByIndex: true } });
    const page5 = part(5);
    page5.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(currentPages()).toEqual(["5"]));
    await waitFor(() => {
      expect(nav().contains(document.activeElement)).toBe(true);
      expect(document.activeElement).not.toBe(document.body);
    });
  });

  test("supports custom element tags via as on root and controls", async () => {
    render(PaginationPlayground, { props: { asNav: "div", controlAs: "span" } });
    expect(nav().tagName).toBe("DIV");
    expect(nav().getAttribute("role")).toBe("navigation");

    const page3 = part(3);
    expect(page3.tagName).toBe("SPAN");
    expect(page3.getAttribute("role")).toBe("button");
    expect(page3.getAttribute("tabindex")).toBe("0");
    page3.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(currentPages()).toEqual(["3"]));

    part(4).focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(currentPages()).toEqual(["4"]));
  });

  test.each([
    { name: "JokiPaginationList", component: JokiPaginationList, props: undefined },
    { name: "JokiPaginationItem", component: JokiPaginationItem, props: undefined },
    { name: "JokiPaginationEllipsis", component: JokiPaginationEllipsis, props: undefined },
    { name: "JokiPaginationLink", component: JokiPaginationLink, props: { page: 1 } },
    { name: "JokiPaginationPrevious", component: JokiPaginationPrevious, props: undefined },
    { name: "JokiPaginationNext", component: JokiPaginationNext, props: undefined },
    { name: "JokiPaginationFirst", component: JokiPaginationFirst, props: undefined },
    { name: "JokiPaginationLast", component: JokiPaginationLast, props: undefined },
  ])("$name outside JokiPagination throws an actionable error", ({ name, component, props }) => {
    expect(() => render(component, props ? { props } : undefined)).toThrow(
      `<${name}> must be used inside <JokiPagination>`,
    );
  });
});

describe("JokiPagination on the server", () => {
  test("hydrates button pagination without mismatches and pages interactively", async () => {
    const props = { defaultPage: 5 };
    const html = await renderToHtml("./fixtures/PaginationPlayground.vue", props);
    const preview = document.createElement("div");
    preview.innerHTML = html;
    expect(preview.querySelector("nav")?.getAttribute("aria-label")).toBe("Results pages");
    expect(preview.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe("5");
    expect(preview.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);

    const { container } = await hydrate(PaginationPlayground, { html, props });
    expect(within(container).getByRole("button", { name: "5" }).getAttribute("aria-current")).toBe("page");
    await userEvent.click(within(container).getByRole("button", { name: "Next page" }));
    expect(within(container).getByRole("button", { name: "6" }).getAttribute("aria-current")).toBe("page");
  });

  test("renders links with hrefs on server, omits href on disabled bounds, and hydrates cleanly", async () => {
    const props = { links: true };
    const html = await renderToHtml("./fixtures/PaginationPlayground.vue", props);
    const preview = document.createElement("div");
    preview.innerHTML = html;

    const prevServer = preview.querySelector('[aria-label="Previous page"]');
    expect(prevServer?.tagName).toBe("A");
    expect(prevServer?.hasAttribute("href")).toBe(false);
    expect(prevServer?.getAttribute("role")).toBe("link");
    expect(prevServer?.getAttribute("aria-disabled")).toBe("true");
    expect(prevServer?.getAttribute("tabindex")).toBe("-1");

    const link2Server = preview.querySelector('a[href="#page-2"]');
    expect(link2Server?.textContent?.trim()).toBe("2");

    const { container } = await hydrate(PaginationPlayground, { html, props });
    expect(within(container).getByRole("link", { name: "2" }).getAttribute("href")).toBe("#page-2");
    expect(within(container).getByRole("link", { name: "Previous page" }).hasAttribute("href")).toBe(false);
    await userEvent.click(within(container).getByRole("link", { name: "2" }));
    expect(within(container).getByRole("link", { name: "2" }).getAttribute("aria-current")).toBe("page");
  });
});
