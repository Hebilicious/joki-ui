import { render, renderToHtml, screen, waitFor, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";
import { createActor } from "xstate";

import { presenceMachine } from "../../src/shared/presence.js";
import PresencePanel from "./fixtures/PresencePanel.vue";

type Mode = "none" | "keyframes" | "transition" | "child-keyframes" | "enter-forwards" | "spinner";

function mountPanel(options: { initialOpen?: boolean; mode?: Mode; keepMounted?: boolean; onExitComplete?: () => void } = {}) {
  const open = shallowRef(options.initialOpen ?? false);
  const view = render(
    withProps(PresencePanel, () => ({
      open: open.value,
      "onUpdate:open": (next: boolean) => {
        open.value = next;
      },
      mode: options.mode ?? "none",
      keepMounted: options.keepMounted ?? false,
      ...(options.onExitComplete ? { onExitComplete: options.onExitComplete } : {}),
    })),
  );
  const panel = () => view.container.querySelector<HTMLElement>('[role="region"]');
  return { open, panel, view };
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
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

describe("presenceMachine", () => {
  test("starts open when initialOpen is true and closed when false", () => {
    const noop = () => {};
    const closedActor = createActor(presenceMachine, {
      input: { initialOpen: false, cancelExit: noop, onExitComplete: noop },
    });
    expect(closedActor.getSnapshot().value).toBe("closed");

    const openActor = createActor(presenceMachine, {
      input: { initialOpen: true, cancelExit: noop, onExitComplete: noop },
    });
    expect(openActor.getSnapshot().value).toBe("open");
  });

  test("ignores stale EXIT_COMPLETE after reopening mid-exit and runs cancelExit once", () => {
    const events: string[] = [];
    const actor = createActor(presenceMachine, {
      input: {
        initialOpen: true,
        cancelExit: () => events.push("cancel"),
        onExitComplete: () => events.push("complete"),
      },
    });
    actor.start();

    actor.send({ type: "CLOSE" });
    expect(actor.getSnapshot().value).toBe("closing");

    actor.send({ type: "OPEN" });
    expect(actor.getSnapshot().value).toBe("open");
    expect(events).toEqual(["cancel"]);

    // A late animation finish from the cancelled exit must not close the reopened element.
    actor.send({ type: "EXIT_COMPLETE" });
    expect(actor.getSnapshot().value).toBe("open");
    expect(events).toEqual(["cancel"]);

    actor.send({ type: "CLOSE" });
    actor.send({ type: "EXIT_COMPLETE" });
    expect(actor.getSnapshot().value).toBe("closed");
    expect(events).toEqual(["cancel", "complete"]);
  });
});

describe("usePresence", () => {
  test("unmounts immediately when the element has no exit animation", async () => {
    const onExitComplete = vi.fn();
    const { open, panel } = mountPanel({ initialOpen: true, mode: "none", onExitComplete });

    expect(panel()).not.toBeNull();
    expect(panel()?.dataset.state).toBe("open");

    open.value = false;
    await nextTick();

    expect(panel()).toBeNull();
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });

  test("keeps an element with a CSS keyframe exit animation rendered with data-state='closed' until the animation finishes", async () => {
    const onExitComplete = vi.fn();
    const { open, panel } = mountPanel({ initialOpen: true, mode: "keyframes", onExitComplete });

    expect(panel()?.dataset.state).toBe("open");

    open.value = false;
    await nextTick();

    const closingEl = panel();
    expect(closingEl).not.toBeNull();
    expect(closingEl?.dataset.state).toBe("closed");
    expect(closingEl?.dataset.presenceStatus).toBe("closing");
    expect(closingEl?.getAnimations().length).toBeGreaterThan(0);
    expect(onExitComplete).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(panel()).toBeNull();
    });
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });

  test("keeps an element with a CSS transition rendered with data-state='closed' until the transition finishes", async () => {
    const onExitComplete = vi.fn();
    const { open, panel } = mountPanel({ initialOpen: true, mode: "transition", onExitComplete });

    // Ensure the browser has computed and painted the open style before transitioning out.
    await nextFrame();
    expect(getComputedStyle(panel()!).opacity).toBe("1");

    open.value = false;
    await nextTick();

    const closingEl = panel();
    expect(closingEl).not.toBeNull();
    expect(closingEl?.dataset.state).toBe("closed");
    expect(closingEl?.getAnimations().length).toBeGreaterThan(0);
    expect(onExitComplete).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(panel()).toBeNull();
    });
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });

  test("waits for a descendant's exit animation before unmounting", async () => {
    const onExitComplete = vi.fn();
    const { open, panel } = mountPanel({ initialOpen: true, mode: "child-keyframes", onExitComplete });

    open.value = false;
    await nextTick();

    const closingEl = panel();
    expect(closingEl).not.toBeNull();
    expect(closingEl?.dataset.state).toBe("closed");
    expect(closingEl?.getAnimations({ subtree: true }).length).toBeGreaterThan(0);

    await waitFor(() => {
      expect(panel()).toBeNull();
    });
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });

  test("reopening mid-exit cancels unmount, restores data-state='open', and still animates out on the next close", async () => {
    const onExitComplete = vi.fn();
    const { open, panel } = mountPanel({ initialOpen: true, mode: "keyframes", onExitComplete });

    open.value = false;
    await nextTick();

    const closingEl = panel();
    expect(closingEl).not.toBeNull();
    expect(closingEl?.dataset.state).toBe("closed");

    // Reopen while the 160ms exit animation is still in flight.
    await nextFrame();
    open.value = true;
    await nextTick();

    expect(panel()).toBe(closingEl);
    expect(panel()?.dataset.state).toBe("open");
    expect(panel()?.dataset.presenceStatus).toBe("open");

    // Wait longer than the 160ms animation plus the 50ms safety margin to confirm it never unmounts.
    await new Promise((resolve) => setTimeout(resolve, 260));
    expect(panel()).toBe(closingEl);
    expect(panel()?.dataset.state).toBe("open");
    expect(onExitComplete).not.toHaveBeenCalled();

    // Closing again should animate out and unmount normally.
    open.value = false;
    await nextTick();
    expect(panel()?.dataset.state).toBe("closed");
    await waitFor(() => {
      expect(panel()).toBeNull();
    });
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });

  test("reopening mid-transition cancels unmount and reversing again completes cleanly", async () => {
    const onExitComplete = vi.fn();
    const { open, panel } = mountPanel({ initialOpen: true, mode: "transition", onExitComplete });

    await nextFrame();
    expect(getComputedStyle(panel()!).opacity).toBe("1");

    open.value = false;
    await nextTick();
    expect(panel()?.dataset.state).toBe("closed");

    await nextFrame();
    open.value = true;
    await nextTick();
    expect(panel()?.dataset.state).toBe("open");

    await new Promise((resolve) => setTimeout(resolve, 260));
    expect(panel()).not.toBeNull();
    expect(panel()?.dataset.state).toBe("open");
    expect(onExitComplete).not.toHaveBeenCalled();

    open.value = false;
    await nextTick();
    expect(panel()?.dataset.state).toBe("closed");
    await waitFor(() => {
      expect(panel()).toBeNull();
    });
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });

  test("leaves immediately when prefers-reduced-motion: reduce is active, even with an exit animation", async () => {
    mockReducedMotion(true);
    const onExitComplete = vi.fn();
    const { open, panel } = mountPanel({ initialOpen: true, mode: "keyframes", onExitComplete });

    expect(panel()?.dataset.state).toBe("open");

    open.value = false;
    await nextTick();

    expect(panel()).toBeNull();
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });

  test("supports kept-mounted elements that toggle hidden after exit animations finish", async () => {
    const onExitComplete = vi.fn();
    const { open, panel } = mountPanel({ initialOpen: true, mode: "keyframes", keepMounted: true, onExitComplete });

    expect(panel()?.hidden).toBe(false);
    expect(panel()?.dataset.state).toBe("open");

    open.value = false;
    await nextTick();

    expect(panel()?.hidden).toBe(false);
    expect(panel()?.dataset.state).toBe("closed");

    await waitFor(() => {
      expect(panel()?.hidden).toBe(true);
    });
    expect(panel()?.dataset.state).toBe("closed");
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });

  test("handles a same-tick reopen and reclose during closing without stranding the element", async () => {
    const onExitComplete = vi.fn();
    const { open, panel } = mountPanel({ initialOpen: true, mode: "keyframes", onExitComplete });

    open.value = false;
    await nextTick();
    expect(panel()?.dataset.state).toBe("closed");

    await nextFrame();
    open.value = true;
    open.value = false;
    await nextTick();

    expect(panel()?.dataset.state).toBe("closed");
    await waitFor(() => {
      expect(panel()).toBeNull();
    });
    expect(onExitComplete).toHaveBeenCalledTimes(1);
  });

  test("toggles via user interaction and renders initial open/closed state cleanly on the server", async () => {
    const { panel } = mountPanel({ initialOpen: false, mode: "keyframes" });
    expect(panel()).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(panel()?.dataset.state).toBe("open");

    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(panel()?.dataset.state).toBe("closed");
    await waitFor(() => {
      expect(panel()).toBeNull();
    });

    const closedHtml = await renderToHtml("./fixtures/PresencePanel.vue", { open: false, mode: "keyframes" });
    expect(closedHtml).not.toContain('role="region"');

    const openHtml = await renderToHtml("./fixtures/PresencePanel.vue", { open: true, mode: "keyframes" });
    expect(openHtml).toContain('role="region"');
    expect(openHtml).toContain('data-state="open"');
  });

  test("does not let a finished forwards enter animation or a pre-existing child spinner block exit", async () => {
    const finishedEnter = mountPanel({ initialOpen: true, mode: "enter-forwards" });
    await waitFor(() => {
      const animations = finishedEnter.panel()?.getAnimations() ?? [];
      expect(animations.every((animation) => animation.playState === "finished")).toBe(true);
    });
    finishedEnter.open.value = false;
    await nextTick();
    expect(finishedEnter.panel()).toBeNull();
    finishedEnter.view.unmount();

    const spinner = mountPanel({ initialOpen: true, mode: "spinner" });
    await waitFor(() => {
      const animations = spinner.panel()?.getAnimations({ subtree: true }) ?? [];
      expect(animations.length).toBeGreaterThan(0);
      expect(
        animations.every(
          (animation) =>
            !animation.pending &&
            typeof animation.startTime === "number" &&
            Number(animation.timeline?.currentTime ?? 0) - animation.startTime > 5,
        ),
      ).toBe(true);
    });
    spinner.open.value = false;
    await nextTick();
    expect(spinner.panel()).toBeNull();
  });

  test("cancels pending exit cleanup if the host component unmounts mid-exit", async () => {
    const onExitComplete = vi.fn();
    const { open, panel, view } = mountPanel({ initialOpen: true, mode: "keyframes", onExitComplete });

    open.value = false;
    await nextTick();
    expect(panel()?.dataset.state).toBe("closed");

    view.unmount();
    await new Promise((resolve) => setTimeout(resolve, 260));
    expect(onExitComplete).not.toHaveBeenCalled();
  });
});
