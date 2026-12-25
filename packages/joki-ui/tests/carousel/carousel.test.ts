import { cleanup, hydrate, render, renderToHtml, screen, waitFor, within, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import {
  createCarouselController,
  JokiCarouselContent,
  JokiCarouselIndicator,
  JokiCarouselIndicatorGroup,
  JokiCarouselItem,
  JokiCarouselNext,
  JokiCarouselPlayToggle,
  JokiCarouselPrevious,
  JokiCarouselViewport,
} from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import CarouselPlayground from "./fixtures/CarouselPlayground.vue";
import { createIntersectionEntry, isolatePageVisibility, mockReducedMotion } from "./fixtures/reduced-motion.ts";

const region = () => screen.getByRole("region", { name: "Featured products" });
const previousButton = () => screen.getByRole("button", { name: "Previous slide" });
const nextButton = () => screen.getByRole("button", { name: "Next slide" });
const indicator = (page: number) => screen.getByRole("tab", { name: `Slide ${page}` });
const playToggle = (playing: boolean) =>
  screen.getByRole("button", { name: playing ? "Stop slide rotation" : "Start slide rotation" });
const outputText = (name: string) =>
  document.querySelector<HTMLOutputElement>(`output[aria-label="${name}"]`)?.textContent?.trim() ?? "";

function visibleSlideIndices(): number[] {
  const slides = [...document.querySelectorAll<HTMLElement>(".carousel-slide")];
  return slides
    .map((el, index) => (el.hasAttribute("data-in-view") ? index : -1))
    .filter((index) => index !== -1);
}

async function expectShown(...indices: number[]): Promise<void> {
  await waitFor(() => {
    expect(visibleSlideIndices()).toEqual(indices);
  });
}

function dragViewport(
  viewport: HTMLElement,
  delta: number,
  options: { readonly axis?: "x" | "y"; readonly steps?: number; readonly stepDelayMs?: number } = {},
): Promise<void> {
  const { axis = "x", steps = 8, stepDelayMs = 8 } = options;
  const rect = viewport.getBoundingClientRect();
  const startX = rect.left + rect.width / 2;
  const startY = rect.top + rect.height / 2;
  const pointerId = 7;

  return new Promise((resolve) => {
    viewport.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        button: 0,
        pointerId,
        pointerType: "mouse",
        clientX: startX,
        clientY: startY,
      }),
    );

    let step = 0;
    const tick = () => {
      step += 1;
      const ratio = step / steps;
      const clientX = axis === "x" ? startX + delta * ratio : startX;
      const clientY = axis === "y" ? startY + delta * ratio : startY;
      document.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          cancelable: true,
          button: 0,
          pointerId,
          pointerType: "mouse",
          clientX,
          clientY,
        }),
      );
      if (step < steps) {
        setTimeout(tick, stepDelayMs);
      } else {
        setTimeout(() => {
          document.dispatchEvent(
            new PointerEvent("pointerup", {
              bubbles: true,
              cancelable: true,
              button: 0,
              pointerId,
              pointerType: "mouse",
              clientX,
              clientY,
            }),
          );
          resolve();
        }, stepDelayMs);
      }
    };
    setTimeout(tick, stepDelayMs);
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.dir = "";
  cleanup();
});

describe("JokiCarousel: structure and WAI-ARIA", () => {
  test("passes the WAI-ARIA carousel pattern check in both LTR and RTL", async () => {
    await checkPatternInBothDirections("carousel", async (container) => {
      render(CarouselPlayground, { container });
      await expectShown(0);
    });
  });

  test("exposes region, slide groups, automatic slide names, inert out-of-view slides, and polite live region", async () => {
    render(CarouselPlayground);
    await expectShown(0);

    expect(region().getAttribute("aria-roledescription")).toBe("carousel");
    expect(region().getAttribute("data-orientation")).toBe("horizontal");
    expect(region().getAttribute("data-state")).toBe("idle");

    const content = document.querySelector<HTMLElement>(".carousel-content")!;
    expect(content.getAttribute("aria-live")).toBe("polite");
    expect(content.getAttribute("aria-atomic")).toBe("false");

    const slides = [...document.querySelectorAll<HTMLElement>(".carousel-slide")];
    expect(slides).toHaveLength(5);
    expect(slides[0]!.getAttribute("role")).toBe("group");
    expect(slides[0]!.getAttribute("aria-roledescription")).toBe("slide");
    expect(slides[0]!.getAttribute("aria-label")).toBe("1 of 5");
    expect(slides[0]!.getAttribute("data-state")).toBe("active");
    expect(slides[0]!.hasAttribute("inert")).toBe(false);
    expect(slides[0]!.getAttribute("aria-hidden")).toBeNull();

    for (let i = 1; i < slides.length; i++) {
      expect(slides[i]!.getAttribute("aria-label")).toBe(`${i + 1} of 5`);
      expect(slides[i]!.getAttribute("data-state")).toBe("inactive");
      expect(slides[i]!.hasAttribute("inert")).toBe(true);
      expect(slides[i]!.getAttribute("aria-hidden")).toBe("true");
    }

    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "View desk lamp" })).toBeTruthy();
  });

  test("Tab reaches only the slides currently in view", async () => {
    render(CarouselPlayground, { props: { showPlayToggle: false } });
    await expectShown(0);

    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "View desk lamp" }));
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(previousButton());

    await userEvent.click(nextButton());
    await expectShown(1);
    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "View ceramic mug" }));
  });

  test("honors --joki-carousel-display override for grid layouts", async () => {
    render(CarouselPlayground);
    await expectShown(0);

    const content = document.querySelector<HTMLElement>(".carousel-content")!;
    expect(getComputedStyle(content).display).toBe("flex");

    const style = document.createElement("style");
    style.textContent = `.carousel-content { --joki-carousel-display: grid; grid-auto-flow: column; grid-auto-columns: 100%; }`;
    document.head.appendChild(style);
    try {
      expect(getComputedStyle(content).display).toBe("grid");
      await userEvent.click(nextButton());
      await expectShown(1);
    } finally {
      style.remove();
    }
  });

  test("parts rendered outside JokiCarousel without a controller throw clear errors", () => {
    const parts = [
      [JokiCarouselViewport, "JokiCarouselViewport"],
      [JokiCarouselContent, "JokiCarouselContent"],
      [JokiCarouselItem, "JokiCarouselItem"],
      [JokiCarouselPrevious, "JokiCarouselPrevious"],
      [JokiCarouselNext, "JokiCarouselNext"],
      [JokiCarouselIndicatorGroup, "JokiCarouselIndicatorGroup"],
      [JokiCarouselIndicator, "JokiCarouselIndicator"],
      [JokiCarouselPlayToggle, "JokiCarouselPlayToggle"],
    ] as const;

    for (const [Part, name] of parts) {
      expect(() => render(Part)).toThrow(`<${name}> must be used inside <JokiCarousel>`);
    }
  });
});

describe("JokiCarousel: navigation, indicators, pages, and controller", () => {
  test("Previous and Next step slides, carry type=button, and stay focusable with aria-disabled at ends", async () => {
    render(CarouselPlayground);
    await expectShown(0);

    expect(previousButton().getAttribute("type")).toBe("button");
    expect(nextButton().getAttribute("type")).toBe("button");
    expect(previousButton().getAttribute("aria-disabled")).toBe("true");
    expect(nextButton().getAttribute("aria-disabled")).toBeNull();

    nextButton().focus();
    for (let index = 1; index < 5; index++) {
      await userEvent.keyboard("{Enter}");
      await expectShown(index);
    }

    expect(document.activeElement).toBe(nextButton());
    expect(nextButton().getAttribute("aria-disabled")).toBe("true");
    expect(previousButton().getAttribute("aria-disabled")).toBeNull();
    expect(outputText("Last page")).toBe("5");
    expect(outputText("Last reason")).toBe("next-press");

    await userEvent.click(previousButton());
    await expectShown(3);
    expect(outputText("Last page")).toBe("4");
    expect(outputText("Last reason")).toBe("previous-press");
  });

  test("indicators form a roving tablist with aria-selected, aria-controls, and arrow/Home/End navigation", async () => {
    render(CarouselPlayground);
    await expectShown(0);

    const slide2 = document.querySelectorAll<HTMLElement>(".carousel-slide")[1]!;
    expect(indicator(1).getAttribute("aria-selected")).toBe("true");
    expect(indicator(1).getAttribute("data-state")).toBe("active");
    expect(indicator(1).getAttribute("tabindex")).toBe("0");
    expect(indicator(2).getAttribute("aria-selected")).toBe("false");
    expect(indicator(2).getAttribute("data-state")).toBe("inactive");
    expect(indicator(2).getAttribute("tabindex")).toBe("-1");
    expect(indicator(2).getAttribute("aria-controls")).toBe(slide2.id);

    await userEvent.click(indicator(4));
    await expectShown(3);
    expect(outputText("Last page")).toBe("4");
    expect(outputText("Last reason")).toBe("item-press");
    expect(indicator(4).getAttribute("tabindex")).toBe("0");
    expect(indicator(1).getAttribute("tabindex")).toBe("-1");

    indicator(4).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(indicator(5));
    await expectShown(4);
    expect(outputText("Last reason")).toBe("list-navigation");

    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(indicator(1));
    await expectShown(0);

    await userEvent.keyboard("{End}");
    expect(document.activeElement).toBe(indicator(5));
    await expectShown(4);

    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(indicator(1));
    await expectShown(0);
  });

  test("multi-slide views group pages, hide extra indicators, and support slidesPerPage auto", async () => {
    render(CarouselPlayground, { props: { perView: 3 } });
    await expectShown(0, 1, 2);
    expect(screen.getAllByRole("tab")).toHaveLength(3);

    await userEvent.click(nextButton());
    await expectShown(1, 2, 3);
    await userEvent.click(nextButton());
    await expectShown(2, 3, 4);
    expect(nextButton().getAttribute("aria-disabled")).toBe("true");

    cleanup();
    render(CarouselPlayground, { props: { perView: 2, slidesPerPage: "auto" } });
    await expectShown(0, 1);
    await userEvent.click(nextButton());
    await expectShown(2, 3);
    await userEvent.click(nextButton());
    await expectShown(3, 4);
  });

  test("supports controlled v-model:page, cancelable pageChange, pageChangeComplete, and external controller", async () => {
    const controller = createCarouselController();
    const controlledPage = shallowRef(1);
    render(
      withProps(CarouselPlayground, () => ({
        page: controlledPage.value,
        controller,
        cancelPage: 2,
        onUpdatePage: (value: number) => {
          controlledPage.value = value;
        },
      })),
    );
    await expectShown(0);

    await userEvent.click(nextButton());
    await nextTick();
    expect(controlledPage.value).toBe(1);
    await expectShown(0);

    await userEvent.click(screen.getByRole("button", { name: "Show page 4" }));
    await expectShown(3);
    expect(controlledPage.value).toBe(4);
    expect(outputText("Last reason")).toBe("imperative");
    await waitFor(() => expect(outputText("Rested on")).toBe("4"));

    await userEvent.click(screen.getByRole("button", { name: "Next from outside" }));
    await expectShown(4);
    expect(controlledPage.value).toBe(5);
  });

  test("publishes --joki-carousel-progress and --joki-carousel-item-progress CSS custom properties", async () => {
    render(CarouselPlayground);
    await expectShown(0);

    const rootProgress = () => getComputedStyle(region()).getPropertyValue("--joki-carousel-progress").trim();
    const itemProgress = () =>
      [...document.querySelectorAll<HTMLElement>(".carousel-slide")].map((el) =>
        getComputedStyle(el).getPropertyValue("--joki-carousel-item-progress").trim(),
      );

    await waitFor(() => expect(rootProgress()).toBe("0.0000"));
    expect(itemProgress()).toEqual(["0.0000", "1.0000", "1.0000", "1.0000", "1.0000"]);

    await userEvent.click(nextButton());
    await expectShown(1);
    await waitFor(() => expect(rootProgress()).toBe("0.2500"));
    await waitFor(() =>
      expect(itemProgress()).toEqual(["-1.0000", "0.0000", "1.0000", "1.0000", "1.0000"]),
    );

    await userEvent.click(indicator(5));
    await expectShown(4);
    await waitFor(() => expect(rootProgress()).toBe("1.0000"));
  });

  test("clicking a peeking slide navigates to it", async () => {
    render(CarouselPlayground, { props: { perView: 1.25 } });
    await expectShown(0);

    const viewport = document.querySelector<HTMLElement>(".carousel-viewport")!;
    const box = viewport.getBoundingClientRect();
    viewport.dispatchEvent(
      new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        clientX: box.right - 10,
        clientY: box.top + box.height / 2,
      }),
    );

    await expectShown(1);
    expect(outputText("Last reason")).toBe("item-press");
  });

  test("disabled removes carousel roles, inert attributes, and hides controls until re-enabled", async () => {
    const disabled = shallowRef(true);
    render(withProps(CarouselPlayground, () => ({ disabled: disabled.value })));
    await nextTick();

    expect(screen.queryByRole("region", { name: "Featured products" })).toBeNull();
    expect(document.querySelector(".carousel-next")?.hasAttribute("hidden")).toBe(true);
    expect(document.querySelector(".carousel-indicators")?.hasAttribute("hidden")).toBe(true);
    for (const slide of document.querySelectorAll<HTMLElement>(".carousel-slide")) {
      expect(slide.getAttribute("role")).toBeNull();
      expect(slide.getAttribute("aria-roledescription")).toBeNull();
      expect(slide.hasAttribute("inert")).toBe(false);
    }

    disabled.value = false;
    await expectShown(0);
    expect(region()).toBeTruthy();
    expect(nextButton().hasAttribute("hidden")).toBe(false);
    await userEvent.click(nextButton());
    await expectShown(1);
  });
});

describe("JokiCarousel: keyboard navigation and orientation", () => {
  test("horizontal viewport arrows, Home, and End page slides and move focus to the incoming slide", async () => {
    render(CarouselPlayground, { props: { includeInputOnSlide: 2 } });
    await expectShown(0);

    screen.getByRole("link", { name: "View desk lamp" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    await expectShown(1);
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "2 of 5" }));

    await userEvent.keyboard("{ArrowRight}");
    await expectShown(2);
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "3 of 5" }));

    const input = screen.getByRole("textbox", { name: "Gift note" });
    input.focus();
    await userEvent.keyboard("abc{ArrowLeft}{ArrowRight}");
    expect(document.activeElement).toBe(input);
    expect(outputText("Last page")).toBe("3");

    screen.getByRole("link", { name: "View oak shelf" }).focus();
    await userEvent.keyboard("{End}");
    await expectShown(4);
    await userEvent.keyboard("{Home}");
    await expectShown(0);
  });

  test("vertical carousel pages with ArrowDown/ArrowUp and vertical drags while ignoring ArrowRight", async () => {
    render(CarouselPlayground, { props: { orientation: "vertical" } });
    await expectShown(0);
    expect(region().getAttribute("data-orientation")).toBe("vertical");

    screen.getByRole("link", { name: "View desk lamp" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(outputText("Last page")).toBe("");

    await userEvent.keyboard("{ArrowDown}");
    await expectShown(1);
    await userEvent.keyboard("{ArrowUp}");
    await expectShown(0);

    const viewport = document.querySelector<HTMLElement>(".carousel-viewport")!;
    await dragViewport(viewport, -100, { axis: "y" });
    await expectShown(1);
  });
});

describe("JokiCarousel: seamless loop", () => {
  test("wraps seamlessly across ends without rewinding backward and keeps Previous/Next enabled", async () => {
    render(CarouselPlayground, { props: { loop: true } });
    await expectShown(0);

    expect(previousButton().getAttribute("aria-disabled")).toBeNull();
    expect(nextButton().getAttribute("aria-disabled")).toBeNull();

    await userEvent.click(previousButton());
    await expectShown(4);
    await waitFor(() => expect(outputText("Rested on")).toBe("5"));
    expect(outputText("Last page")).toBe("5");

    const viewport = document.querySelector<HTMLElement>(".carousel-viewport")!;
    const slides = [...document.querySelectorAll<HTMLElement>(".carousel-slide")];
    const readPositions = () => {
      const bounds = viewport.getBoundingClientRect();
      return slides.map((slide) => {
        const box = slide.getBoundingClientRect();
        return box.right > bounds.left && box.left < bounds.right ? box.left : null;
      });
    };
    let lastPositions = readPositions();
    let maxBackward = 0;
    let watching = true;
    const sample = () => {
      const now = readPositions();
      for (let index = 0; index < now.length; index++) {
        const before = lastPositions[index];
        const current = now[index];
        if (before !== null && before !== undefined && current !== null && current !== undefined) {
          maxBackward = Math.max(maxBackward, current - before);
        }
      }
      lastPositions = now;
      if (watching) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    try {
      await userEvent.click(nextButton());
      await expectShown(0);
      await waitFor(() => expect(outputText("Rested on")).toBe("1"));
      expect(outputText("Last page")).toBe("1");
      expect(maxBackward).toBeLessThan(12);
    } finally {
      watching = false;
    }

    const rootProgress = () => getComputedStyle(region()).getPropertyValue("--joki-carousel-progress").trim();
    await waitFor(() => expect(rootProgress()).toBe("0.0000"));
    await userEvent.click(previousButton());
    await expectShown(4);
    await waitFor(() => expect(rootProgress()).toBe("0.8000"));
  });

  test("loop supports dragging backward from first slide to last and multi-slide wrap", async () => {
    render(CarouselPlayground, { props: { loop: true } });
    await expectShown(0);

    const viewport = document.querySelector<HTMLElement>(".carousel-viewport")!;
    await dragViewport(viewport, 220);
    await expectShown(4);
    expect(outputText("Last page")).toBe("5");

    cleanup();
    render(CarouselPlayground, { props: { loop: true, perView: 3 } });
    await expectShown(0, 1, 2);
    await userEvent.click(previousButton());
    await expectShown(0, 1, 4);
    expect(outputText("Last page")).toBe("5");
  });
});

describe("JokiCarousel: drag and native scroll tracking", () => {
  test("mouse drag moves slides, slow short drag settles back, and drag on a link swallows click", async () => {
    render(CarouselPlayground);
    await expectShown(0);

    const viewport = document.querySelector<HTMLElement>(".carousel-viewport")!;
    await dragViewport(viewport, -220);
    await expectShown(1);
    expect(outputText("Last reason")).toBe("swipe");

    await dragViewport(viewport, 220);
    await expectShown(0);

    await dragViewport(viewport, -30, { steps: 10, stepDelayMs: 25 });
    await expectShown(0);

    const link = screen.getByRole("link", { name: "View desk lamp" });
    await dragViewport(viewport, -220);
    link.click();
    await expectShown(1);
    expect(outputText("Clicked link")).toBe("");
  });

  test("drag: false ignores pointer drags", async () => {
    render(CarouselPlayground, { props: { drag: false } });
    await expectShown(0);

    const viewport = document.querySelector<HTMLElement>(".carousel-viewport")!;
    await dragViewport(viewport, -200);
    await expectShown(0);
    expect(outputText("Last page")).toBe("");
  });

  test("native scroll updates current page with reason scroll", async () => {
    render(CarouselPlayground);
    await expectShown(0);

    const viewport = document.querySelector<HTMLElement>(".carousel-viewport")!;
    viewport.scrollLeft = 400;
    viewport.dispatchEvent(new Event("scroll"));
    viewport.dispatchEvent(new Event("scrollend"));

    await expectShown(1);
    await waitFor(() => expect(outputText("Last page")).toBe("2"));
    expect(outputText("Last reason")).toBe("scroll");
  });
});

describe("JokiCarousel: RTL", () => {
  test("handles RTL slide order, ArrowLeft/ArrowRight swap, indicator arrows, dragging, loop, and dynamic dir switch", async () => {
    const wrapper = document.createElement("div");
    wrapper.dir = "rtl";
    document.body.appendChild(wrapper);
    try {
      render(CarouselPlayground, { container: wrapper });
      await expectShown(0);

      const slides = [...wrapper.querySelectorAll<HTMLElement>(".carousel-slide")];
      expect(slides[1]!.getBoundingClientRect().left).toBeLessThan(slides[0]!.getBoundingClientRect().left);

      screen.getByRole("link", { name: "View desk lamp" }).focus();
      await userEvent.keyboard("{ArrowLeft}");
      await expectShown(1);
      await userEvent.keyboard("{ArrowRight}");
      await expectShown(0);

      indicator(1).focus();
      await userEvent.keyboard("{ArrowLeft}");
      expect(document.activeElement).toBe(indicator(2));
      await expectShown(1);
      await waitFor(() => expect(outputText("Rested on")).toBe("2"));

      const viewport = wrapper.querySelector<HTMLElement>(".carousel-viewport")!;
      await dragViewport(viewport, 220);
      await expectShown(2);
      await waitFor(() => expect(outputText("Rested on")).toBe("3"));

      wrapper.dir = "ltr";
      await userEvent.click(nextButton());
      await expectShown(3);
      await waitFor(() => expect(outputText("Rested on")).toBe("4"));
      await dragViewport(viewport, -220);
      await expectShown(4);
    } finally {
      cleanup();
      wrapper.remove();
    }
  });

  test("RTL looping carousel drags left from first slide to last", async () => {
    const wrapper = document.createElement("div");
    wrapper.dir = "rtl";
    document.body.appendChild(wrapper);
    try {
      render(CarouselPlayground, { container: wrapper, props: { loop: true } });
      await expectShown(0);
      const viewport = wrapper.querySelector<HTMLElement>(".carousel-viewport")!;
      await dragViewport(viewport, -220);
      await expectShown(4);
      expect(outputText("Last page")).toBe("5");
    } finally {
      cleanup();
      wrapper.remove();
    }
  });
});

describe("JokiCarousel: autoplay, pause on hover/focus, and reduced motion", () => {
  test("rotates automatically wrapping past the last slide, toggles aria-live, pauses on hover preserving remaining time, and stops on keyboard focus or user navigation", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    isolatePageVisibility();
    render(CarouselPlayground, { props: { defaultPlaying: true, interval: 1000 } });
    await userEvent.hover(screen.getByRole("button", { name: "Before" }));
    await expectShown(0);

    const content = document.querySelector<HTMLElement>(".carousel-content")!;
    expect(region().getAttribute("data-state")).toBe("playing");
    expect(content.getAttribute("aria-live")).toBe("off");
    expect(playToggle(true)).toBeTruthy();

    await vi.advanceTimersByTimeAsync(1000);
    await expectShown(1);
    expect(outputText("Last reason")).toBe("timeout");

    await vi.advanceTimersByTimeAsync(400);
    region().dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("paused");
    expect(playToggle(true).getAttribute("data-state")).toBe("paused");

    await vi.advanceTimersByTimeAsync(2000);
    expect(outputText("Last page")).toBe("2");

    region().dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("playing");
    await vi.advanceTimersByTimeAsync(600);
    await expectShown(2);

    await vi.advanceTimersByTimeAsync(1000);
    await expectShown(3);
    await vi.advanceTimersByTimeAsync(1000);
    await expectShown(4);
    await vi.advanceTimersByTimeAsync(1000);
    await expectShown(0);

    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.keyboard("{Tab}");
    await waitFor(() => expect(region().getAttribute("data-state")).toBe("idle"));
    expect(playToggle(false)).toBeTruthy();
    expect(content.getAttribute("aria-live")).toBe("polite");
    expect(outputText("Last playing reason")).toBe("focus-in");

    playToggle(false).click();
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("playing");
    nextButton().click();
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("idle");
    expect(outputText("Last playing reason")).toBe("next-press");
  });

  test("uncontrolled defaultPlaying respects prefers-reduced-motion: reduce while PlayToggle still starts it", async () => {
    mockReducedMotion();
    isolatePageVisibility();

    render(CarouselPlayground, { props: { defaultPlaying: true, interval: 500 } });
    await userEvent.hover(screen.getByRole("button", { name: "Before" }));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    await nextTick();
    await Promise.resolve();
    await nextTick();
    expect(visibleSlideIndices()).toEqual([0]);

    expect(region().getAttribute("data-state")).toBe("idle");
    expect(playToggle(false)).toBeTruthy();
    await vi.advanceTimersByTimeAsync(1200);
    await nextTick();
    expect(outputText("Last page")).toBe("");

    playToggle(false).click();
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("playing");
    await vi.advanceTimersByTimeAsync(500);
    await nextTick();
    expect(visibleSlideIndices()).toEqual([1]);
  });

  test("disabling while touch-held clears transient pause and resumes rotation when re-enabled", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    mockReducedMotion();
    isolatePageVisibility();

    const disabled = shallowRef(false);
    render(
      withProps(CarouselPlayground, () => ({
        playing: true,
        interval: 400,
        disabled: disabled.value,
      })),
    );
    await userEvent.hover(screen.getByRole("button", { name: "Before" }));
    await nextTick();
    await Promise.resolve();
    await nextTick();
    expect(visibleSlideIndices()).toEqual([0]);
    expect(region().getAttribute("data-state")).toBe("playing");

    const viewport = document.querySelector<HTMLElement>(".carousel-viewport")!;
    viewport.dispatchEvent(new Event("touchstart"));
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("paused");

    disabled.value = true;
    await nextTick();
    disabled.value = false;
    await nextTick();
    await Promise.resolve();
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("playing");

    await vi.advanceTimersByTimeAsync(400);
    await nextTick();
    expect(visibleSlideIndices()).toEqual([1]);
  });

  test("a canceled or no-op navigation while playing keeps rotation active", async () => {
    mockReducedMotion();
    isolatePageVisibility();

    render(CarouselPlayground, { props: { playing: undefined, defaultPlaying: false, interval: 500, cancelPage: 2 } });
    await userEvent.hover(screen.getByRole("button", { name: "Before" }));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    await nextTick();
    await Promise.resolve();
    await nextTick();

    playToggle(false).click();
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("playing");

    indicator(1).click();
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("playing");

    nextButton().click();
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("playing");
    expect(visibleSlideIndices()).toEqual([0]);
  });

  test("pauses when document is hidden or carousel leaves viewport and resumes when both clear", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    mockReducedMotion();
    let visibility: DocumentVisibilityState = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
    let observerCallback: IntersectionObserverCallback | undefined;
    vi.stubGlobal(
      "IntersectionObserver",
      class ControlledIntersectionObserver {
        constructor(callback: IntersectionObserverCallback) {
          observerCallback = callback;
        }
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
        takeRecords(): IntersectionObserverEntry[] {
          return [];
        }
      },
    );

    render(CarouselPlayground, { props: { playing: true, interval: 500 } });
    await userEvent.hover(screen.getByRole("button", { name: "Before" }));
    await nextTick();
    await Promise.resolve();
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("playing");

    visibility = "hidden";
    document.dispatchEvent(new Event("visibilitychange"));
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("paused");

    observerCallback?.(
      [createIntersectionEntry(region(), false)],
      {} as IntersectionObserver,
    );
    await nextTick();

    visibility = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("paused");

    observerCallback?.(
      [createIntersectionEntry(region(), true)],
      {} as IntersectionObserver,
    );
    await nextTick();
    expect(region().getAttribute("data-state")).toBe("playing");
  });
});

describe("JokiCarousel: SSR and hydration", () => {
  test("default carousel server-renders semantic markup and hydrates cleanly", async () => {
    const html = await renderToHtml("./fixtures/CarouselPlayground.vue", {});
    const page = document.createElement("div");
    page.innerHTML = html;
    expect(page.querySelector('[role="region"]')?.getAttribute("aria-roledescription")).toBe("carousel");
    expect(page.querySelectorAll('[role="group"][aria-roledescription="slide"]')).toHaveLength(5);
    expect(page.querySelectorAll('[role="tab"]')).toHaveLength(5);
    expect(page.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim()).toBe("1");

    const { container } = await hydrate(CarouselPlayground, { html });
    await expectShown(0);
    await userEvent.click(within(container).getByRole("button", { name: "Next slide" }));
    await expectShown(1);
    expect(within(container).getByRole("tab", { name: "Slide 2" }).getAttribute("aria-selected")).toBe("true");
  });

  test("hydrates on defaultPage 3 without firing a change", async () => {
    const props = { defaultPage: 3 };
    const html = await renderToHtml("./fixtures/CarouselPlayground.vue", props);
    const { container } = await hydrate(CarouselPlayground, { html, props });

    await expectShown(2);
    expect(within(container).getByRole("tab", { name: "Slide 3" }).getAttribute("aria-selected")).toBe("true");
    expect(outputText("Last page")).toBe("");
  });

  test("hydrates a multi-slide view and hides extra indicators", async () => {
    const props = { perView: 3 };
    const html = await renderToHtml("./fixtures/CarouselPlayground.vue", props);
    const { container } = await hydrate(CarouselPlayground, { html, props });

    await expectShown(0, 1, 2);
    expect(within(container).getAllByRole("tab")).toHaveLength(3);
  });

  test("hydrates a rotating carousel without mismatches", async () => {
    const props = { defaultPlaying: true, interval: 5000 };
    const html = await renderToHtml("./fixtures/CarouselPlayground.vue", props);
    const { container } = await hydrate(CarouselPlayground, { html, props });

    await expectShown(0);
    expect(within(container).getByRole("button", { name: "Stop slide rotation" })).toBeTruthy();
    expect(within(container).getByRole("region", { name: "Featured products" }).getAttribute("data-state")).toBe(
      "playing",
    );
  });
});
