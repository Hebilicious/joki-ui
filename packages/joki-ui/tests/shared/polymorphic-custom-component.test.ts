import { cleanup, render, screen, waitFor } from "@joki-ui/vapor-testing";
import { afterEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import PolymorphicCustomComponentHarness from "./fixtures/PolymorphicCustomComponentHarness.vue";

afterEach(cleanup);

describe("custom-component polymorphic :as DOM resolution contract (JOKI-172)", () => {
  test("resolves real DOM elements across floating panels, field controls, toggles, scroll-area, tooltip, toolbar, color-picker, button, pagination, carousel, calendar, and select", async () => {
    render(PolymorphicCustomComponentHarness);

    await userEvent.click(screen.getByTestId("popover-trigger"));
    const popoverPanel = await waitFor(() => screen.getByTestId("popover-panel"));
    expect(popoverPanel.getAttribute("data-custom-stub")).toBe("true");
    expect(popoverPanel.getAttribute("data-state")).toBe("open");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByTestId("popover-panel")).toBeNull());

    const popoverLinkTrigger = screen.getByTestId("popover-default-link-trigger");
    expect(popoverLinkTrigger.tagName).toBe("A");
    expect(popoverLinkTrigger.getAttribute("href")).toBe("/demo");
    expect(popoverLinkTrigger.getAttribute("role")).toBeNull();

    const switchEl = screen.getByTestId("custom-switch");
    const switchLabel = screen.getByTestId("field-switch-label");
    expect(switchEl.getAttribute("aria-labelledby")).toContain(switchLabel.id);
    expect(switchEl.getAttribute("aria-describedby")).toContain(screen.getByTestId("field-switch-desc").id);
    await userEvent.click(switchLabel);
    await waitFor(() => {
      expect(document.activeElement).toBe(switchEl);
      expect(screen.getByTestId("out-switch").textContent).toBe("true");
    });
    await userEvent.click(switchEl);
    await waitFor(() => expect(screen.getByTestId("out-switch").textContent).toBe("false"));
    await userEvent.click(screen.getByTestId("btn-focus-switch"));
    expect(document.activeElement).toBe(switchEl);
    await userEvent.keyboard(" ");
    await waitFor(() => expect(screen.getByTestId("out-switch").textContent).toBe("true"));

    const fieldControlEl = screen.getByTestId("custom-field-control");
    await userEvent.click(screen.getByTestId("field-control-label"));
    await waitFor(() => expect(document.activeElement).toBe(fieldControlEl));

    const checkboxEl = screen.getByTestId("custom-checkbox");
    await userEvent.click(checkboxEl);
    await waitFor(() => expect(screen.getByTestId("out-checkbox").textContent).toBe("true"));
    await userEvent.click(screen.getByTestId("form-reset"));
    await waitFor(() => {
      expect(screen.getByTestId("out-switch").textContent).toBe("false");
      expect(screen.getByTestId("out-checkbox").textContent).toBe("false");
    });

    const toggleEl = screen.getByTestId("custom-toggle");
    await userEvent.click(screen.getByTestId("btn-focus-toggle"));
    expect(document.activeElement).toBe(toggleEl);
    await userEvent.keyboard(" ");
    await waitFor(() => expect(screen.getByTestId("out-toggle").textContent).toBe("true"));

    const viewport = screen.getByTestId("custom-scroll-viewport");
    expect(viewport.scrollTop).toBe(0);
    await userEvent.click(screen.getByTestId("btn-scroll-end"));
    await waitFor(() => {
      expect(viewport.scrollTop).toBeGreaterThan(0);
      expect(screen.getByTestId("out-scroll-at-end").textContent).toBe("true");
    });

    const tooltipTrigger = screen.getByTestId("custom-tooltip-trigger");
    await userEvent.click(screen.getByTestId("btn-focus-tooltip"));
    expect(document.activeElement).toBe(tooltipTrigger);
    await waitFor(() => expect(screen.getByTestId("custom-tooltip-content").getAttribute("data-state")).toBe("open"));

    const toolbarBtn = screen.getByTestId("custom-toolbar-btn");
    const toolbarLink = screen.getByTestId("custom-toolbar-link");
    await userEvent.click(screen.getByTestId("btn-focus-toolbar"));
    expect(document.activeElement).toBe(toolbarBtn);
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(document.activeElement).toBe(toolbarLink));

    const eyeDropper = screen.getByTestId("custom-eyedropper");
    expect(eyeDropper.getAttribute("data-custom-stub")).toBe("true");
    expect(eyeDropper.getAttribute("role")).toBe("button");

    const routerButton = screen.getByTestId("router-link-button");
    expect(routerButton.tagName).toBe("A");
    expect(routerButton.getAttribute("href")).toBe("/docs");
    expect(routerButton.getAttribute("role")).toBeNull();
    await userEvent.click(screen.getByTestId("btn-focus-router"));
    expect(document.activeElement).toBe(routerButton);

    const defaultRouterButton = screen.getByTestId("router-default-link-button");
    expect(defaultRouterButton.tagName).toBe("A");
    expect(defaultRouterButton.getAttribute("href")).toBe("/demo");
    expect(defaultRouterButton.getAttribute("role")).toBeNull();

    const divButton = screen.getByTestId("div-stub-button");
    expect(divButton.getAttribute("role")).toBe("button");
    expect(divButton.getAttribute("tabindex")).toBe("0");
    await userEvent.click(screen.getByTestId("btn-focus-div-btn"));
    expect(document.activeElement).toBe(divButton);
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByTestId("out-div-button-clicks").textContent).toBe("1"));

    const paginationRouterLink = screen.getByTestId("custom-pagination-router-link");
    expect(paginationRouterLink.tagName).toBe("A");
    expect(paginationRouterLink.getAttribute("href")).toBe("/page/2");
    expect(paginationRouterLink.getAttribute("role")).toBeNull();
    await userEvent.click(screen.getByTestId("btn-focus-pagination"));
    expect(document.activeElement).toBe(paginationRouterLink);
    await userEvent.click(screen.getByTestId("custom-pagination-div-link"));
    await waitFor(() => expect(screen.getByTestId("out-pagination").textContent).toBe("3"));

    await userEvent.click(screen.getByTestId("carousel-ind-2"));
    await waitFor(() => {
      expect(screen.getByTestId("out-carousel").textContent).toBe("2");
      expect(screen.getByTestId("carousel-ind-2").getAttribute("aria-selected")).toBe("true");
    });

    const day15 = screen.getByTestId("cal-day-2026-10-15");
    const day16 = screen.getByTestId("cal-day-2026-10-16");
    await userEvent.click(day15);
    await waitFor(() => expect(screen.getByTestId("out-calendar").textContent).toBe("2026-10-15"));
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(document.activeElement).toBe(day16));

    const selectTrigger = screen.getByTestId("custom-select-trigger");
    await userEvent.click(screen.getByTestId("btn-focus-select"));
    expect(document.activeElement).toBe(selectTrigger);
    await userEvent.click(selectTrigger);
    const selectContent = await waitFor(() => screen.getByTestId("custom-select-content"));
    expect(selectContent.getAttribute("data-custom-stub")).toBe("true");
    await userEvent.click(screen.getByTestId("custom-select-opt-1"));
    await waitFor(() => expect(screen.getByTestId("out-select").textContent).toBe("beta"));
  });
});
