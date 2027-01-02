import { render, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";
import OverlayHarness, { type OverlayFamily } from "./fixtures/OverlayHarness.vue";

async function openOverlay(family: OverlayFamily): Promise<void> {
  if (family === "select") {
    await userEvent.click(screen.getByRole("combobox"));
    return;
  }
  if (family === "trigger-menu") {
    const input = screen.getByRole("textbox", { name: "Editor" });
    await userEvent.click(input);
    await userEvent.type(input, "@");
    return;
  }
  await userEvent.click(screen.getByRole("button", { name: "Open" }));
}

function finishAnimations(element: Element): void {
  for (const animation of element.getAnimations({ subtree: true })) {
    animation.finish();
  }
}

const FLOATING_FAMILIES: readonly OverlayFamily[] = [
  "popover",
  "menu",
  "select",
  "combobox",
  "autocomplete",
  "trigger-menu",
];

const DIALOG_FAMILIES: readonly OverlayFamily[] = ["dialog", "alert-dialog"];

describe("overlay usePresence exit animations", () => {
  test.each(FLOATING_FAMILIES)("%s unmounts immediately without exit animation", async (family) => {
    const view = render(OverlayHarness, { props: { family, animated: false } });
    await openOverlay(family);
    const panel = () => view.container.querySelector<HTMLElement>(".overlay-presence-panel");
    await waitFor(() => expect(panel()?.dataset.state).toBe("open"));

    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(panel()).toBeNull();
  });

  test.each(FLOATING_FAMILIES)("%s becomes inert and waits for CSS exit animation before unmounting", async (family) => {
    const view = render(OverlayHarness, { props: { family, animated: true } });
    await openOverlay(family);
    const panel = () => view.container.querySelector<HTMLElement>(".overlay-presence-panel");
    await waitFor(() => expect(panel()?.dataset.state).toBe("open"));

    await userEvent.keyboard("{Escape}");
    await nextTick();
    const closing = panel();
    expect(closing).not.toBeNull();
    expect(closing?.dataset.state).toBe("closed");
    expect(closing?.inert).toBe(true);
    expect(closing?.getAnimations().length).toBeGreaterThan(0);

    finishAnimations(closing!);
    await waitFor(() => expect(panel()).toBeNull());
  });

  test("CSS-anchored popover preserves anchor and position during exit animation, then detaches on finish", async () => {
    const view = render(OverlayHarness, {
      props: { family: "popover", animated: true, strategy: "css" },
    });
    const trigger = screen.getByRole("button", { name: "Open" });
    await userEvent.click(trigger);
    const panel = () => view.container.querySelector<HTMLElement>(".overlay-presence-panel");
    await waitFor(() => {
      expect(panel()?.dataset.state).toBe("open");
      expect(trigger.style.getPropertyValue("anchor-name")).not.toBe("");
    });
    const openTop = Math.round(panel()!.getBoundingClientRect().top);

    await userEvent.keyboard("{Escape}");
    await nextTick();
    const closing = panel()!;
    expect(closing.dataset.state).toBe("closed");
    expect(closing.inert).toBe(true);
    expect(trigger.style.getPropertyValue("anchor-name")).not.toBe("");
    expect(Math.round(closing.getBoundingClientRect().top)).toBe(openTop);

    finishAnimations(closing);
    await waitFor(() => expect(panel()).toBeNull());
    expect(trigger.style.getPropertyValue("anchor-name")).toBe("");
  });

  test("script-positioned popover does not cancel its exit animation on resize", async () => {
    const view = render(OverlayHarness, {
      props: { family: "popover", animated: true, strategy: "script" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    const panel = () => view.container.querySelector<HTMLElement>(".overlay-presence-panel");
    await waitFor(() => expect(panel()?.dataset.state).toBe("open"));

    await userEvent.keyboard("{Escape}");
    await nextTick();
    const closing = panel()!;
    expect(closing.dataset.state).toBe("closed");
    const [exitAnimation] = closing.getAnimations();
    expect(exitAnimation).toBeDefined();
    let settled: "pending" | "resolved" | "rejected" = "pending";
    void exitAnimation!.finished.then(
      () => {
        settled = "resolved";
      },
      () => {
        settled = "rejected";
      },
    );

    window.dispatchEvent(new Event("resize"));
    await nextTick();
    await Promise.resolve();
    expect(settled).toBe("pending");
    expect(panel()).toBe(closing);

    finishAnimations(closing);
    await waitFor(() => expect(panel()).toBeNull());
    expect(settled).toBe("resolved");
  });

  test.each(DIALOG_FAMILIES)("%s closes immediately without animation and stays inert while animating out", async (family) => {
    const plain = render(OverlayHarness, { props: { family, animated: false } });
    await openOverlay(family);
    const plainDialog = () => plain.container.querySelector<HTMLDialogElement>("dialog")!;
    await waitFor(() => expect(plainDialog().open).toBe(true));

    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(plainDialog().open).toBe(false);
    plain.unmount();

    const animated = render(OverlayHarness, { props: { family, animated: true } });
    await openOverlay(family);
    const animDialog = () => animated.container.querySelector<HTMLDialogElement>("dialog")!;
    await waitFor(() => expect(animDialog().open).toBe(true));

    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(animDialog().open).toBe(true);
    expect(animDialog().dataset.state).toBe("closed");
    expect(animDialog().inert).toBe(true);
    expect(animDialog().getAnimations().length).toBeGreaterThan(0);

    finishAnimations(animDialog());
    await waitFor(() => expect(animDialog().open).toBe(false));
  });
});
