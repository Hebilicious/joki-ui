import { cleanup, hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import JokiHoverCardContent from "../../src/hover-card/JokiHoverCardContent.vue";
import JokiHoverCardTrigger from "../../src/hover-card/JokiHoverCardTrigger.vue";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { settle } from "../shared/support/pattern-run.ts";
import ProfileHoverCard from "./fixtures/ProfileHoverCard.vue";

const triggerLink = () => screen.getByRole("link", { name: "@ada" });
const beforeButton = () => screen.getByRole("button", { name: "Before" });
const afterButton = () => screen.getByRole("button", { name: "After" });
const cardRegion = () => screen.getByRole("region", { name: "Ada Lovelace" });
const queryCard = () => screen.queryByRole("region", { name: "Ada Lovelace" });
const openState = () => screen.getByTestId("open-state").textContent;
const lastAction = () => screen.getByTestId("last-action").textContent;

function pointerEvent(
  type: string,
  options: {
    pointerType?: string;
    clientX?: number;
    clientY?: number;
    relatedTarget?: EventTarget | null;
  } = {},
): PointerEvent {
  return new PointerEvent(type, {
    bubbles: true,
    pointerType: options.pointerType ?? "mouse",
    clientX: options.clientX ?? 0,
    clientY: options.clientY ?? 0,
    relatedTarget: options.relatedTarget ?? null,
  });
}

afterEach(() => {
  vi.useRealTimers();
  if (window.location.hash) {
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }
});

describe("JokiHoverCard, delays and safe-area pointer corridor", () => {
  test("opens after default 600 ms hover delay, leaves focus where it was, and closes after 300 ms close delay", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(ProfileHoverCard);
    beforeButton().focus();
    const link = triggerLink();

    link.dispatchEvent(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(599);
    await nextTick();
    expect(queryCard()).toBeNull();

    vi.advanceTimersByTime(1);
    await nextTick();
    await nextTick();
    const card = cardRegion();
    expect(card.dataset.state).toBe("open");
    expect(link.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(beforeButton());
    expect(lastAction()).toBe("open: trigger-hover");

    link.dispatchEvent(pointerEvent("pointerleave", { clientX: 5, clientY: 5 }));
    vi.advanceTimersByTime(299);
    await nextTick();
    expect(queryCard()).not.toBeNull();

    vi.advanceTimersByTime(1);
    await nextTick();
    expect(queryCard()).toBeNull();
    expect(link.getAttribute("aria-expanded")).toBe("false");
    expect(lastAction()).toBe("close: hover-leave");
  });

  test("leaving before the open delay cancels opening", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(ProfileHoverCard);
    const link = triggerLink();

    link.dispatchEvent(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(400);
    link.dispatchEvent(pointerEvent("pointerleave", { clientX: 5, clientY: 5 }));
    vi.advanceTimersByTime(1000);
    await nextTick();
    expect(queryCard()).toBeNull();
  });

  test("moving across the gap into the card stays open via the safe-area corridor, and leaving the corridor closes after closeDelay", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(ProfileHoverCard, { props: { placement: { side: "bottom", align: "center", offset: 12, padding: 8 } } });
    const link = triggerLink();

    link.dispatchEvent(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);
    await nextTick();
    await nextTick();
    const card = cardRegion();

    const triggerRect = link.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const midX = (triggerRect.left + triggerRect.right) / 2;
    const gapY = (triggerRect.bottom + cardRect.top) / 2;

    link.dispatchEvent(pointerEvent("pointerleave", { clientX: midX, clientY: triggerRect.bottom + 2 }));
    document.dispatchEvent(pointerEvent("pointermove", { clientX: midX, clientY: gapY }));
    vi.advanceTimersByTime(500);
    await nextTick();
    expect(queryCard()).not.toBeNull();

    card.dispatchEvent(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(500);
    await nextTick();
    expect(queryCard()).not.toBeNull();

    card.dispatchEvent(pointerEvent("pointerleave", { clientX: midX, clientY: gapY }));
    document.dispatchEvent(pointerEvent("pointermove", { clientX: 5, clientY: 5 }));
    vi.advanceTimersByTime(299);
    await nextTick();
    expect(queryCard()).not.toBeNull();

    vi.advanceTimersByTime(1);
    await nextTick();
    expect(queryCard()).toBeNull();
  });

  test("re-entering the card or trigger during closeDelay cancels closing", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(ProfileHoverCard);
    const link = triggerLink();

    link.dispatchEvent(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);
    await nextTick();
    const card = cardRegion();

    link.dispatchEvent(pointerEvent("pointerleave", { clientX: 5, clientY: 5 }));
    vi.advanceTimersByTime(200);
    card.dispatchEvent(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(500);
    await nextTick();
    expect(queryCard()).not.toBeNull();
  });
});

describe("JokiHoverCard, touch and pointer click", () => {
  test("touch hover and tap are ignored while following the link", async () => {
    render(ProfileHoverCard, { props: { openDelay: 0, closeDelay: 0 } });
    const link = triggerLink();

    link.dispatchEvent(pointerEvent("pointerenter", { pointerType: "touch" }));
    link.dispatchEvent(pointerEvent("pointerdown", { pointerType: "touch" }));
    link.focus();
    link.click();
    await settle();
    expect(window.location.hash).toBe("#ada");
    expect(queryCard()).toBeNull();
  });

  test("clicking the link follows it and does not open the card from focus", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(ProfileHoverCard, { props: { openDelay: 2000, focusDelay: 0 } });
    const link = triggerLink();

    await userEvent.click(link);
    expect(window.location.hash).toBe("#ada");
    vi.advanceTimersByTime(300);
    await nextTick();
    expect(queryCard()).toBeNull();
  });
});

describe("JokiHoverCard, keyboard focus, Tab flow, and Escape (WCAG 1.4.13)", () => {
  test("keyboard focus opens after the delay, leaving before the delay cancels it, and Enter follows the link", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(ProfileHoverCard, { props: { openDelay: 300 } });
    beforeButton().focus();

    await userEvent.tab();
    expect(document.activeElement).toBe(triggerLink());
    vi.advanceTimersByTime(150);
    await nextTick();
    expect(queryCard()).toBeNull();

    await userEvent.tab();
    expect(document.activeElement).toBe(afterButton());
    vi.advanceTimersByTime(500);
    await nextTick();
    expect(queryCard()).toBeNull();

    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(triggerLink());
    vi.advanceTimersByTime(299);
    await nextTick();
    expect(queryCard()).toBeNull();

    vi.advanceTimersByTime(1);
    await nextTick();
    expect(queryCard()).not.toBeNull();
    expect(document.activeElement).toBe(triggerLink());
    expect(lastAction()).toBe("open: trigger-focus");

    vi.useRealTimers();
    await userEvent.keyboard("{Enter}");
    expect(window.location.hash).toBe("#ada");
  });

  test("Tab flows from trigger into card controls, skips disabled controls with tabindex=0, Shift+Tab returns to trigger, and Tab past last control closes onto After", async () => {
    render(ProfileHoverCard, { props: { openDelay: 0, closeDelay: 0, disabledCardControl: true } });
    beforeButton().focus();

    await userEvent.tab();
    await screen.findByRole("region", { name: "Ada Lovelace" });
    expect(document.activeElement).toBe(triggerLink());

    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "View profile" }));

    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Follow" }));

    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "View profile" }));

    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(triggerLink());
    expect(queryCard()).not.toBeNull();

    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await waitFor(() => expect(queryCard()).toBeNull());
    expect(document.activeElement).toBe(afterButton());
    expect(lastAction()).toBe("close: focus-out");
  });

  test("Shift+Tab from trigger or Tab through a text-only card closes on focus loss", async () => {
    render(ProfileHoverCard, { props: { openDelay: 0, closeDelay: 0, textOnly: true } });
    beforeButton().focus();

    await userEvent.tab();
    await screen.findByRole("region", { name: "Ada Lovelace" });
    await userEvent.tab();
    await waitFor(() => expect(queryCard()).toBeNull());
    expect(document.activeElement).toBe(afterButton());

    await userEvent.tab({ shift: true });
    await screen.findByRole("region", { name: "Ada Lovelace" });
    await userEvent.tab({ shift: true });
    await waitFor(() => expect(queryCard()).toBeNull());
    expect(document.activeElement).toBe(beforeButton());
  });

  test("Escape always dismisses: when focus is elsewhere, on trigger, or inside the card without reopening", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(ProfileHoverCard, { props: { openDelay: 100, closeDelay: 100 } });
    beforeButton().focus();
    const link = triggerLink();

    link.dispatchEvent(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(100);
    await nextTick();
    expect(queryCard()).not.toBeNull();

    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(queryCard()).toBeNull();
    expect(document.activeElement).toBe(beforeButton());
    expect(lastAction()).toBe("close: escape-key");

    await userEvent.tab();
    vi.advanceTimersByTime(100);
    await nextTick();
    expect(queryCard()).not.toBeNull();
    expect(document.activeElement).toBe(link);

    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(queryCard()).toBeNull();
    expect(document.activeElement).toBe(link);
    expect(lastAction()).toBe("close: escape-key");

    link.dispatchEvent(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(100);
    await nextTick();
    expect(queryCard()).not.toBeNull();

    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "View profile" }));

    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(queryCard()).toBeNull();
    expect(document.activeElement).toBe(link);
    expect(lastAction()).toBe("close: escape-key");

    vi.advanceTimersByTime(500);
    await nextTick();
    expect(queryCard()).toBeNull();
  });

  test("window blur cancels a pending hover open and closes an open card, and outside press closes", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(ProfileHoverCard, { props: { openDelay: 300, closeDelay: 0 } });
    const link = triggerLink();

    link.dispatchEvent(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(150);
    window.dispatchEvent(new Event("blur"));
    vi.advanceTimersByTime(500);
    await nextTick();
    expect(queryCard()).toBeNull();

    vi.useRealTimers();
    link.dispatchEvent(pointerEvent("pointerenter"));
    await screen.findByRole("region", { name: "Ada Lovelace" });

    await userEvent.click(beforeButton());
    await waitFor(() => expect(queryCard()).toBeNull());
    expect(lastAction()).toBe("close: outside-press");

    link.dispatchEvent(pointerEvent("pointerenter"));
    await screen.findByRole("region", { name: "Ada Lovelace" });
    window.dispatchEvent(new Event("blur"));
    await waitFor(() => expect(queryCard()).toBeNull());
    expect(lastAction()).toBe("close: window-blur");
  });

  test("disabled prevents hover and focus opening while keeping the trigger link working", async () => {
    render(ProfileHoverCard, { props: { openDelay: 0, disabled: true } });
    const link = triggerLink();
    expect(link.hasAttribute("data-disabled")).toBe(true);

    link.dispatchEvent(pointerEvent("pointerenter"));
    await settle();
    expect(queryCard()).toBeNull();

    beforeButton().focus();
    await userEvent.tab();
    await settle();
    expect(document.activeElement).toBe(link);
    expect(queryCard()).toBeNull();

    await userEvent.click(link);
    expect(window.location.hash).toBe("#ada");
  });
});

describe("JokiHoverCard, positioning, exit presence, parts, and pattern", () => {
  test("opens below the link by default and on a requested side", async () => {
    const view = render(ProfileHoverCard, { props: { openDelay: 0 } });
    const link = triggerLink();
    link.dispatchEvent(pointerEvent("pointerenter"));
    const card = await screen.findByRole("region", { name: "Ada Lovelace" });
    await settle();
    expect(card.dataset.side).toBe("bottom");
    expect(card.getBoundingClientRect().top).toBeGreaterThanOrEqual(link.getBoundingClientRect().bottom - 1);
    view.unmount();

    render(ProfileHoverCard, { props: { openDelay: 0, placement: { side: "right", offset: 8, padding: 8 } } });
    const rightLink = triggerLink();
    rightLink.dispatchEvent(pointerEvent("pointerenter"));
    const rightCard = await screen.findByRole("region", { name: "Ada Lovelace" });
    await settle();
    expect(rightCard.dataset.side).toBe("right");
    expect(rightCard.getBoundingClientRect().left).toBeGreaterThanOrEqual(rightLink.getBoundingClientRect().right - 1);
  });

  test("stays mounted with data-state='closed' while its CSS exit transition runs, then unmounts", async () => {
    render(ProfileHoverCard, { props: { openDelay: 0, closeDelay: 0, animate: true } });
    const link = triggerLink();

    link.dispatchEvent(pointerEvent("pointerenter"));
    const card = await screen.findByRole("region", { name: "Ada Lovelace" });
    await settle();
    expect(card.dataset.state).toBe("open");

    link.dispatchEvent(pointerEvent("pointerleave", { clientX: 5, clientY: 5 }));
    await waitFor(() => expect(card.dataset.state).toBe("closed"));
    expect(card.isConnected).toBe(true);

    await waitFor(() => expect(queryCard()).toBeNull());
  });

  test("supports custom element via `as`, exposes focus(), and parts throw outside JokiHoverCard", async () => {
    render(ProfileHoverCard, { props: { triggerAs: "button" } });
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "@ada" });
    expect(button.type).toBe("button");

    await userEvent.click(screen.getByRole("button", { name: "Focus trigger" }));
    expect(document.activeElement).toBe(button);

    expect(() => render(JokiHoverCardTrigger)).toThrow("<JokiHoverCardTrigger> must be used inside <JokiHoverCard>");
    expect(() => render(JokiHoverCardContent)).toThrow("<JokiHoverCardContent> must be used inside <JokiHoverCard>");
  });

  test("passes the hover-card WAI-ARIA pattern check, left to right and right to left", async () => {
    await checkPatternInBothDirections("hover-card", async (container) => {
      render(ProfileHoverCard, { container, props: { openDelay: 0, closeDelay: 0 } });
      within(container).getByRole("button", { name: "Before" }).focus();
      await userEvent.tab();
      await within(container).findByRole("region", { name: "Ada Lovelace" });
    });
  });
});

describe("JokiHoverCard, SSR and hydration", () => {
  test("closed server HTML hydrates without mismatches and opens interactively afterward", async () => {
    const html = await renderToHtml("./fixtures/ProfileHoverCard.vue", { open: false, openDelay: 0, closeDelay: 0 });
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const ssrTrigger = parsed.querySelector<HTMLAnchorElement>("a.hover-card-trigger");
    expect(ssrTrigger?.getAttribute("aria-expanded")).toBe("false");
    expect(ssrTrigger?.dataset.state).toBe("closed");
    expect(parsed.querySelector("[role='region']")).toBeNull();

    await hydrate(ProfileHoverCard, { html, props: { open: false, openDelay: 0, closeDelay: 0 } });
    triggerLink().dispatchEvent(pointerEvent("pointerenter"));
    await screen.findByRole("region", { name: "Ada Lovelace" });
    expect(openState()).toBe("open");
  });

  test("initially open server HTML hydrates without mismatches and dismisses on outside press and Escape", async () => {
    const html = await renderToHtml("./fixtures/ProfileHoverCard.vue", { open: true, openDelay: 0, closeDelay: 0 });
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const ssrCard = parsed.querySelector<HTMLElement>("[role='region']");
    expect(ssrCard?.dataset.state).toBe("open");

    await hydrate(ProfileHoverCard, { html, props: { open: true, openDelay: 0, closeDelay: 0 } });
    expect(cardRegion().dataset.state).toBe("open");

    await userEvent.click(beforeButton());
    await waitFor(() => expect(queryCard()).toBeNull());
    expect(openState()).toBe("closed");
    expect(lastAction()).toBe("close: outside-press");
    cleanup();

    await hydrate(ProfileHoverCard, { html, props: { open: true, openDelay: 0, closeDelay: 0 } });
    expect(cardRegion().dataset.state).toBe("open");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(queryCard()).toBeNull());
    expect(openState()).toBe("closed");
    expect(lastAction()).toBe("close: escape-key");
  });
});
