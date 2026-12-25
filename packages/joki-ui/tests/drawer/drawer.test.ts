import { hydrate, render, renderToHtml, screen, waitFor, within, withModel } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import type { JokiDrawerSide } from "../../src/drawer/drawer-context.js";
import JokiDrawerClose from "../../src/drawer/JokiDrawerClose.vue";
import JokiDrawerContent from "../../src/drawer/JokiDrawerContent.vue";
import JokiDrawerDescription from "../../src/drawer/JokiDrawerDescription.vue";
import JokiDrawerTitle from "../../src/drawer/JokiDrawerTitle.vue";
import JokiDrawerTrigger from "../../src/drawer/JokiDrawerTrigger.vue";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { settle } from "../shared/support/pattern-run.ts";
import SheetDrawer from "./fixtures/SheetDrawer.vue";

type FixtureProps = Partial<{
  side: JokiDrawerSide;
  dismissible: boolean;
  withTrigger: boolean;
  autofocusAction: boolean;
  textOnly: boolean;
  nested: boolean;
  tall: boolean;
  scrollable: boolean;
  animated: boolean;
}>;

function renderSheet(props: FixtureProps = {}, container?: HTMLElement) {
  const fixture = withModel(SheetDrawer, { ...props, open: false }, "open");
  return container === undefined ? render(fixture) : render(fixture, { container });
}

const trigger = () => screen.getByRole("button", { name: "Open menu" });
const drawer = () => screen.getByRole<HTMLDialogElement>("dialog", { name: "Navigation" });
const input = () => within(drawer()).getByRole<HTMLInputElement>("textbox", { name: "Filter" });
const openState = () => screen.getByTestId("open-state").textContent;
const actionCount = () => Number(screen.getByTestId("action-count").textContent);

async function openWithTrigger(): Promise<HTMLDialogElement> {
  await userEvent.click(trigger());
  await waitFor(() => expect(drawer().open).toBe(true));
  return drawer();
}

async function closed(element: HTMLDialogElement): Promise<void> {
  await waitFor(() => expect(element.open).toBe(false));
  await waitFor(() => expect(openState()).toBe("closed"));
}

function backdropPointFor(element: HTMLDialogElement, side: JokiDrawerSide): { x: number; y: number } {
  const box = element.getBoundingClientRect();
  if (side === "bottom") return { x: Math.round(box.left + box.width / 2), y: Math.max(5, Math.round(box.top - 40)) };
  if (side === "top") return { x: Math.round(box.left + box.width / 2), y: Math.round(box.bottom + 40) };
  if (side === "left") return { x: Math.round(box.right + 40), y: Math.round(box.top + box.height / 2) };
  return { x: Math.max(5, Math.round(box.left - 40)), y: Math.round(box.top + box.height / 2) };
}

function sideDelta(side: JokiDrawerSide, distance: number): { dx: number; dy: number } {
  if (side === "bottom") return { dx: 0, dy: distance };
  if (side === "top") return { dx: 0, dy: -distance };
  if (side === "left") return { dx: -distance, dy: 0 };
  return { dx: distance, dy: 0 };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface SwipeOptions {
  readonly target: Element;
  readonly side: JokiDrawerSide;
  readonly distance: number;
  readonly steps?: number;
  readonly stepDelayMs?: number;
  readonly holdBeforeUpMs?: number;
  readonly pointerType?: "mouse" | "touch";
  readonly pointerId?: number;
  readonly cancel?: boolean;
  readonly onMidDrag?: () => void;
}

async function performSwipe(options: SwipeOptions): Promise<void> {
  const {
    target,
    side,
    distance,
    steps = 4,
    stepDelayMs = 0,
    holdBeforeUpMs = 0,
    pointerType = "mouse",
    pointerId = 1,
    cancel = false,
    onMidDrag,
  } = options;
  const rect = target.getBoundingClientRect();
  const startX = rect.left + rect.width / 2;
  const startY = rect.top + rect.height / 2;
  const { dx, dy } = sideDelta(side, distance);
  const common = { bubbles: true, cancelable: true, isPrimary: true, pointerId, pointerType, button: 0 };

  target.dispatchEvent(new PointerEvent("pointerdown", { ...common, clientX: startX, clientY: startY }));

  for (let step = 1; step <= steps; step++) {
    if (stepDelayMs > 0) await delay(stepDelayMs);
    const ratio = step / steps;
    document.dispatchEvent(
      new PointerEvent("pointermove", {
        ...common,
        clientX: startX + dx * ratio,
        clientY: startY + dy * ratio,
      }),
    );
    if (step === Math.ceil(steps / 2)) {
      await nextTick();
      onMidDrag?.();
    }
  }

  if (holdBeforeUpMs > 0) await delay(holdBeforeUpMs);
  document.dispatchEvent(
    new PointerEvent(cancel ? "pointercancel" : "pointerup", {
      ...common,
      clientX: startX + dx,
      clientY: startY + dy,
    }),
  );
  await nextTick();
}

function mockReducedMotion(matches: boolean): void {
  const original = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query: string) => {
    if (query === "(prefers-reduced-motion: reduce)") {
      return {
        matches,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      } satisfies MediaQueryList;
    }
    return original(query);
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("JokiDrawer, hydration", () => {
  test("with hasTitle and hasDescription, the server HTML names and describes the drawer with data-side and progress, and hydration keeps it", async () => {
    const html = await renderToHtml("./fixtures/SheetDrawer.vue", { open: false, side: "left" });
    const parsed = new DOMParser().parseFromString(html, "text/html").querySelector("dialog")!;
    const title = parsed.ownerDocument.getElementById(parsed.getAttribute("aria-labelledby") ?? "");
    const description = parsed.ownerDocument.getElementById(parsed.getAttribute("aria-describedby") ?? "");
    expect(title?.textContent).toBe("Navigation");
    expect(description?.textContent).toBe("Browse documentation sections.");
    expect(parsed.dataset.side).toBe("left");
    expect(parsed.dataset.state).toBe("closed");
    expect(parsed.style.getPropertyValue("--joki-drawer-progress")).toBe("0");

    await hydrate(withModel(SheetDrawer, { open: false, side: "left" }, "open"), {
      html,
      beforeHydrate(container) {
        container.querySelector("dialog")!.showModal();
      },
    });
    await waitFor(() => expect(openState()).toBe("open"));
    expect(drawer().dataset.side).toBe("left");
    expect(drawer().style.getPropertyValue("--joki-drawer-progress")).toBe("1");
    expect(drawer().getAttribute("aria-describedby")).toBe(description?.id);
  });

  test("adopts a drawer opened and typed into before hydration: open, v-model:open true, text, caret and focus kept, no mismatch", async () => {
    const html = await renderToHtml("./fixtures/SheetDrawer.vue", { open: false });
    await hydrate(withModel(SheetDrawer, { open: false }, "open"), {
      html,
      async beforeHydrate(container) {
        const element = container.querySelector("dialog")!;
        element.showModal();
        const field = element.querySelector("input")!;
        field.focus();
        await userEvent.keyboard("drawer");
        field.setSelectionRange(3, 3);
      },
    });
    await waitFor(() => expect(openState()).toBe("open"));
    const element = drawer();
    expect(element.open).toBe(true);
    expect(element.dataset.state).toBe("open");
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(input());
    expect(input().value).toBe("drawer");
    expect(input().selectionStart).toBe(3);

    await userEvent.keyboard("{Escape}");
    await closed(element);
    expect(document.activeElement).toBe(trigger());
  });
});

describe("JokiDrawer, dialog pattern and modal behavior", () => {
  test("an open drawer passes the dialog pattern check, left to right and right to left", async () => {
    await checkPatternInBothDirections("dialog", async (container) => {
      renderSheet({}, container);
      within(container).getByRole("button", { name: "Open menu" }).focus();
      await userEvent.keyboard("{Enter}");
    });
  });

  test("the trigger advertises a dialog with side metadata and opens it", async () => {
    renderSheet({ side: "right" });
    expect(trigger().getAttribute("aria-haspopup")).toBe("dialog");
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(trigger().dataset.side).toBe("right");

    const element = await openWithTrigger();
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(trigger().getAttribute("aria-controls")).toBe(element.id);
    expect(element.matches(":modal")).toBe(true);
    expect(element.dataset.side).toBe("right");
    expect(element.dataset.state).toBe("open");
    expect(element.style.getPropertyValue("--joki-drawer-progress")).toBe("1");
  });

  test.each([
    ["the first focusable element", {}, () => input()],
    ["the element with autofocus", { autofocusAction: true }, () => within(drawer()).getByRole("button", { name: "Run action" })],
    ["the drawer itself when nothing in it is focusable", { textOnly: true }, () => drawer()],
  ] as const)("opening focuses %s", async (_, props, expected) => {
    renderSheet(props);
    await openWithTrigger();
    await waitFor(() => expect(document.activeElement).toBe(expected()));
  });

  test("closing a drawer without a trigger returns focus to the element focused before it opened", async () => {
    renderSheet({ withTrigger: false });
    const opener = screen.getByRole("button", { name: "Open externally" });
    await userEvent.click(opener);
    await waitFor(() => expect(document.activeElement).toBe(input()));
    const element = drawer();
    await userEvent.click(within(element).getByRole("button", { name: "Close" }));
    await closed(element);
    expect(document.activeElement).toBe(opener);
  });

  test("Escape closes it and returns focus to the trigger", async () => {
    renderSheet();
    const element = await openWithTrigger();
    await userEvent.keyboard("{Escape}");
    await closed(element);
    expect(document.activeElement).toBe(trigger());
  });

  test("pressing the backdrop closes it, while a press starting inside and ending on the backdrop leaves it open", async () => {
    renderSheet({ side: "bottom" });
    const element = await openWithTrigger();
    const backdrop = backdropPointFor(element, "bottom");

    await userEvent.pointer([
      { target: input(), keys: "[MouseLeft>]" },
      { coords: backdrop, keys: "[/MouseLeft]" },
    ]);
    await settle();
    expect(element.open).toBe(true);

    await userEvent.pointer({ coords: backdrop, keys: "[MouseLeft]" });
    await closed(element);
    expect(document.activeElement).toBe(trigger());
  });

  test("buttons inside it work without closing it or starting a drag", async () => {
    renderSheet();
    const element = await openWithTrigger();
    const button = within(element).getByRole("button", { name: "Run action" });
    await userEvent.click(button);
    expect(actionCount()).toBe(1);
    expect(element.open).toBe(true);
    expect(element.hasAttribute("data-dragging")).toBe(false);
  });

  test("a drag that starts on a button and crosses slop swallows the trailing click", async () => {
    renderSheet({ side: "bottom" });
    const element = await openWithTrigger();
    const button = within(element).getByRole("button", { name: "Run action" });

    await performSwipe({
      target: button,
      side: "bottom",
      distance: 40,
      holdBeforeUpMs: 50,
    });
    button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await nextTick();
    expect(actionCount()).toBe(0);
    expect(element.open).toBe(true);
  });

  test("the page does not scroll while the drawer is open, and scrolls again once it closes", async () => {
    renderSheet({ tall: true });
    await userEvent.wheel(trigger(), { delta: { y: 400 } });
    await waitFor(() => expect(window.scrollY).toBeGreaterThan(0));
    window.scrollTo(0, 0);

    const element = await openWithTrigger();
    await userEvent.wheel(element, { delta: { y: 400 } });
    await settle();
    expect(window.scrollY).toBe(0);

    await userEvent.keyboard("{Escape}");
    await closed(element);
    expect(document.documentElement.getAttribute("style") ?? "").toBe("");
    await userEvent.wheel(trigger(), { delta: { y: 400 } });
    await waitFor(() => expect(window.scrollY).toBeGreaterThan(0));
    window.scrollTo(0, 0);
  });

  test("in nested drawers, Escape and a swipe on the inner drawer close only the inner drawer", async () => {
    renderSheet({ nested: true, side: "bottom" });
    const outer = await openWithTrigger();
    const openInner = within(outer).getByRole("button", { name: "Details" });
    await userEvent.click(openInner);
    const inner = await screen.findByRole<HTMLDialogElement>("dialog", { name: "Nested details" });
    await waitFor(() => expect(inner.open).toBe(true));

    await performSwipe({
      target: within(inner).getByTestId("nested-drag-surface"),
      side: "bottom",
      distance: 180,
      holdBeforeUpMs: 50,
    });
    await waitFor(() => expect(inner.open).toBe(false));
    expect(outer.open).toBe(true);
    expect(outer.hasAttribute("data-dragging")).toBe(false);
    expect(document.activeElement).toBe(openInner);

    await userEvent.click(openInner);
    await waitFor(() => expect(inner.open).toBe(true));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(inner.open).toBe(false));
    expect(outer.open).toBe(true);

    await userEvent.keyboard("{Escape}");
    await closed(outer);
  });

  test.each([
    ["JokiDrawerTrigger", JokiDrawerTrigger],
    ["JokiDrawerContent", JokiDrawerContent],
    ["JokiDrawerTitle", JokiDrawerTitle],
    ["JokiDrawerDescription", JokiDrawerDescription],
    ["JokiDrawerClose", JokiDrawerClose],
  ] as const)("%s throws outside <JokiDrawer>", (name, Component) => {
    expect(() => render(Component)).toThrow(`<${name}> must be used inside <JokiDrawer>`);
  });
});

describe("JokiDrawer, swipe gestures and sides", () => {
  test.each(["bottom", "top", "left", "right"] as const)(
    "with side=%s, a swipe past half its size drags with data-dragging and --joki-drawer-progress and closes it",
    async (side) => {
      renderSheet({ side });
      const element = await openWithTrigger();
      let sawDragging = false;
      let midProgress = 1;

      await performSwipe({
        target: within(element).getByTestId("drag-surface"),
        side,
        distance: 190,
        steps: 4,
        holdBeforeUpMs: 50,
        onMidDrag: () => {
          sawDragging = element.hasAttribute("data-dragging");
          midProgress = Number(element.style.getPropertyValue("--joki-drawer-progress"));
        },
      });

      expect(sawDragging).toBe(true);
      expect(midProgress).toBeGreaterThan(0);
      expect(midProgress).toBeLessThan(1);
      expect(element.hasAttribute("data-dragging")).toBe(false);
      expect(openState()).toBe("closed");
      await closed(element);
      expect(element.style.translate).toBe("");
      expect(document.activeElement).toBe(trigger());
    },
  );

  test("a short fast flick toward the side closes it even though it moved less than half its size", async () => {
    renderSheet({ side: "bottom" });
    const element = await openWithTrigger();

    await performSwipe({
      target: within(element).getByTestId("drag-surface"),
      side: "bottom",
      distance: 60,
      steps: 4,
      stepDelayMs: 8,
      holdBeforeUpMs: 0,
    });

    expect(openState()).toBe("closed");
    await closed(element);
  });

  test("a short slow swipe springs back, clears data-dragging, restores --joki-drawer-progress to 1, and keeps it open", async () => {
    renderSheet({ side: "bottom" });
    const element = await openWithTrigger();
    let sawDragging = false;
    let midProgress = 1;

    await performSwipe({
      target: within(element).getByTestId("drag-surface"),
      side: "bottom",
      distance: 60,
      steps: 4,
      holdBeforeUpMs: 60,
      onMidDrag: () => {
        sawDragging = element.hasAttribute("data-dragging");
        midProgress = Number(element.style.getPropertyValue("--joki-drawer-progress"));
      },
    });

    expect(sawDragging).toBe(true);
    expect(midProgress).toBeLessThan(1);
    expect(element.hasAttribute("data-dragging")).toBe(false);
    expect(openState()).toBe("open");
    expect(element.open).toBe(true);
    await waitFor(() => expect(element.style.translate).toBe(""));
    expect(element.style.getPropertyValue("--joki-drawer-progress")).toBe("1");
  });

  test("a touch pointer swipe toward the side closes it", async () => {
    renderSheet({ side: "left" });
    const element = await openWithTrigger();

    await performSwipe({
      target: within(element).getByTestId("drag-surface"),
      side: "left",
      distance: 190,
      pointerType: "touch",
      pointerId: 7,
      holdBeforeUpMs: 50,
    });

    await closed(element);
  });

  test("dragging away from the edge resists and springs back without closing, clamping progress to 1", async () => {
    renderSheet({ side: "bottom" });
    const element = await openWithTrigger();
    let midProgress = -1;

    await performSwipe({
      target: within(element).getByTestId("drag-surface"),
      side: "bottom",
      distance: -120,
      holdBeforeUpMs: 50,
      onMidDrag: () => {
        midProgress = Number(element.style.getPropertyValue("--joki-drawer-progress"));
      },
    });

    expect(midProgress).toBe(1);
    expect(element.open).toBe(true);
    expect(openState()).toBe("open");
    await waitFor(() => expect(element.style.translate).toBe(""));
  });

  test("an off-axis drag does not enter data-dragging", async () => {
    renderSheet({ side: "bottom" });
    const element = await openWithTrigger();
    const surface = within(element).getByTestId("drag-surface");
    const rect = surface.getBoundingClientRect();
    const startX = rect.left + rect.width / 2;
    const startY = rect.top + rect.height / 2;

    surface.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, isPrimary: true, pointerId: 1, clientX: startX, clientY: startY }));
    document.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, isPrimary: true, pointerId: 1, clientX: startX + 80, clientY: startY + 5 }));
    await nextTick();
    expect(element.hasAttribute("data-dragging")).toBe(false);
    document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, isPrimary: true, pointerId: 1, clientX: startX + 80, clientY: startY + 5 }));
    await nextTick();
    expect(element.open).toBe(true);
  });

  test("pointer drag on an input or [data-drawer-no-drag] does not drag the drawer", async () => {
    renderSheet({ side: "bottom" });
    const element = await openWithTrigger();

    await performSwipe({
      target: input(),
      side: "bottom",
      distance: 200,
      holdBeforeUpMs: 50,
    });
    expect(element.open).toBe(true);

    await performSwipe({
      target: within(element).getByTestId("no-drag-zone"),
      side: "bottom",
      distance: 200,
      holdBeforeUpMs: 50,
    });
    expect(element.open).toBe(true);
  });

  test("a pointer drag inside a scrolled container yields to scrolling when not at the start edge", async () => {
    renderSheet({ side: "bottom", scrollable: true });
    const element = await openWithTrigger();
    const scrollArea = within(element).getByTestId("scroll-area");
    scrollArea.scrollTop = 100;

    await performSwipe({
      target: scrollArea,
      side: "bottom",
      distance: 200,
      holdBeforeUpMs: 50,
    });
    expect(element.open).toBe(true);

    scrollArea.scrollTop = 0;
    await performSwipe({
      target: scrollArea,
      side: "bottom",
      distance: 200,
      holdBeforeUpMs: 50,
    });
    await closed(element);
  });

  test("with dismissible false, Escape, backdrop click, and swipe leave it open while Close still closes it", async () => {
    renderSheet({ side: "bottom", dismissible: false });
    const element = await openWithTrigger();

    await userEvent.keyboard("{Escape}");
    await userEvent.pointer({ coords: backdropPointFor(element, "bottom"), keys: "[MouseLeft]" });
    await settle();
    expect(element.open).toBe(true);

    await performSwipe({
      target: within(element).getByTestId("drag-surface"),
      side: "bottom",
      distance: 220,
      holdBeforeUpMs: 50,
    });
    await settle();
    expect(element.open).toBe(true);
    expect(openState()).toBe("open");
    await waitFor(() => expect(element.style.translate).toBe(""));
    expect(element.style.getPropertyValue("--joki-drawer-progress")).toBe("1");

    await userEvent.click(within(element).getByRole("button", { name: "Close" }));
    await closed(element);
  });
});

describe("JokiDrawer, presence and reduced motion", () => {
  test("with a CSS exit animation, keeps the dialog open with data-state='closed' until exit finishes, and reopening mid-exit cancels close", async () => {
    renderSheet({ animated: true });
    const element = await openWithTrigger();

    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(openState()).toBe("closed");
    expect(element.dataset.state).toBe("closed");
    expect(element.open).toBe(true);

    await userEvent.click(screen.getByRole("button", { name: "Open externally" }));
    await nextTick();
    expect(openState()).toBe("open");
    expect(element.dataset.state).toBe("open");
    expect(element.open).toBe(true);

    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(element.dataset.state).toBe("closed");
    expect(element.open).toBe(true);
    await closed(element);
  });

  test("under prefers-reduced-motion: reduce, swipe close and spring back settle immediately", async () => {
    mockReducedMotion(true);
    renderSheet({ side: "bottom" });
    const element = await openWithTrigger();

    await performSwipe({
      target: within(element).getByTestId("drag-surface"),
      side: "bottom",
      distance: 50,
      holdBeforeUpMs: 50,
    });
    expect(element.open).toBe(true);
    expect(element.style.translate).toBe("");
    expect(element.style.getPropertyValue("--joki-drawer-progress")).toBe("1");

    await performSwipe({
      target: within(element).getByTestId("drag-surface"),
      side: "bottom",
      distance: 200,
      holdBeforeUpMs: 50,
    });
    await nextTick();
    expect(element.open).toBe(false);
    expect(openState()).toBe("closed");
  });
});
