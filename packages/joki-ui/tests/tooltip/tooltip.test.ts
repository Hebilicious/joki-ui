import { cleanup, hydrate, render, renderToHtml, screen, waitFor, within, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import {
  createHoverWarmGroup,
  defaultHoverWarmGroup,
  JokiTooltipContent,
  JokiTooltipTrigger,
} from "../../src/index.js";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import ControlledTooltip from "./fixtures/ControlledTooltip.vue";
import PopoverWithTooltip from "./fixtures/PopoverWithTooltip.vue";
import SsrTooltip from "./fixtures/SsrTooltip.vue";
import StyledTooltip from "./fixtures/StyledTooltip.vue";
import TooltipToolbar from "./fixtures/TooltipToolbar.vue";

function pointer(
  type: string,
  options: {
    pointerType?: string;
    clientX?: number;
    clientY?: number;
    relatedTarget?: EventTarget | null;
  } = {},
): PointerEvent {
  return new PointerEvent(type, {
    bubbles: type !== "pointerenter" && type !== "pointerleave",
    pointerType: options.pointerType ?? "mouse",
    clientX: options.clientX ?? 0,
    clientY: options.clientY ?? 0,
    relatedTarget: options.relatedTarget ?? null,
  });
}

function visibleTooltips(container: Element = document.body): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>('[role="tooltip"]')].filter((el) => !el.hidden && el.checkVisibility());
}

afterEach(async () => {
  cleanup();
  defaultHoverWarmGroup.reset();
  vi.useRealTimers();
  vi.restoreAllMocks();
  await userEvent.hover(document.body, { position: { x: 0, y: 0 } });
});

describe("JokiTooltip", () => {
  test("waits for openDelay on hover, cancels on early leave, closes on leave, and never moves focus", async () => {
    vi.useFakeTimers();
    render(TooltipToolbar);

    const elsewhere = screen.getByRole("button", { name: "Elsewhere" });
    const bold = screen.getByRole("button", { name: "Bold" });
    elsewhere.focus();
    expect(document.activeElement).toBe(elsewhere);

    bold.dispatchEvent(pointer("pointerenter"));
    vi.advanceTimersByTime(599);
    await nextTick();
    expect(visibleTooltips()).toHaveLength(0);

    bold.dispatchEvent(pointer("pointerleave"));
    vi.advanceTimersByTime(200);
    await nextTick();
    expect(visibleTooltips()).toHaveLength(0);

    bold.dispatchEvent(pointer("pointerenter"));
    vi.advanceTimersByTime(600);
    await nextTick();

    const tip = screen.getByRole("tooltip");
    expect(tip.textContent).toBe("Bold");
    expect(tip.matches(":popover-open")).toBe(true);
    expect(tip.dataset.state).toBe("open");
    expect(tip.hasAttribute("data-instant")).toBe(false);
    expect(document.activeElement).toBe(elsewhere);

    bold.dispatchEvent(pointer("pointerleave", { clientX: 900, clientY: 700 }));
    await nextTick();
    await nextTick();
    expect(visibleTooltips()).toHaveLength(0);
    expect(document.activeElement).toBe(elsewhere);
  });

  test("the pointer can move onto the tooltip content or return to the trigger during closeDelay without closing it", async () => {
    vi.useFakeTimers();
    render(TooltipToolbar, { props: { openDelay: 0, closeDelay: 200, warmGroup: null } });
    const italic = screen.getByRole("button", { name: "Italic" });

    italic.dispatchEvent(pointer("pointerenter"));
    await nextTick();
    const tip = screen.getByRole("tooltip");
    expect(tip.textContent).toBe("Emphasize selection");

    italic.dispatchEvent(pointer("pointerleave", { clientX: 900, clientY: 700 }));
    vi.advanceTimersByTime(100);
    italic.dispatchEvent(pointer("pointerenter"));
    vi.advanceTimersByTime(200);
    await nextTick();
    expect(visibleTooltips()).toHaveLength(1);

    italic.dispatchEvent(pointer("pointerleave", { relatedTarget: tip }));
    tip.dispatchEvent(pointer("pointerenter", { relatedTarget: italic }));
    await nextTick();
    expect(visibleTooltips()).toHaveLength(1);

    tip.dispatchEvent(pointer("pointerleave", { clientX: 900, clientY: 700 }));
    vi.advanceTimersByTime(200);
    await nextTick();
    await nextTick();
    expect(visibleTooltips()).toHaveLength(0);
  });

  test("pressing the trigger closes the tooltip, runs its action, and keeps it closed until the pointer leaves", async () => {
    render(TooltipToolbar, { props: { openDelay: 0, warmGroup: null } });
    const bold = screen.getByRole("button", { name: "Bold" });

    bold.dispatchEvent(pointer("pointerenter"));
    await screen.findByRole("tooltip");

    await userEvent.click(bold);
    await waitFor(() => expect(visibleTooltips()).toHaveLength(0));
    expect(screen.getByTestId("bold-clicks").textContent).toBe("1");

    bold.dispatchEvent(pointer("pointerenter"));
    await nextTick();
    expect(visibleTooltips()).toHaveLength(0);

    bold.dispatchEvent(pointer("pointerleave"));
    bold.dispatchEvent(pointer("pointerenter"));
    await screen.findByRole("tooltip");
  });

  test("with closeOnPress false, pressing the trigger keeps an open tooltip open", async () => {
    render(TooltipToolbar, { props: { openDelay: 0, closeOnPress: false, warmGroup: null } });
    const bold = screen.getByRole("button", { name: "Bold" });

    bold.dispatchEvent(pointer("pointerenter"));
    await screen.findByRole("tooltip");

    await userEvent.click(bold);
    await nextTick();
    expect(visibleTooltips()).toHaveLength(1);
    expect(screen.getByTestId("bold-clicks").textContent).toBe("1");
  });

  test("keyboard focus opens the tooltip (respecting focusDelay), blur closes it, and Escape closes both focus and hover tooltips", async () => {
    vi.useFakeTimers();
    render(TooltipToolbar, { props: { focusDelay: 150, openDelay: 0, warmGroup: null } });

    const italic = screen.getByRole("button", { name: "Italic" });
    const elsewhere = screen.getByRole("button", { name: "Elsewhere" });

    italic.focus();
    vi.advanceTimersByTime(149);
    await nextTick();
    expect(visibleTooltips()).toHaveLength(0);

    vi.advanceTimersByTime(1);
    await nextTick();
    expect(visibleTooltips()).toHaveLength(1);
    expect(document.activeElement).toBe(italic);

    vi.useRealTimers();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(visibleTooltips()).toHaveLength(0));
    expect(document.activeElement).toBe(italic);

    elsewhere.focus();
    vi.useFakeTimers();
    italic.focus();
    vi.advanceTimersByTime(150);
    await nextTick();
    expect(visibleTooltips()).toHaveLength(1);

    elsewhere.focus();
    await nextTick();
    expect(visibleTooltips()).toHaveLength(0);

    vi.useRealTimers();
    italic.dispatchEvent(pointer("pointerenter"));
    await screen.findByRole("tooltip");
    expect(document.activeElement).toBe(elsewhere);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(visibleTooltips()).toHaveLength(0));
    expect(document.activeElement).toBe(elsewhere);
  });

  test("clicking a closed trigger does not open its tooltip from focus", async () => {
    render(TooltipToolbar, { props: { openDelay: 600, closeOnPress: false, warmGroup: null } });
    const bold = screen.getByRole("button", { name: "Bold" });

    await userEvent.click(bold);
    await nextTick();
    expect(document.activeElement).toBe(bold);
    expect(visibleTooltips()).toHaveLength(0);
    expect(screen.getByTestId("bold-clicks").textContent).toBe("1");
  });

  test("warm group keeps one tooltip open at a time and sets data-instant when switching warm", async () => {
    let clock = 0;
    const warmGroup = createHoverWarmGroup({ now: () => clock });
    vi.useFakeTimers();
    render(TooltipToolbar, { props: { warmGroup } });

    const bold = screen.getByRole("button", { name: "Bold" });
    const italic = screen.getByRole("button", { name: "Italic" });

    bold.dispatchEvent(pointer("pointerenter"));
    vi.advanceTimersByTime(600);
    clock += 600;
    await nextTick();
    expect(visibleTooltips().map((el) => el.textContent)).toEqual(["Bold"]);
    expect(visibleTooltips()[0]?.hasAttribute("data-instant")).toBe(false);

    italic.dispatchEvent(pointer("pointerenter"));
    await nextTick();
    await nextTick();
    const openNow = visibleTooltips();
    expect(openNow.map((el) => el.textContent)).toEqual(["Emphasize selection"]);
    expect(openNow[0]?.hasAttribute("data-instant")).toBe(true);
  });

  test("touch hover and touch tap (focus before or after pointerup) are ignored while the trigger still activates", async () => {
    render(TooltipToolbar, { props: { openDelay: 0, closeOnPress: false, warmGroup: null } });
    const bold = screen.getByRole("button", { name: "Bold" });
    const italic = screen.getByRole("button", { name: "Italic" });

    bold.dispatchEvent(pointer("pointerenter", { pointerType: "touch" }));
    await nextTick();
    expect(visibleTooltips()).toHaveLength(0);

    bold.dispatchEvent(pointer("pointerdown", { pointerType: "touch" }));
    bold.focus();
    bold.dispatchEvent(pointer("pointerup", { pointerType: "touch" }));
    bold.click();
    await nextTick();
    expect(visibleTooltips()).toHaveLength(0);
    expect(screen.getByTestId("bold-clicks").textContent).toBe("1");

    italic.dispatchEvent(pointer("pointerdown", { pointerType: "touch" }));
    italic.dispatchEvent(pointer("pointerup", { pointerType: "touch" }));
    italic.focus();
    italic.click();
    await nextTick();
    expect(visibleTooltips()).toHaveLength(0);
    expect(screen.getByTestId("italic-clicks").textContent).toBe("1");

    const save = await screen.findByRole("button", { name: "Save draft" });
    save.dispatchEvent(pointer("pointerdown", { pointerType: "touch" }));
    save.dispatchEvent(pointer("pointercancel", { pointerType: "touch" }));
    save.focus();
    await screen.findByRole("tooltip");
    expect(visibleTooltips().map((el) => el.textContent)).toEqual(["Save draft"]);
  });

  test("wires type label (aria-labelledby), type description (aria-describedby), and auto-detects unnamed icon buttons", async () => {
    render(TooltipToolbar, { props: { openDelay: 0, warmGroup: null } });

    const bold = screen.getByRole("button", { name: "Bold" });
    const italic = screen.getByRole("button", { name: "Italic" });
    const save = await screen.findByRole("button", { name: "Save draft" });

    const boldTipId = bold.getAttribute("aria-labelledby");
    expect(boldTipId).toBeTruthy();
    expect(bold.getAttribute("aria-describedby")).toBeNull();
    expect(document.getElementById(boldTipId!)?.textContent).toBe("Bold");

    const italicTipId = italic.getAttribute("aria-describedby");
    expect(italicTipId).toBeTruthy();
    expect(italic.getAttribute("aria-labelledby")).toBeNull();
    expect(document.getElementById(italicTipId!)?.textContent).toBe("Emphasize selection");

    await waitFor(() => expect(save.getAttribute("aria-labelledby")).toBeTruthy());
    expect(save.getAttribute("aria-describedby")).toBeNull();
  });

  test("controlled v-model:open opens on demand and politely announces the tooltip text", async () => {
    const open = shallowRef(false);
    const text = shallowRef("Copy code");
    render(
      withProps(ControlledTooltip, () => ({
        open: open.value,
        text: text.value,
        openDelay: 600,
        closeOnPress: false,
        "onUpdate:open": (next: boolean) => {
          open.value = next;
        },
        onPress: () => {
          text.value = "Copied";
          open.value = true;
        },
      })),
    );

    const copyButton = screen.getByRole("button", { name: "Copy" });
    await userEvent.click(copyButton);

    const tip = await screen.findByRole("tooltip");
    expect(tip.textContent).toBe("Copied");
    expect(open.value).toBe(true);

    await waitFor(() => {
      const announcer = document.querySelector<HTMLElement>('[data-joki-announcer="polite"]');
      expect(announcer?.getAttribute("role")).toBe("status");
      expect(announcer?.getAttribute("aria-live")).toBe("polite");
      expect(announcer?.textContent).toBe("Copied");
    });

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(visibleTooltips()).toHaveLength(0));
    expect(open.value).toBe(false);

    vi.useFakeTimers();
    const announcer = document.querySelector<HTMLElement>('[data-joki-announcer="polite"]')!;
    announcer.textContent = "";
    text.value = "Transient";
    open.value = true;
    await nextTick();
    await nextTick();
    open.value = false;
    await nextTick();
    vi.advanceTimersByTime(150);
    expect(announcer.textContent).toBe("");
  });

  test("Escape closes only a tooltip opened inside a popover and leaves the popover open", async () => {
    render(PopoverWithTooltip);
    await userEvent.click(screen.getByRole("button", { name: "Open popover" }));
    const dialog = await screen.findByRole("dialog", { name: "Actions" });
    const copyLink = within(dialog).getByRole("button", { name: "Copy link" });

    await waitFor(() => expect(document.activeElement).toBe(copyLink));
    await screen.findByRole("tooltip");

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(visibleTooltips()).toHaveLength(0));
    expect(screen.getByRole("dialog", { name: "Actions" })).toBe(dialog);
    expect(document.activeElement).toBe(copyLink);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Actions" })).toBeNull());
  });

  test("places above the trigger by default, flips below when out of room above, and respects placement options", async () => {
    const view = render(TooltipToolbar, { props: { openDelay: 0, warmGroup: null, topSpace: 160 } });
    const bold = screen.getByRole("button", { name: "Bold" });
    bold.focus();
    const tip = await screen.findByRole("tooltip");

    await waitFor(() => expect(tip.dataset.side).toBe("top"));
    expect(tip.getBoundingClientRect().bottom).toBeLessThanOrEqual(bold.getBoundingClientRect().top);
    view.unmount();

    const flipped = render(TooltipToolbar, { props: { openDelay: 0, warmGroup: null, topSpace: 0 } });
    const boldTop = screen.getByRole("button", { name: "Bold" });
    boldTop.focus();
    const flippedTip = await screen.findByRole("tooltip");
    await waitFor(() => expect(flippedTip.dataset.side).toBe("bottom"));
    expect(flippedTip.getBoundingClientRect().top).toBeGreaterThanOrEqual(boldTop.getBoundingClientRect().bottom);
    flipped.unmount();

    render(TooltipToolbar, { props: { openDelay: 0, warmGroup: null, placement: { side: "right", offset: 8 } } });
    const boldRight = screen.getByRole("button", { name: "Bold" });
    boldRight.focus();
    const rightTip = await screen.findByRole("tooltip");
    await waitFor(() => expect(rightTip.dataset.side).toBe("right"));
    expect(rightTip.getBoundingClientRect().left).toBeGreaterThanOrEqual(boldRight.getBoundingClientRect().right);
  });

  test("disabled tooltip never opens (including controlled open), aria-disabled trigger works without warning, and native disabled button warns in dev", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const open = shallowRef(false);
    const disabledControlled = render(
      withProps(ControlledTooltip, () => ({
        open: open.value,
        disabled: true,
        openDelay: 0,
        warmGroup: null,
        "onUpdate:open": (next: boolean) => {
          open.value = next;
        },
      })),
    );
    const copy = screen.getByRole("button", { name: "Copy" });
    copy.dispatchEvent(pointer("pointerenter"));
    copy.focus();
    open.value = true;
    await nextTick();
    await nextTick();
    expect(visibleTooltips()).toHaveLength(0);
    expect(warnSpy).not.toHaveBeenCalled();
    disabledControlled.unmount();

    const softDisabled = render(StyledTooltip, { props: { mode: "aria-disabled" } });
    const softButton = screen.getByRole("button", { name: "Soft disabled" });
    softButton.focus();
    await screen.findByRole("tooltip");
    expect(warnSpy).not.toHaveBeenCalled();
    softDisabled.unmount();

    render(StyledTooltip, { props: { mode: "disabled-native" } });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toContain("disabled button");
  });

  test("stays hidden while closed even with display:flex class, and stays visible during CSS exit transition", async () => {
    const flexView = render(StyledTooltip, { props: { mode: "flex" } });
    const flexTip = flexView.container.querySelector<HTMLElement>('[role="tooltip"]')!;
    expect(flexTip.hidden).toBe(true);
    expect(getComputedStyle(flexTip).display).toBe("none");

    screen.getByRole("button", { name: "Flex trigger" }).focus();
    await screen.findByRole("tooltip");
    expect(getComputedStyle(flexTip).display).toBe("flex");
    flexView.unmount();

    const animView = render(StyledTooltip, { props: { mode: "animated" } });
    const animTrigger = screen.getByRole("button", { name: "Animated trigger" });
    animTrigger.focus();
    const animTip = await screen.findByRole("tooltip");
    expect(animTip.dataset.state).toBe("open");
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    expect(getComputedStyle(animTip).opacity).toBe("1");

    animTrigger.blur();
    await nextTick();
    expect(animTip.dataset.state).toBe("closed");
    expect(animTip.hidden).toBe(false);
    expect(animTip.getAnimations().length).toBeGreaterThan(0);
    await waitFor(() => expect(animTip.hidden).toBe(true));
    animView.unmount();
  });

  test("parts throw when rendered outside JokiTooltip", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(JokiTooltipTrigger)).toThrow("<JokiTooltipTrigger> must be used inside <JokiTooltip>");
    expect(() => render(JokiTooltipContent)).toThrow("<JokiTooltipContent> must be used inside <JokiTooltip>");
    consoleError.mockRestore();
  });

  test("renders SSR HTML with ARIA wiring and hydrates without mismatches or forced layout reads", async () => {
    const html = await renderToHtml("./fixtures/SsrTooltip.vue");
    expect(html).toContain('role="tooltip"');
    expect(html).toContain('popover="manual"');
    expect(html).toContain("aria-labelledby=");
    expect(html).toContain("aria-describedby=");
    expect(html).toContain("hidden");

    const rectSpy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
    await hydrate(SsrTooltip, { html });
    expect(rectSpy).not.toHaveBeenCalled();
    rectSpy.mockRestore();

    const settings = screen.getByRole("button", { name: "Settings" });
    await waitFor(() => expect(settings.getAttribute("aria-labelledby")).toBeTruthy());

    const share = screen.getByRole("button", { name: "Share" });
    share.focus();
    const tip = await screen.findByRole("tooltip");
    expect(tip.textContent).toBe("Share");
  });

  test("passes the WAI-ARIA tooltip pattern check in both LTR and RTL for label and description tooltips", async () => {
    await checkPatternInBothDirections("tooltip", async (container) => {
      render(TooltipToolbar, { container, props: { openDelay: 0, warmGroup: null } });
    });
  });
});
