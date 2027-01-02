import { hydrate, render, renderToHtml, screen, waitFor, within, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import {
  JokiNavigationMenuContent,
  JokiNavigationMenuIndicator,
  JokiNavigationMenuItem,
  JokiNavigationMenuLink,
  JokiNavigationMenuList,
  JokiNavigationMenuTrigger,
  JokiNavigationMenuViewport,
} from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import BadTriggerUsage from "./fixtures/BadTriggerUsage.vue";
import SiteNavMenu from "./fixtures/SiteNavMenu.vue";

function pointerEvent(
  type: "pointerenter" | "pointermove" | "pointerleave" | "pointerdown" | "pointerup" | "pointercancel",
  options: { clientX?: number; clientY?: number; pointerType?: string; relatedTarget?: EventTarget | null } = {},
): PointerEvent {
  return new PointerEvent(type, {
    bubbles: type !== "pointerenter" && type !== "pointerleave",
    pointerType: options.pointerType ?? "mouse",
    clientX: options.clientX ?? 0,
    clientY: options.clientY ?? 0,
    relatedTarget: options.relatedTarget ?? null,
  });
}

function centerOf(el: Element): { x: number; y: number } {
  const rect = el.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

beforeEach(async () => {
  await userEvent.unhover(document.body);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("JokiNavigationMenu WAI-ARIA disclosure pattern", () => {
  test.each([
    { label: "viewport mode", viewport: true },
    { label: "standalone mode", viewport: false },
  ])("$label passes the disclosure pattern check in both directions and uses no menu roles", async ({ viewport }) => {
    await checkPatternInBothDirections("disclosure", async (container) => {
      render(SiteNavMenu, { container, props: { viewport, disabledTrigger: true } });
      expect(container.querySelector('[role="menu"], [role="menubar"], [role="menuitem"]')).toBeNull();
      expect(within(container).getByRole("navigation", { name: "Main" })).toBeTruthy();
      return within(container).getByRole("navigation", { name: "Main" });
    });
  });

  test("parts used outside their required parent throw clear errors", () => {
    expect(() => render(JokiNavigationMenuList)).toThrow("<JokiNavigationMenuList> must be used inside <JokiNavigationMenu>");
    expect(() => render(JokiNavigationMenuItem)).toThrow("<JokiNavigationMenuItem> must be used inside <JokiNavigationMenu>");
    expect(() => render(JokiNavigationMenuTrigger)).toThrow("<JokiNavigationMenuTrigger> must be used inside <JokiNavigationMenu>");
    expect(() => render(JokiNavigationMenuContent)).toThrow("<JokiNavigationMenuContent> must be used inside <JokiNavigationMenu>");
    expect(() => render(JokiNavigationMenuLink)).toThrow("<JokiNavigationMenuLink> must be used inside <JokiNavigationMenu>");
    expect(() => render(JokiNavigationMenuViewport)).toThrow("<JokiNavigationMenuViewport> must be used inside <JokiNavigationMenu>");
    expect(() => render(JokiNavigationMenuIndicator)).toThrow("<JokiNavigationMenuIndicator> must be used inside <JokiNavigationMenu>");

    expect(() => render(BadTriggerUsage)).toThrow(
      "<JokiNavigationMenuTrigger> must be used inside <JokiNavigationMenuItem>",
    );
  });
});

describe("JokiNavigationMenu pointer and hover intent", () => {
  test("resting the pointer on a trigger waits for delay before opening, and leaving early cancels", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(SiteNavMenu, { props: { openDelay: 120, closeDelay: 80 } });
    const products = screen.getByRole("button", { name: "Products" });
    const c = centerOf(products);

    products.dispatchEvent(pointerEvent("pointerenter", { clientX: c.x, clientY: c.y }));
    vi.advanceTimersByTime(60);
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("false");

    products.dispatchEvent(pointerEvent("pointerleave", { clientX: 0, clientY: 0 }));
    vi.advanceTimersByTime(100);
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("false");

    products.dispatchEvent(pointerEvent("pointerenter", { clientX: c.x, clientY: c.y }));
    vi.advanceTimersByTime(120);
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "Analytics" })).toBeTruthy();
  });

  test("moving along the bar switches at once, and moving into the panel keeps it open while leaving closes after closeDelay", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(SiteNavMenu, { props: { openDelay: 100, closeDelay: 80 } });
    const products = screen.getByRole("button", { name: "Products" });
    const guides = screen.getByRole("button", { name: "Guides" });
    const pc = centerOf(products);
    const gc = centerOf(guides);

    products.dispatchEvent(pointerEvent("pointerenter", { clientX: pc.x, clientY: pc.y }));
    vi.advanceTimersByTime(100);
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("true");

    products.dispatchEvent(pointerEvent("pointerleave", { clientX: pc.x + 15, clientY: pc.y, relatedTarget: guides }));
    guides.dispatchEvent(pointerEvent("pointerenter", { clientX: gc.x, clientY: gc.y }));
    await nextTick();
    expect(guides.getAttribute("aria-expanded")).toBe("true");
    expect(products.getAttribute("aria-expanded")).toBe("false");

    const viewport = document.querySelector<HTMLElement>(".nav-viewport")!;
    guides.dispatchEvent(pointerEvent("pointerleave", { clientX: gc.x, clientY: gc.y + 10, relatedTarget: viewport }));
    viewport.dispatchEvent(pointerEvent("pointerenter", { clientX: gc.x, clientY: gc.y + 40 }));
    vi.advanceTimersByTime(200);
    await nextTick();
    expect(guides.getAttribute("aria-expanded")).toBe("true");

    const outside = screen.getByRole("button", { name: "After" });
    viewport.dispatchEvent(pointerEvent("pointerleave", { clientX: 0, clientY: 0, relatedTarget: outside }));
    vi.advanceTimersByTime(40);
    await nextTick();
    expect(guides.getAttribute("aria-expanded")).toBe("true");
    vi.advanceTimersByTime(60);
    await nextTick();
    expect(guides.getAttribute("aria-expanded")).toBe("false");
  });

  test("crossing another trigger diagonally toward a wide open panel keeps the open panel until resting on the crossed trigger", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(SiteNavMenu, { props: { openDelay: 0, closeDelay: 100, widePanel: true } });
    const products = screen.getByRole("button", { name: "Products" });
    const guides = screen.getByRole("button", { name: "Guides" });
    const pRect = products.getBoundingClientRect();
    const gRect = guides.getBoundingClientRect();

    products.dispatchEvent(pointerEvent("pointerenter", { clientX: pRect.left + 10, clientY: pRect.top + 10 }));
    await nextTick();
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("true");

    products.dispatchEvent(
      pointerEvent("pointerleave", {
        clientX: pRect.right - 4,
        clientY: pRect.top + 2,
        relatedTarget: guides,
      }),
    );
    guides.dispatchEvent(
      pointerEvent("pointerenter", {
        clientX: gRect.left + 8,
        clientY: gRect.bottom - 2,
      }),
    );
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("true");
    expect(guides.getAttribute("aria-expanded")).toBe("false");

    vi.advanceTimersByTime(320);
    await nextTick();
    expect(guides.getAttribute("aria-expanded")).toBe("true");
    expect(products.getAttribute("aria-expanded")).toBe("false");
  });

  test("touch pointer events are ignored for hover, tap toggles, openOnHover=false disables hover, and outside press closes", async () => {
    render(SiteNavMenu, { props: { openDelay: 0, closeDelay: 0 } });
    const products = screen.getByRole("button", { name: "Products" });
    const pc = centerOf(products);

    products.dispatchEvent(pointerEvent("pointerenter", { pointerType: "touch", clientX: pc.x, clientY: pc.y }));
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("false");

    products.dispatchEvent(pointerEvent("pointerdown", { pointerType: "touch", clientX: pc.x, clientY: pc.y }));
    products.click();
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("true");

    await userEvent.click(screen.getByRole("button", { name: "After" }));
    await waitFor(() => expect(products.getAttribute("aria-expanded")).toBe("false"));
  });

  test("Escape closes a hover-opened panel even when focus stays outside and keeps it closed while the pointer rests", async () => {
    render(SiteNavMenu, { props: { openDelay: 0, closeDelay: 0 } });
    const before = screen.getByRole("button", { name: "Before" });
    const products = screen.getByRole("button", { name: "Products" });
    const pc = centerOf(products);

    before.focus();
    products.dispatchEvent(pointerEvent("pointerenter", { clientX: pc.x, clientY: pc.y }));
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(before);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(products.getAttribute("aria-expanded")).toBe("false"));
    expect(document.activeElement).toBe(before);

    products.dispatchEvent(pointerEvent("pointermove", { clientX: pc.x + 1, clientY: pc.y }));
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("false");
  });

  test("openOnHover=false makes it a click-only menu", async () => {
    render(SiteNavMenu, { props: { openDelay: 0, openOnHover: false } });
    const products = screen.getByRole("button", { name: "Products" });
    const pc = centerOf(products);
    products.dispatchEvent(pointerEvent("pointerenter", { clientX: pc.x, clientY: pc.y }));
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("false");

    await userEvent.click(products);
    expect(products.getAttribute("aria-expanded")).toBe("true");
  });

  test("cancelled or abandoned pointer press clears stale pointer type before a zero-detail click on a hover-open menu", async () => {
    render(SiteNavMenu, { props: { openDelay: 0, closeDelay: 0 } });
    const products = screen.getByRole("button", { name: "Products" });
    const after = screen.getByRole("button", { name: "After" });
    const pc = centerOf(products);

    products.dispatchEvent(pointerEvent("pointerenter", { clientX: pc.x, clientY: pc.y }));
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("true");

    products.dispatchEvent(pointerEvent("pointerdown", { clientX: pc.x, clientY: pc.y }));
    products.dispatchEvent(pointerEvent("pointercancel", { clientX: pc.x, clientY: pc.y }));
    products.click();
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("false");

    products.dispatchEvent(pointerEvent("pointerleave", { clientX: 0, clientY: 0, relatedTarget: after }));
    await nextTick();
    products.dispatchEvent(pointerEvent("pointerenter", { clientX: pc.x, clientY: pc.y }));
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("true");

    products.dispatchEvent(pointerEvent("pointerdown", { clientX: pc.x, clientY: pc.y }));
    after.dispatchEvent(pointerEvent("pointerup"));
    expect(products.getAttribute("aria-expanded")).toBe("true");
    products.click();
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("JokiNavigationMenu keyboard, Tab flow, and RTL arrows", () => {
  test.each([
    { label: "with viewport", viewport: true },
    { label: "without viewport", viewport: false },
  ])("natural Tab and Shift+Tab flow across triggers, open panel links, and leaving the navigation ($label)", async ({ viewport }) => {
    render(SiteNavMenu, { props: { viewport } });
    const before = screen.getByRole("button", { name: "Before" });
    const products = screen.getByRole("button", { name: "Products" });
    const guides = screen.getByRole("button", { name: "Guides" });
    const pricing = screen.getByRole("link", { name: "Pricing" });
    const after = screen.getByRole("button", { name: "After" });

    before.focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(products);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(guides);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(pricing);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(after);

    products.focus();
    await userEvent.keyboard("{Enter}");
    expect(products.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(products);

    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Analytics" }));
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Storage" }));
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(guides);

    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Storage" }));
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Analytics" }));
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(products);

    pricing.focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(after);
    await waitFor(() => expect(products.getAttribute("aria-expanded")).toBe("false"));
  });

  test("horizontal and RTL arrow keys never wrap, skip disabled triggers, and navigate inside panels while respecting editable fields", async () => {
    render(SiteNavMenu, { props: { disabledTrigger: true, editableInPanel: true } });
    const products = screen.getByRole("button", { name: "Products" });
    const guides = screen.getByRole("button", { name: "Guides" });
    const pricing = screen.getByRole("link", { name: "Pricing" });

    products.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(products);

    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(guides);
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(pricing);
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(pricing);

    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(products);
    await userEvent.keyboard("{End}");
    expect(document.activeElement).toBe(pricing);

    products.focus();
    await userEvent.keyboard("{ArrowDown}");
    const input = await screen.findByRole("textbox", { name: "Filter products" });
    await waitFor(() => expect(document.activeElement).toBe(input));

    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(input);

    const checkbox = screen.getByRole("checkbox", { name: "In stock" });
    checkbox.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Analytics" }));
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Storage" }));
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Storage" }));
    await userEvent.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Analytics" }));
  });

  test("RTL horizontal arrows swap Left and Right, and vertical orientation uses Down/Up and inline-end to enter", async () => {
    const rtlContainer = document.body.appendChild(document.createElement("div"));
    rtlContainer.dir = "rtl";
    try {
      const view = render(SiteNavMenu, { container: rtlContainer });
      const products = within(rtlContainer).getByRole("button", { name: "Products" });
      const guides = within(rtlContainer).getByRole("button", { name: "Guides" });
      products.focus();
      await userEvent.keyboard("{ArrowLeft}");
      expect(document.activeElement).toBe(guides);
      await userEvent.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(products);
      view.unmount();

      const vertView = render(SiteNavMenu, { container: rtlContainer, props: { orientation: "vertical" } });
      const vProducts = within(rtlContainer).getByRole("button", { name: "Products" });
      const vGuides = within(rtlContainer).getByRole("button", { name: "Guides" });
      vProducts.focus();
      await userEvent.keyboard("{ArrowDown}");
      expect(document.activeElement).toBe(vGuides);
      await userEvent.keyboard("{ArrowUp}");
      expect(document.activeElement).toBe(vProducts);
      await userEvent.keyboard("{ArrowLeft}");
      await waitFor(() =>
        expect(document.activeElement).toBe(within(rtlContainer).getByRole("link", { name: "Analytics" })),
      );
      vertView.unmount();
    } finally {
      rtlContainer.remove();
    }
  });
});

describe("JokiNavigationMenu links, viewport, indicator, kept content, animation, reasons, and nesting", () => {
  test("Link sets aria-current='page', closes menu on click, respects closeOnSelect=false and modifier clicks", async () => {
    const view = render(SiteNavMenu);
    const pricing = screen.getByRole("link", { name: "Pricing" });
    expect(pricing.getAttribute("aria-current")).toBe("page");
    expect(pricing.hasAttribute("data-current")).toBe(true);

    const products = screen.getByRole("button", { name: "Products" });
    await userEvent.click(products);
    const analytics = screen.getByRole("link", { name: "Analytics" });

    analytics.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
    await nextTick();
    expect(products.getAttribute("aria-expanded")).toBe("true");

    await userEvent.click(analytics);
    await waitFor(() => expect(products.getAttribute("aria-expanded")).toBe("false"));
    expect(view.emitted("valueChange")?.at(-1)).toEqual([null, "link-press"]);
    view.unmount();

    render(SiteNavMenu, { props: { linkCloseOnSelect: false } });
    const p2 = screen.getByRole("button", { name: "Products" });
    await userEvent.click(p2);
    await userEvent.click(screen.getByRole("link", { name: "Analytics" }));
    await nextTick();
    expect(p2.getAttribute("aria-expanded")).toBe("true");
  });

  test("viewport takes open panel size via --joki-navigation-menu-viewport-width/height and moves to newly open trigger", async () => {
    render(SiteNavMenu);
    const products = screen.getByRole("button", { name: "Products" });
    const guides = screen.getByRole("button", { name: "Guides" });
    const viewport = document.querySelector<HTMLElement>(".nav-viewport")!;

    await userEvent.click(products);
    await waitFor(() => {
      expect(viewport.style.getPropertyValue("--joki-navigation-menu-viewport-width")).toBe("204px");
      expect(viewport.style.getPropertyValue("--joki-navigation-menu-viewport-height")).toBe("104px");
    });
    const firstLeft = viewport.getBoundingClientRect().left;
    expect(Math.abs(firstLeft - products.getBoundingClientRect().left)).toBeLessThanOrEqual(2);

    await userEvent.click(guides);
    await waitFor(() => {
      expect(viewport.style.getPropertyValue("--joki-navigation-menu-viewport-width")).toBe("264px");
      expect(viewport.style.getPropertyValue("--joki-navigation-menu-viewport-height")).toBe("184px");
    });
    await waitFor(() => {
      expect(Math.abs(viewport.getBoundingClientRect().left - guides.getBoundingClientRect().left)).toBeLessThanOrEqual(
        2,
      );
    });
  });

  test("indicator tracks current link when closed, open trigger when open, and hovered item when followHover is enabled", async () => {
    render(SiteNavMenu, { props: { indicator: true, followHover: true, openOnHover: false } });
    const pricing = screen.getByRole("link", { name: "Pricing" });
    const products = screen.getByRole("button", { name: "Products" });
    const guides = screen.getByRole("button", { name: "Guides" });
    const indicator = document.querySelector<HTMLElement>(".nav-indicator")!;

    await waitFor(() => {
      expect(indicator.dataset.state).toBe("visible");
      expect(indicator.hasAttribute("data-visible")).toBe(false);
      expect(indicator.style.getPropertyValue("--joki-navigation-menu-active-item-width")).toBe(`${pricing.offsetWidth}px`);
    });

    guides.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
    await waitFor(() => {
      expect(indicator.style.getPropertyValue("--joki-navigation-menu-active-item-width")).toBe(`${guides.offsetWidth}px`);
    });

    const list = document.querySelector<HTMLElement>(".nav-list")!;
    list.dispatchEvent(new PointerEvent("pointerleave", { bubbles: false, pointerType: "mouse" }));
    await waitFor(() => {
      expect(indicator.style.getPropertyValue("--joki-navigation-menu-active-item-width")).toBe(`${pricing.offsetWidth}px`);
    });

    await userEvent.click(products);
    await waitFor(() => {
      expect(indicator.dataset.state).toBe("visible");
      expect(indicator.style.getPropertyValue("--joki-navigation-menu-active-item-width")).toBe(`${products.offsetWidth}px`);
    });
  });

  test("keepMounted and hiddenUntilFound keep closed content in DOM and open on beforematch", async () => {
    const view = render(SiteNavMenu, { props: { hiddenUntilFound: true } });
    const products = screen.getByRole("button", { name: "Products" });
    const content = view.container.querySelector<HTMLElement>('[id$="products"][data-joki-nav-content]')!;
    expect(content).not.toBeNull();
    expect(content.getAttribute("hidden")).toBe("until-found");

    content.dispatchEvent(new Event("beforematch"));
    await waitFor(() => expect(products.getAttribute("aria-expanded")).toBe("true"));
    expect(content.hasAttribute("hidden")).toBe(false);
    expect(view.emitted("valueChange")?.at(-1)).toEqual(["products", "find-in-page"]);
  });

  test("data-motion is unset on open from closed, sets directional motion on switch, and presence holds exit animations", async () => {
    const view = render(SiteNavMenu, { props: { animatedExit: true } });
    const products = screen.getByRole("button", { name: "Products" });
    const guides = screen.getByRole("button", { name: "Guides" });
    const viewport = document.querySelector<HTMLElement>(".nav-viewport")!;

    products.click();
    await nextTick();
    const productsPanel = document.querySelector<HTMLElement>('[id$="products"][data-joki-nav-content]')!;
    expect(productsPanel.dataset.motion).toBeUndefined();

    guides.click();
    await nextTick();
    const guidesPanel = document.querySelector<HTMLElement>('[id$="guides"][data-joki-nav-content]')!;
    expect(guidesPanel.dataset.motion).toBe("from-end");
    expect(productsPanel.dataset.motion).toBe("to-start");
    expect(productsPanel.dataset.state).toBe("closed");
    const contentAnims = productsPanel.getAnimations({ subtree: true });
    expect(contentAnims.length).toBeGreaterThan(0);
    for (const animation of contentAnims) animation.finish();

    await waitFor(() => {
      expect(document.querySelector('[id$="products"][data-joki-nav-content]')).toBeNull();
    });

    guides.click();
    await nextTick();
    expect(viewport.dataset.state).toBe("closed");
    expect(viewport.hidden).toBe(false);
    const viewportAnims = viewport.getAnimations({ subtree: true });
    expect(viewportAnims.length).toBeGreaterThan(0);
    for (const animation of viewportAnims) animation.finish();
    await waitFor(() => expect(viewport.hidden).toBe(true));
    expect(view.emitted("openChangeComplete")).toEqual([[true], [false]]);
  });

  test("canceled or ignored ArrowDown does not leak stale panel focus into a later opening of the same item", async () => {
    const cancelValue = shallowRef<string | undefined>("guides");
    const onUpdateModelValue = vi.fn();
    const canceledView = render(
      withProps(SiteNavMenu, () => ({
        cancelValue: cancelValue.value,
        openOnHover: false,
        "onUpdate:modelValue": onUpdateModelValue,
      })),
    );
    const guides = within(canceledView.container).getByRole("button", { name: "Guides" });

    guides.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(guides.getAttribute("aria-expanded")).toBe("false");
    expect(onUpdateModelValue).not.toHaveBeenCalled();

    cancelValue.value = undefined;
    await nextTick();
    await userEvent.click(guides);
    await nextTick();
    expect(guides.getAttribute("aria-expanded")).toBe("true");
    expect(onUpdateModelValue).toHaveBeenCalledWith("guides");
    expect(document.activeElement).toBe(guides);
    canceledView.unmount();

    const model = shallowRef<string | null>(null);
    const controlledView = render(
      withProps(SiteNavMenu, () => ({
        modelValue: model.value,
        openOnHover: false,
      })),
    );
    const controlledGuides = within(controlledView.container).getByRole("button", { name: "Guides" });
    controlledGuides.focus();
    await userEvent.keyboard("{ArrowDown}");
    await nextTick();
    expect(controlledGuides.getAttribute("aria-expanded")).toBe("false");

    model.value = "guides";
    await nextTick();
    await nextTick();
    expect(controlledGuides.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(controlledGuides);
    controlledView.unmount();
  });

  test("controlled null modelValue stays closed despite defaultValue, and ArrowDown focuses keepMounted standalone content", async () => {
    const controlled = render(SiteNavMenu, { props: { modelValue: null, defaultValue: "products" } });
    expect(within(controlled.container).getByRole("button", { name: "Products" }).getAttribute("aria-expanded")).toBe(
      "false",
    );
    controlled.unmount();

    const keptStandalone = render(SiteNavMenu, { props: { viewport: false, keepMounted: true } });
    const products = within(keptStandalone.container).getByRole("button", { name: "Products" });
    products.focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(document.activeElement).toBe(within(keptStandalone.container).getByRole("link", { name: "Analytics" })),
    );
    keptStandalone.unmount();
  });

  async function mountControlledPanelFocus(options: { readonly viewport: boolean; readonly animatedExit?: boolean }) {
    const model = shallowRef<string | null>(null);
    const view = render(
      withProps(SiteNavMenu, () => ({
        modelValue: model.value,
        viewport: options.viewport,
        animatedExit: options.animatedExit ?? false,
        openOnHover: false,
        "onUpdate:modelValue": (next: string | null) => {
          model.value = next;
        },
      })),
    );
    const products = within(view.container).getByRole("button", { name: "Products" }) as HTMLButtonElement;
    const guides = within(view.container).getByRole("button", { name: "Guides" }) as HTMLButtonElement;

    products.focus();
    await userEvent.keyboard("{ArrowDown}");
    const analytics = await screen.findByRole("link", { name: "Analytics" });
    await waitFor(() => expect(document.activeElement).toBe(analytics));
    expect(model.value).toBe("products");
    return { model, view, products, guides };
  }

  test.each([
    { label: "with viewport", viewport: true },
    { label: "without viewport", viewport: false },
  ])(
    "switching controlled modelValue while focus is inside an open panel keeps the new item open ($label)",
    async ({ viewport }) => {
      const { model, view, products, guides } = await mountControlledPanelFocus({ viewport });

      model.value = "guides";
      await waitFor(() => {
        expect(screen.queryByRole("link", { name: "Analytics" })).toBeNull();
        expect(screen.getByRole("link", { name: "Quickstart" })).toBeTruthy();
      });

      expect(model.value).toBe("guides");
      expect(guides.getAttribute("aria-expanded")).toBe("true");
      expect(products.getAttribute("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(products);

      within(view.container).getByRole("button", { name: "After" }).focus();
      await waitFor(() => expect(model.value).toBeNull());
      expect(guides.getAttribute("aria-expanded")).toBe("false");
      view.unmount();
    },
  );

  test.each([
    { label: "with viewport", viewport: true },
    { label: "without viewport", viewport: false },
  ])(
    "switching controlled modelValue while focus is inside an animated panel keeps the new item open when triggers cannot receive focus ($label)",
    async ({ viewport }) => {
      const { model, view, products, guides } = await mountControlledPanelFocus({ viewport, animatedExit: true });

      products.disabled = true;
      guides.disabled = true;
      model.value = "guides";
      await waitFor(() => expect(screen.getByRole("link", { name: "Quickstart" })).toBeTruthy());

      const exitingPanel = document.querySelector<HTMLElement>('[id$="products"][data-joki-nav-content]');
      if (exitingPanel !== null) {
        for (const animation of exitingPanel.getAnimations({ subtree: true })) animation.finish();
      }
      await waitFor(() => expect(screen.queryByRole("link", { name: "Analytics" })).toBeNull());

      expect(model.value).toBe("guides");
      expect(guides.getAttribute("aria-expanded")).toBe("true");
      expect(screen.getByRole("link", { name: "Quickstart" })).toBeTruthy();

      const before = within(view.container).getByRole("button", { name: "Before" }) as HTMLButtonElement;
      await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
      expect(document.activeElement).toBe(before);

      before.disabled = true;
      model.value = "guides";
      const quickstart = await screen.findByRole("link", { name: "Quickstart" });
      quickstart.focus();
      await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
      await waitFor(() => expect(model.value).toBeNull());
      view.unmount();
    },
  );

  test("distinct item values with punctuation produce distinct ARIA ids", async () => {
    const view = render((await import("./fixtures/PunctuatedItemsMenu.vue")).default);
    await nextTick();
    const triggers = [...view.container.querySelectorAll<HTMLButtonElement>("button")];
    const contents = [...view.container.querySelectorAll<HTMLElement>("[data-joki-nav-content]")];
    const controls = triggers.map((el) => el.getAttribute("aria-controls"));
    expect(controls.every((id) => id !== null)).toBe(true);
    expect(new Set(triggers.map((el) => el.id)).size).toBe(2);
    expect(new Set(controls).size).toBe(2);
    expect(new Set(contents.map((el) => el.id)).size).toBe(2);
  });

  test("nested navigation menu renders a div with data-nested, closes when parent switches, and its link closes both menus", async () => {
    const view = render(SiteNavMenu, { props: { nested: true } });
    const products = screen.getByRole("button", { name: "Products" });
    const guides = screen.getByRole("button", { name: "Guides" });

    await userEvent.click(products);
    const nestedRoot = document.querySelector<HTMLElement>(".nested-nav")!;
    expect(nestedRoot.tagName).toBe("DIV");
    expect(nestedRoot.hasAttribute("data-nested")).toBe(true);

    const sdks = screen.getByRole("button", { name: "SDKs" });
    await userEvent.click(sdks);
    expect(sdks.getAttribute("aria-expanded")).toBe("true");
    const vueSdk = screen.getByRole("link", { name: "Vue SDK" });

    await userEvent.click(vueSdk);
    await waitFor(() => expect(products.getAttribute("aria-expanded")).toBe("false"));

    await userEvent.click(products);
    await userEvent.click(screen.getByRole("button", { name: "SDKs" }));
    const gc = centerOf(guides);
    guides.dispatchEvent(pointerEvent("pointerenter", { clientX: gc.x, clientY: gc.y }));
    await waitFor(() => expect(guides.getAttribute("aria-expanded")).toBe("true"));
    const nestedEvents = view.emitted("nestedChange") ?? [];
    expect(nestedEvents.some((entry) => Array.isArray(entry) && entry[1] === "parent-close")).toBe(true);
  });
});

describe("JokiNavigationMenu SSR and hydration", () => {
  test("renders semantic nav HTML on the server and hydrates cleanly into full interactivity", async () => {
    const html = await renderToHtml("./fixtures/SiteNavMenu.vue", { keepMounted: true, defaultValue: null });
    const container = document.createElement("div");
    container.innerHTML = html;
    expect(container.querySelector("nav[aria-label='Main']")).not.toBeNull();
    expect(container.querySelector('[role="menu"], [role="menubar"]')).toBeNull();
    expect(container.querySelector('a[aria-current="page"]')?.textContent?.trim()).toBe("Pricing");
    expect(container.querySelectorAll('[data-joki-nav-content][hidden]').length).toBe(2);

    const hydrated = await hydrate(SiteNavMenu, { html, props: { keepMounted: true, defaultValue: null } });
    const products = within(hydrated.container).getByRole("button", { name: "Products" });
    expect(products.getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(products);
    expect(products.getAttribute("aria-expanded")).toBe("true");
    expect(within(hydrated.container).getByRole("link", { name: "Analytics" })).toBeTruthy();
    hydrated.unmount();
  });
});
