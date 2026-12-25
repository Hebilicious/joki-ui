import { cleanup, hydrate, render, renderToHtml, screen, waitFor, within, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import {
  createScrollAreaController,
  JokiScrollAreaContent,
  JokiScrollAreaCorner,
  JokiScrollAreaScrollbar,
  JokiScrollAreaScrollToEnd,
  JokiScrollAreaThumb,
  JokiScrollAreaViewport,
  type ScrollAreaOrientation,
  type ScrollAreaType,
} from "../../src/index.js";
import ScrollAreaPlayground from "./fixtures/ScrollAreaPlayground.vue";

function viewport(name: string, root: ParentNode = document): HTMLElement {
  return within(root instanceof HTMLElement ? root : document.body).getByRole("region", { name });
}

function area(name: string, root: ParentNode = document): HTMLElement {
  return viewport(name, root).parentElement!;
}

function scrollbar(
  name: string,
  orientation: ScrollAreaOrientation = "vertical",
  root: ParentNode = document,
): HTMLElement {
  return area(name, root).querySelector<HTMLElement>(
    `.sa-scrollbar[data-orientation="${orientation}"]`,
  )!;
}

function thumb(
  name: string,
  orientation: ScrollAreaOrientation = "vertical",
  root: ParentNode = document,
): HTMLElement {
  return scrollbar(name, orientation, root).querySelector<HTMLElement>(".sa-thumb")!;
}

function scrollMetrics(el: HTMLElement) {
  return {
    top: el.scrollTop,
    left: el.scrollLeft,
    maxTop: el.scrollHeight - el.clientHeight,
    maxLeft: el.scrollWidth - el.clientWidth,
    clientHeight: el.clientHeight,
    clientWidth: el.clientWidth,
  };
}

function settleFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

async function waitForMeasured(name: string, axis: "x" | "y" = "y"): Promise<void> {
  const attr = axis === "x" ? "data-overflow-x" : "data-overflow-y";
  const orientation = axis === "x" ? "horizontal" : "vertical";
  await waitFor(() => {
    expect(area(name).hasAttribute(attr)).toBe(true);
    const handle = thumb(name, orientation);
    const rect = handle.getBoundingClientRect();
    expect(axis === "x" ? rect.width : rect.height).toBeGreaterThan(0);
  });
  await settleFrames();
}

function trackBox(bar: HTMLElement) {
  const rect = bar.getBoundingClientRect();
  return {
    x: rect.left + 2,
    y: rect.top + 2,
    width: rect.width - 4,
    height: rect.height - 4,
  };
}

async function dispatchDrag(
  target: HTMLElement,
  dx: number,
  dy: number,
  options: { readonly release?: boolean; readonly pointerId?: number } = {},
): Promise<{ readonly clientX: number; readonly clientY: number; readonly pointerId: number }> {
  const { release = true, pointerId = 9 } = options;
  const rect = target.getBoundingClientRect();
  const startX = rect.left + rect.width / 2;
  const startY = rect.top + rect.height / 2;

  target.dispatchEvent(
    new PointerEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
      button: 0,
      buttons: 1,
      isPrimary: true,
      pointerId,
      pointerType: "mouse",
      clientX: startX,
      clientY: startY,
    }),
  );

  for (const ratio of [0.5, 1]) {
    document.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        cancelable: true,
        button: 0,
        buttons: 1,
        isPrimary: true,
        pointerId,
        pointerType: "mouse",
        clientX: startX + dx * ratio,
        clientY: startY + dy * ratio,
      }),
    );
    await settleFrames();
  }

  const endX = startX + dx;
  const endY = startY + dy;

  if (release) {
    document.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        cancelable: true,
        button: 0,
        buttons: 0,
        isPrimary: true,
        pointerId,
        pointerType: "mouse",
        clientX: endX,
        clientY: endY,
      }),
    );
    await settleFrames();
  }

  return { clientX: endX, clientY: endY, pointerId };
}

function mockReducedMotion(reduced = false): void {
  const original = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query: string) => {
    if (query.includes("prefers-reduced-motion")) {
      return {
        matches: reduced,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      } as MediaQueryList;
    }
    return original(query);
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.dir = "";
  window.scrollTo(0, 0);
  cleanup();
});

describe("JokiScrollArea: structure and root guards", () => {
  test("parts throw when used outside JokiScrollArea", () => {
    const parts = [
      ["JokiScrollAreaViewport", JokiScrollAreaViewport],
      ["JokiScrollAreaContent", JokiScrollAreaContent],
      ["JokiScrollAreaScrollbar", JokiScrollAreaScrollbar],
      ["JokiScrollAreaThumb", JokiScrollAreaThumb],
      ["JokiScrollAreaCorner", JokiScrollAreaCorner],
      ["JokiScrollAreaScrollToEnd", JokiScrollAreaScrollToEnd],
    ] as const;

    for (const [name, Component] of parts) {
      expect(() => render(Component)).toThrow(`<${name}> must be used inside <JokiScrollArea>`);
      cleanup();
    }
  });

  test("scrollbars and corner are aria-hidden, native scrollbars hide without style injection, and 2D overflow shows corner without overlap", async () => {
    render(ScrollAreaPlayground, { props: { type: "auto" } });
    await waitForMeasured("Tags", "y");
    await waitForMeasured("Gallery", "x");
    await waitForMeasured("Gallery", "y");

    expect(getComputedStyle(viewport("Tags")).scrollbarWidth).toBe("none");
    const injected = [...document.querySelectorAll("style")].some((el) =>
      el.textContent?.includes("scrollbar-width"),
    );
    expect(injected).toBe(false);

    expect(getComputedStyle(scrollbar("Short")).display).toBe("none");
    expect(getComputedStyle(scrollbar("Tags")).display).not.toBe("none");

    const vBar = scrollbar("Gallery", "vertical");
    const hBar = scrollbar("Gallery", "horizontal");
    const corner = area("Gallery").querySelector<HTMLElement>(".sa-corner")!;
    expect(vBar.getAttribute("aria-hidden")).toBe("true");
    expect(hBar.getAttribute("aria-hidden")).toBe("true");
    expect(corner.getAttribute("aria-hidden")).toBe("true");
    expect(getComputedStyle(corner).display).not.toBe("none");

    const vRect = vBar.getBoundingClientRect();
    const hRect = hBar.getBoundingClientRect();
    expect(vRect.bottom).toBeLessThanOrEqual(hRect.top + 1);
    expect(hRect.right).toBeLessThanOrEqual(vRect.left + 1);
  });

  test("without custom scrollbars, native scrollbars remain visible", async () => {
    render(ScrollAreaPlayground, {
      props: { nativeOnly: true, showGallery: false, showShort: false, showChat: false },
    });
    await waitFor(() => {
      expect(getComputedStyle(viewport("Tags")).scrollbarWidth).toBe("auto");
    });
  });

  test("changing scrollbar orientation switches CSS variables cleanly", async () => {
    const orientation = shallowRef<ScrollAreaOrientation>("vertical");
    render(
      withProps(ScrollAreaPlayground, () => ({
        type: "auto",
        tagsOrientation: orientation.value,
        showGallery: false,
        showShort: false,
        showChat: false,
      })),
    );
    await waitForMeasured("Tags", "y");
    const bar = area("Tags").querySelector<HTMLElement>(".sa-scrollbar")!;
    expect(bar.style.getPropertyValue("--joki-scroll-area-thumb-height")).not.toBe("");

    orientation.value = "horizontal";
    await nextTick();
    await settleFrames();

    expect(bar.getAttribute("data-orientation")).toBe("horizontal");
    expect(bar.style.getPropertyValue("--joki-scroll-area-thumb-height")).toBe("");
  });
});

describe("JokiScrollArea: native scroll sync, thumb sizing, drag, and resize", () => {
  test("scrolling updates thumb position, thumb size matches visible ratio, and thumb hits end of track", async () => {
    render(ScrollAreaPlayground, { props: { type: "auto" } });
    await waitForMeasured("Tags", "y");

    const vp = viewport("Tags");
    const bar = scrollbar("Tags");
    const handle = thumb("Tags");
    const track = trackBox(bar);
    const metrics = scrollMetrics(vp);
    const expectedHeight = (track.height * metrics.clientHeight) / (metrics.maxTop + metrics.clientHeight);
    expect(Math.abs(handle.getBoundingClientRect().height - expectedHeight)).toBeLessThan(2);

    const beforeY = handle.getBoundingClientRect().top;
    vp.scrollTo({ top: 300, behavior: "instant" });
    await waitFor(() => {
      expect(handle.getBoundingClientRect().top).toBeGreaterThan(beforeY);
    });

    vp.scrollTo({ top: 1e6, behavior: "instant" });
    await settleFrames();
    const endRect = handle.getBoundingClientRect();
    expect(Math.abs(endRect.bottom - (track.y + track.height))).toBeLessThan(2);
  });

  test("dragging vertical thumb scrolls proportionally, clamps at end, selects no text, and Escape cancels", async () => {
    render(ScrollAreaPlayground, { props: { type: "auto" } });
    await waitForMeasured("Tags", "y");

    const vp = viewport("Tags");
    const bar = scrollbar("Tags");
    const handle = thumb("Tags");
    const track = trackBox(bar);
    const thumbSize = handle.getBoundingClientRect().height;

    await dispatchDrag(handle, 0, 40);
    const metrics = scrollMetrics(vp);
    const expected = (40 / (track.height - thumbSize)) * metrics.maxTop;
    expect(Math.abs(metrics.top - expected)).toBeLessThan(8);
    expect(window.getSelection()?.toString() ?? "").toBe("");

    await dispatchDrag(handle, 0, 600);
    expect(Math.abs(vp.scrollTop - scrollMetrics(vp).maxTop)).toBeLessThan(1);

    vp.scrollTo({ top: 0, behavior: "instant" });
    await settleFrames();

    const active = await dispatchDrag(handle, 0, 60, { release: false, pointerId: 11 });
    expect(handle.hasAttribute("data-dragging")).toBe(true);
    expect(vp.scrollTop).toBeGreaterThan(0);

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await settleFrames();
    expect(vp.scrollTop).toBe(0);
    expect(handle.hasAttribute("data-dragging")).toBe(false);

    document.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        pointerId: active.pointerId,
        pointerType: "mouse",
        clientX: active.clientX,
        clientY: active.clientY,
      }),
    );
  });

  test("horizontal thumb follows horizontal scroll and dragging scrolls horizontally", async () => {
    render(ScrollAreaPlayground, { props: { type: "auto" } });
    await waitForMeasured("Gallery", "x");

    const vp = viewport("Gallery");
    const handle = thumb("Gallery", "horizontal");
    const beforeX = handle.getBoundingClientRect().left;

    vp.scrollTo({ left: 200, behavior: "instant" });
    await waitFor(() => {
      expect(handle.getBoundingClientRect().left).toBeGreaterThan(beforeX);
    });

    vp.scrollTo({ left: 0, behavior: "instant" });
    await settleFrames();
    await dispatchDrag(handle, 50, 0);
    expect(vp.scrollLeft).toBeGreaterThan(50);
  });

  test("content growth and late image height changes shrink the thumb via ResizeObserver", async () => {
    render(ScrollAreaPlayground, { props: { type: "auto" } });
    await waitForMeasured("Messages", "y");

    const handle = thumb("Messages");
    const initialHeight = handle.getBoundingClientRect().height;
    const addButton = screen.getByRole("button", { name: "Add message" });
    for (let i = 0; i < 5; i += 1) {
      await userEvent.click(addButton);
    }
    await waitFor(() => {
      expect(handle.getBoundingClientRect().height).toBeLessThan(initialHeight);
    });

    await userEvent.click(screen.getByRole("button", { name: "Add image" }));
    await settleFrames();
    const beforeLoad = handle.getBoundingClientRect().height;
    await userEvent.click(screen.getByRole("button", { name: "Load images" }));
    await waitFor(() => {
      expect(handle.getBoundingClientRect().height).toBeLessThan(beforeLoad);
    });
  });
});

describe("JokiScrollArea: track presses and wheel forwarding", () => {
  test("track press pages forward/backward, Alt-click jumps, and scrollbar press preserves focus", async () => {
    render(ScrollAreaPlayground, { props: { type: "auto" } });
    await waitForMeasured("Tags", "y");

    const beforeBtn = screen.getByRole("button", { name: "Before" });
    beforeBtn.focus();

    const vp = viewport("Tags");
    const bar = scrollbar("Tags");
    const track = trackBox(bar);
    const { clientHeight, maxTop } = scrollMetrics(vp);

    bar.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    bar.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        button: 0,
        isPrimary: true,
        pointerId: 3,
        pointerType: "mouse",
        clientX: track.x + track.width / 2,
        clientY: track.y + track.height - 4,
      }),
    );
    document.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        button: 0,
        pointerId: 3,
        pointerType: "mouse",
        clientX: track.x + track.width / 2,
        clientY: track.y + track.height - 4,
      }),
    );
    await settleFrames();

    expect(vp.scrollTop).toBe(Math.round(clientHeight * 0.875));
    expect(document.activeElement).toBe(beforeBtn);

    vp.scrollTo({ top: maxTop, behavior: "instant" });
    await settleFrames();
    bar.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        button: 0,
        isPrimary: true,
        pointerId: 4,
        pointerType: "mouse",
        clientX: track.x + track.width / 2,
        clientY: track.y + 4,
      }),
    );
    document.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        button: 0,
        pointerId: 4,
        pointerType: "mouse",
        clientX: track.x + track.width / 2,
        clientY: track.y + 4,
      }),
    );
    await settleFrames();
    expect(vp.scrollTop).toBeLessThan(maxTop);

    bar.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        button: 0,
        isPrimary: true,
        altKey: true,
        pointerId: 5,
        pointerType: "mouse",
        clientX: track.x + track.width / 2,
        clientY: track.y + track.height / 2,
      }),
    );
    document.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        button: 0,
        pointerId: 5,
        pointerType: "mouse",
        clientX: track.x + track.width / 2,
        clientY: track.y + track.height / 2,
      }),
    );
    await settleFrames();
    const handleRect = thumb("Tags").getBoundingClientRect();
    expect(Math.abs(handleRect.top + handleRect.height / 2 - (track.y + track.height / 2))).toBeLessThan(3);
  });

  test("holding the track repeats paging until the thumb reaches the pointer", async () => {
    render(ScrollAreaPlayground, { props: { type: "auto" } });
    await waitForMeasured("Tags", "y");

    const vp = viewport("Tags");
    const bar = scrollbar("Tags");
    const track = trackBox(bar);
    const targetY = track.y + track.height * 0.6;

    bar.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        button: 0,
        isPrimary: true,
        pointerId: 6,
        pointerType: "mouse",
        clientX: track.x + track.width / 2,
        clientY: targetY,
      }),
    );

    await waitFor(() => {
      const handleRect = thumb("Tags").getBoundingClientRect();
      expect(handleRect.top <= targetY && targetY <= handleRect.bottom).toBe(true);
    });

    document.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        button: 0,
        pointerId: 6,
        pointerType: "mouse",
        clientX: track.x + track.width / 2,
        clientY: targetY,
      }),
    );
    expect(vp.scrollTop).toBeLessThan(scrollMetrics(vp).maxTop);
  });

  test("wheel over scrollbar forwards to viewport and does not preventDefault at the end", async () => {
    render(ScrollAreaPlayground, { props: { type: "auto" } });
    await waitForMeasured("Tags", "y");

    const vp = viewport("Tags");
    const bar = scrollbar("Tags");

    const wheelDown = new WheelEvent("wheel", { deltaY: 120, bubbles: true, cancelable: true });
    bar.dispatchEvent(wheelDown);
    expect(wheelDown.defaultPrevented).toBe(true);
    expect(vp.scrollTop).toBeGreaterThan(0);

    vp.scrollTo({ top: 1e6, behavior: "instant" });
    await settleFrames();

    const wheelAtEnd = new WheelEvent("wheel", { deltaY: 120, bubbles: true, cancelable: true });
    bar.dispatchEvent(wheelAtEnd);
    expect(wheelAtEnd.defaultPrevented).toBe(false);
  });
});

describe("JokiScrollArea: overflow/edge attributes, CSS vars, and visibility modes", () => {
  test("publishes overflow, edge, and scrolling attributes plus uninherited --joki-scroll-area-* variables", async () => {
    render(ScrollAreaPlayground, { props: { type: "hover", scrollHideDelay: 80 } });
    await waitForMeasured("Tags", "y");

    const root = area("Tags");
    const vp = viewport("Tags");
    expect(root.hasAttribute("data-overflow-y")).toBe(true);
    expect(root.hasAttribute("data-overflow-x")).toBe(false);
    expect(root.hasAttribute("data-at-start")).toBe(true);
    expect(root.hasAttribute("data-at-end")).toBe(false);

    vp.scrollTo({ top: 100, behavior: "instant" });
    await waitFor(() => {
      expect(root.hasAttribute("data-scrolling")).toBe(true);
    });
    const { maxTop } = scrollMetrics(vp);
    expect(root.style.getPropertyValue("--joki-scroll-area-overflow-y-start")).toBe("100px");
    expect(root.style.getPropertyValue("--joki-scroll-area-overflow-y-end")).toBe(`${maxTop - 100}px`);
    expect(Number(root.style.getPropertyValue("--joki-scroll-area-progress-y"))).toBeCloseTo(
      100 / maxTop,
      2,
    );

    const probe = document.createElement("div");
    probe.style.setProperty("--joki-scroll-area-overflow-y-start", "inherit");
    root.append(probe);
    expect(getComputedStyle(vp).getPropertyValue("--joki-scroll-area-overflow-y-start").trim()).toBe("");
    expect(getComputedStyle(probe).getPropertyValue("--joki-scroll-area-overflow-y-start").trim()).toBe(
      "100px",
    );
    probe.remove();

    await waitFor(() => {
      expect(root.hasAttribute("data-scrolling")).toBe(false);
    });

    vp.scrollTo({ top: 1e6, behavior: "instant" });
    await waitFor(() => {
      expect(root.hasAttribute("data-at-end")).toBe(true);
      expect(root.hasAttribute("data-at-y-end")).toBe(true);
      expect(root.hasAttribute("data-at-start")).toBe(false);
    });
  });

  test("visibility modes: hover, scroll, auto, and always", async () => {
    const mode = shallowRef<ScrollAreaType>("hover");
    render(
      withProps(ScrollAreaPlayground, () => ({
        type: mode.value,
        scrollHideDelay: 80,
      })),
    );
    await waitForMeasured("Tags", "y");
    await waitForMeasured("Gallery", "y");

    const tagsRoot = area("Tags");
    const tagsBar = scrollbar("Tags");
    expect(tagsBar.getAttribute("data-state")).toBe("hidden");
    expect(getComputedStyle(tagsBar).pointerEvents).toBe("none");

    tagsRoot.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    await waitFor(() => expect(tagsBar.getAttribute("data-state")).toBe("visible"));
    expect(getComputedStyle(tagsBar).pointerEvents).not.toBe("none");

    tagsRoot.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    await nextTick();
    expect(tagsBar.getAttribute("data-state")).toBe("visible");
    await waitFor(() => expect(tagsBar.getAttribute("data-state")).toBe("hidden"));

    mode.value = "scroll";
    await nextTick();
    tagsRoot.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    await settleFrames();
    expect(tagsBar.getAttribute("data-state")).toBe("hidden");

    viewport("Gallery").scrollTo({ top: 100, behavior: "instant" });
    await waitFor(() => expect(scrollbar("Gallery", "vertical").getAttribute("data-state")).toBe("visible"));
    expect(scrollbar("Gallery", "horizontal").getAttribute("data-state")).toBe("hidden");
    await waitFor(() => expect(scrollbar("Gallery", "vertical").getAttribute("data-state")).toBe("hidden"));

    mode.value = "auto";
    await waitFor(() => expect(tagsBar.getAttribute("data-state")).toBe("visible"));
    expect(getComputedStyle(scrollbar("Short")).display).toBe("none");

    mode.value = "always";
    await waitFor(() => {
      expect(getComputedStyle(scrollbar("Short")).display).not.toBe("none");
      expect(scrollbar("Short").getAttribute("data-state")).toBe("visible");
    });
  });
});

describe("JokiScrollArea: keyboard access and tab stops", () => {
  test("overflowing viewport without focusable content is a tab stop; short or focusable viewports are not", async () => {
    render(ScrollAreaPlayground, { props: { type: "auto" } });
    await waitForMeasured("Tags", "y");
    await waitForMeasured("Gallery", "y");

    expect(viewport("Tags").getAttribute("tabindex")).toBe("0");
    expect(viewport("Short").getAttribute("tabindex")).toBeNull();
    expect(viewport("Gallery").getAttribute("tabindex")).toBeNull();

    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(viewport("Tags"));

    viewport("Tags").scrollTo({ top: 300, behavior: "instant" });
    await settleFrames();
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(viewport("Tags").scrollTop).toBe(0));

    await userEvent.keyboard("{End}");
    await waitFor(() => {
      const m = scrollMetrics(viewport("Tags"));
      expect(m.maxTop - m.top).toBeLessThan(2);
    });

    screen.getByRole("link", { name: "Artwork 36" }).focus();
    await waitFor(() => expect(viewport("Gallery").scrollTop).toBeGreaterThan(0));
  });
});

describe("JokiScrollArea: RTL and dynamic direction changes", () => {
  test("positions vertical scrollbar on left and drives horizontal thumb right-to-left", async () => {
    render(ScrollAreaPlayground, { props: { type: "auto", dir: "rtl" } });
    await waitForMeasured("Gallery", "x");
    await waitForMeasured("Gallery", "y");

    const rootRect = area("Gallery").getBoundingClientRect();
    const vRect = scrollbar("Gallery", "vertical").getBoundingClientRect();
    expect(Math.abs(vRect.left - rootRect.left)).toBeLessThan(2);

    const hBar = scrollbar("Gallery", "horizontal");
    const hTrack = trackBox(hBar);
    const hThumb = thumb("Gallery", "horizontal");
    const startRect = hThumb.getBoundingClientRect();
    expect(Math.abs(startRect.right - (hTrack.x + hTrack.width))).toBeLessThan(2);

    const vp = viewport("Gallery");
    vp.scrollTo({ left: -200, behavior: "instant" });
    await waitFor(() => expect(hThumb.getBoundingClientRect().left).toBeLessThan(startRect.left));

    vp.scrollTo({ left: -1e6, behavior: "instant" });
    await waitFor(() => expect(Math.abs(hThumb.getBoundingClientRect().left - hTrack.x)).toBeLessThan(2));

    vp.scrollTo({ left: 0, behavior: "instant" });
    await settleFrames();
    await dispatchDrag(hThumb, -40, 0);
    await waitFor(() => expect(vp.scrollLeft).toBeLessThan(-10));
  });

  test("handles dynamic dir flip after mount and rubber-band negative scrollLeft on LTR", async () => {
    const controller = createScrollAreaController();
    render(ScrollAreaPlayground, { props: { type: "auto", galleryController: controller } });
    await waitForMeasured("Gallery", "x");

    const vp = viewport("Gallery");
    const hBar = scrollbar("Gallery", "horizontal");
    const hTrack = trackBox(hBar);
    const hThumb = thumb("Gallery", "horizontal");

    Object.defineProperty(vp, "scrollLeft", { configurable: true, get: () => -50 });
    vp.dispatchEvent(new Event("scroll"));
    await waitFor(() => expect(Math.abs(hThumb.getBoundingClientRect().left - hTrack.x)).toBeLessThan(2));

    delete (vp as { scrollLeft?: number }).scrollLeft;
    vp.dispatchEvent(new Event("scroll"));
    document.documentElement.dir = "rtl";
    vp.scrollLeft = -1e6;
    await settleFrames();

    const turnedTrack = trackBox(hBar);
    await waitFor(() =>
      expect(Math.abs(hThumb.getBoundingClientRect().left - turnedTrack.x)).toBeLessThan(2),
    );

    vp.scrollLeft = 0;
    vp.style.height = `${vp.scrollHeight}px`;
    await waitFor(() => expect(area("Gallery").hasAttribute("data-overflow-y")).toBe(false));
    controller.scrollToEnd({ behavior: "instant" });
    await waitFor(() => expect(vp.scrollLeft).toBeLessThan(-100));
  });
});

describe("JokiScrollArea: stickToEnd, scroll-to-end button, and controller", () => {
  test("sticks to end on growth without flashing data-scrolling, releases on scroll up, and re-sticks at end", async () => {
    mockReducedMotion(true);
    const controller = createScrollAreaController();
    render(ScrollAreaPlayground, { props: { type: "auto", chatController: controller } });
    await waitForMeasured("Messages", "y");

    const chatRoot = area("Messages");
    const chatVp = viewport("Messages");
    const jumpBtn = screen.getByRole("button", { name: "Jump to latest", hidden: true });

    await waitFor(() => {
      const m = scrollMetrics(chatVp);
      expect(m.maxTop - m.top).toBeLessThan(1);
    });
    expect(chatRoot.hasAttribute("data-sticking")).toBe(true);
    expect(controller.isSticking()).toBe(true);
    expect(jumpBtn.hasAttribute("inert")).toBe(true);
    expect(jumpBtn.getAttribute("data-state")).toBe("hidden");

    let scrollFlashes = 0;
    const observer = new MutationObserver(() => {
      if (chatRoot.hasAttribute("data-scrolling")) scrollFlashes += 1;
    });
    observer.observe(chatRoot, { attributes: true, attributeFilter: ["data-scrolling"] });
    await userEvent.click(screen.getByRole("button", { name: "Add message" }));
    await userEvent.click(screen.getByRole("button", { name: "Stream" }));
    await settleFrames();
    observer.disconnect();
    expect(scrollFlashes).toBe(0);
    expect(scrollMetrics(chatVp).maxTop - chatVp.scrollTop).toBeLessThan(1);

    const edgeInListener = await new Promise<[boolean, boolean]>((resolve) => {
      chatVp.addEventListener("scroll", () => resolve([controller.isAtStart(), controller.isAtEnd()]), {
        once: true,
      });
      controller.scrollToStart({ behavior: "instant" });
    });
    expect(edgeInListener).toEqual([true, false]);

    await waitFor(() => {
      expect(chatRoot.hasAttribute("data-sticking")).toBe(false);
      expect(jumpBtn.getAttribute("data-state")).toBe("visible");
      expect(jumpBtn.hasAttribute("inert")).toBe(false);
    });

    await userEvent.click(screen.getByRole("button", { name: "Add message" }));
    await settleFrames();
    expect(chatVp.scrollTop).toBe(0);

    jumpBtn.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => {
      expect(document.activeElement).toBe(chatVp);
      expect(chatRoot.hasAttribute("data-sticking")).toBe(true);
      expect(jumpBtn.getAttribute("data-state")).toBe("hidden");
      expect(scrollMetrics(chatVp).maxTop - chatVp.scrollTop).toBeLessThan(1);
    });
  });

  test("nested scroller wheel-up and widget-handled PageUp preserve sticking; text selection pauses follow", async () => {
    render(ScrollAreaPlayground, { props: { type: "auto" } });
    await waitForMeasured("Messages", "y");

    const chatRoot = area("Messages");
    const chatVp = viewport("Messages");
    await waitFor(() => expect(scrollMetrics(chatVp).maxTop - chatVp.scrollTop).toBeLessThan(1));

    const nested = document.createElement("pre");
    nested.style.cssText = "height:40px;overflow:auto;margin:0";
    nested.textContent = Array.from({ length: 12 }, (_, i) => `line ${i + 1}`).join("\n");
    chatVp.firstElementChild!.append(nested);
    nested.scrollTop = 60;
    await settleFrames();

    nested.dispatchEvent(new WheelEvent("wheel", { deltaY: -20, bubbles: true }));
    await settleFrames();
    expect(chatRoot.hasAttribute("data-sticking")).toBe(true);

    const widget = document.createElement("div");
    widget.tabIndex = 0;
    widget.addEventListener("keydown", (event) => event.preventDefault());
    chatVp.firstElementChild!.append(widget);
    widget.focus();
    widget.dispatchEvent(new KeyboardEvent("keydown", { key: "PageUp", bubbles: true, cancelable: true }));
    await settleFrames();
    expect(chatRoot.hasAttribute("data-sticking")).toBe(true);

    chatVp.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" }),
    );
    const heldTop = chatVp.scrollTop;
    screen.getByRole("button", { name: "Add message" }).click();
    await nextTick();
    await settleFrames();
    expect(chatVp.scrollTop).toBe(heldTop);

    window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, button: 0, pointerType: "mouse" }));
    await waitFor(() => expect(scrollMetrics(chatVp).maxTop - chatVp.scrollTop).toBeLessThan(1));
  });
});

describe("JokiScrollArea: SSR and hydration", () => {
  test("server-renders and hydrates cleanly without mismatches, then measures scrollbars and stickToEnd", async () => {
    const html = await renderToHtml("./fixtures/ScrollAreaPlayground.vue", { type: "auto" });
    const parsed = document.createElement("div");
    parsed.innerHTML = html;
    expect(parsed.querySelectorAll('.sa-scrollbar[aria-hidden="true"]').length).toBeGreaterThan(0);

    const { container } = await hydrate(ScrollAreaPlayground, { html, props: { type: "auto" } });
    await waitFor(() => {
      expect(scrollbar("Tags", "vertical", container).getAttribute("data-state")).toBe("visible");
      const chatVp = viewport("Messages", container);
      const m = scrollMetrics(chatVp);
      expect(m.maxTop).toBeGreaterThan(0);
      expect(m.maxTop - m.top).toBeLessThan(1);
    });
  });

  test("type='always' server-renders data-state='visible' and hydrates cleanly", async () => {
    const props = { type: "always" as const, showGallery: false, showChat: false };
    const html = await renderToHtml("./fixtures/ScrollAreaPlayground.vue", props);
    const parsed = document.createElement("div");
    parsed.innerHTML = html;
    expect(parsed.querySelector(".sa-short .sa-scrollbar")?.getAttribute("data-state")).toBe("visible");

    const { container } = await hydrate(ScrollAreaPlayground, { html, props });
    expect(scrollbar("Short", "vertical", container).getAttribute("data-state")).toBe("visible");
  });
});
