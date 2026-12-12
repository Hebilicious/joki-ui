import { hydrate, render, renderToHtml, screen, waitFor, within, withModel } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { settle } from "../shared/support/pattern-run.ts";
import ProfileDialog from "./fixtures/ProfileDialog.vue";

type FixtureProps = Partial<{
  dismissible: boolean;
  withTrigger: boolean;
  autofocusSave: boolean;
  textOnly: boolean;
  nested: boolean;
  withSelect: boolean;
  tall: boolean;
}>;

function renderProfile(props: FixtureProps = {}, container?: HTMLElement) {
  const fixture = withModel(ProfileDialog, { ...props, open: false }, "open");
  return container === undefined ? render(fixture) : render(fixture, { container });
}

const trigger = () => screen.getByRole("button", { name: "Edit profile" });
const dialog = () => screen.getByRole<HTMLDialogElement>("dialog", { name: "Profile settings" });
const field = () => within(dialog()).getByRole<HTMLInputElement>("textbox", { name: "Display name" });
const openState = () => screen.getByTestId("open-state").textContent;

async function openWithTrigger(): Promise<HTMLDialogElement> {
  await userEvent.click(trigger());
  await waitFor(() => expect(dialog().open).toBe(true));
  return dialog();
}

/** The dialog closes, and the owner's `v-model:open` says so. */
async function closed(element: HTMLDialogElement): Promise<void> {
  await waitFor(() => expect(element.open).toBe(false));
  await waitFor(() => expect(openState()).toBe("closed"));
}

/** A point on the backdrop, outside the dialog's box, in viewport coordinates. */
const BACKDROP = { x: 5, y: 5 };

describe("JokiDialog, hydration", () => {
  test("with hasTitle and hasDescription, the server HTML names and describes the dialog, and hydration keeps it", async () => {
    const html = await renderToHtml("./fixtures/ProfileDialog.vue", { open: false });
    const parsed = new DOMParser().parseFromString(html, "text/html").querySelector("dialog")!;
    const title = parsed.ownerDocument.getElementById(parsed.getAttribute("aria-labelledby") ?? "");
    const description = parsed.ownerDocument.getElementById(parsed.getAttribute("aria-describedby") ?? "");
    expect(title?.textContent).toBe("Profile settings");
    expect(description?.textContent).toBe("Change how others see you.");
    // `hydrate` rejects when Vue logs a hydration mismatch.
    await hydrate(withModel(ProfileDialog, { open: false }, "open"), {
      html,
      beforeHydrate(container) {
        container.querySelector("dialog")!.showModal();
      },
    });
    await waitFor(() => expect(openState()).toBe("open"));
    expect(dialog().getAttribute("aria-describedby")).toBe(description?.id);
  });

  test("adopts a dialog that a script opened and typed into before hydration: open, v-model:open true, text, caret and focus kept, no mismatch", async () => {
    const html = await renderToHtml("./fixtures/ProfileDialog.vue", { open: false });
    // `hydrate` rejects when Vue logs a hydration mismatch.
    await hydrate(withModel(ProfileDialog, { open: false }, "open"), {
      html,
      async beforeHydrate(container) {
        const element = container.querySelector("dialog")!;
        element.showModal();
        const input = element.querySelector("input")!;
        input.focus();
        await userEvent.keyboard("vapor");
        input.setSelectionRange(2, 2);
      },
    });
    await waitFor(() => expect(openState()).toBe("open"));
    const element = dialog();
    expect(element.open).toBe(true);
    expect(element.dataset.state).toBe("open");
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(field());
    expect(field().value).toBe("vapor");
    expect(field().selectionStart).toBe(2);
    // The component now owns the dialog it adopted.
    await userEvent.keyboard("{Escape}");
    await closed(element);
    expect(document.activeElement).toBe(trigger());
  });
});

describe("JokiDialog", () => {
  test("an open dialog passes the dialog pattern check, left to right and right to left", async () => {
    await checkPatternInBothDirections("dialog", async (container) => {
      renderProfile({}, container);
      within(container).getByRole("button", { name: "Edit profile" }).focus();
      await userEvent.keyboard("{Enter}");
    });
  });

  test.each([
    ["the first focusable element", {}, () => field()],
    ["the element with autofocus", { autofocusSave: true }, () => within(dialog()).getByRole("button", { name: "Save" })],
    ["the dialog itself when nothing in it is focusable", { textOnly: true }, () => dialog()],
  ] as const)("opening focuses %s", async (_, props, expected) => {
    renderProfile(props);
    await openWithTrigger();
    await waitFor(() => expect(document.activeElement).toBe(expected()));
  });

  test("closing a dialog without a trigger returns focus to the element focused before it opened", async () => {
    renderProfile({ withTrigger: false });
    const opener = screen.getByRole("button", { name: "Open from elsewhere" });
    await userEvent.click(opener);
    await waitFor(() => expect(document.activeElement).toBe(field()));
    const element = dialog();
    await userEvent.click(within(element).getByRole("button", { name: "Cancel" }));
    await closed(element);
    expect(document.activeElement).toBe(opener);
  });

  test("a click on the backdrop closes it and returns focus to the trigger", async () => {
    renderProfile();
    const element = await openWithTrigger();
    await userEvent.pointer({ coords: BACKDROP, keys: "[MouseLeft]" });
    await closed(element);
    expect(document.activeElement).toBe(trigger());
  });

  test("closing during a backdrop press forgets it before reopening", async () => {
    renderProfile();
    const element = await openWithTrigger();
    element.dispatchEvent(new PointerEvent("pointerdown", { clientX: 5, clientY: 5 }));
    await userEvent.keyboard("{Escape}");
    await closed(element);
    await openWithTrigger();
    element.dispatchEvent(new MouseEvent("click", { clientX: 5, clientY: 5 }));
    await settle();
    expect(element.open).toBe(true);
  });

  test("a press that starts in the field and ends on the backdrop, as a dragged text selection does, leaves it open", async () => {
    renderProfile();
    const element = await openWithTrigger();
    await userEvent.pointer([
      { target: field(), keys: "[MouseLeft>]" },
      { coords: BACKDROP, keys: "[/MouseLeft]" },
    ]);
    await settle();
    expect(element.open).toBe(true);
    expect(openState()).toBe("open");
  });

  test("with dismissible false, Escape and a click on the backdrop leave it open, and its Close part still closes it", async () => {
    renderProfile({ dismissible: false });
    const element = await openWithTrigger();
    await userEvent.keyboard("{Escape}");
    await userEvent.pointer({ coords: BACKDROP, keys: "[MouseLeft]" });
    await settle();
    expect(element.open).toBe(true);
    expect(openState()).toBe("open");
    await userEvent.click(within(element).getByRole("button", { name: "Cancel" }));
    await closed(element);
  });

  test("Escape before the toggle event of a script's showModal() closes it, and v-model:open stays false", async () => {
    const { container } = renderProfile();
    const element = container.querySelector("dialog")!;
    // As joki-ui/early's `openDialogOnInput` does on its shortcut after hydration. The browser queues the `toggle` event
    // that tells the component as a task of its own, so an Escape pressed at once fires `cancel` first. A `cancel`
    // dispatched in the same task stands in for that Escape: a real key press cannot be timed into that gap.
    element.showModal();
    element.dispatchEvent(new Event("cancel", { cancelable: true }));
    await settle();
    expect(element.open).toBe(false);
    expect(openState()).toBe("closed");
  });

  test("a script's close() closes it, and v-model:open follows", async () => {
    renderProfile();
    const element = await openWithTrigger();
    element.close();
    await closed(element);
  });

  test("the page does not scroll while the dialog is open, and scrolls again once it closes", async () => {
    renderProfile({ tall: true });
    // The reference: a wheel scrolls the page before the dialog opens.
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

  test("in nested dialogs, Escape and a click on the backdrop close only the innermost one", async () => {
    renderProfile({ nested: true });
    const outer = await openWithTrigger();
    const advanced = within(outer).getByRole("button", { name: "Advanced" });
    await userEvent.click(advanced);
    const inner = await screen.findByRole<HTMLDialogElement>("dialog", { name: "Advanced settings" });
    await waitFor(() => expect(document.activeElement).toBe(within(inner).getByRole("button", { name: "Reset" })));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(inner.open).toBe(false));
    expect(outer.open).toBe(true);
    expect(document.activeElement).toBe(advanced);

    await userEvent.click(advanced);
    await waitFor(() => expect(inner.open).toBe(true));
    await userEvent.pointer({ coords: BACKDROP, keys: "[MouseLeft]" });
    await waitFor(() => expect(inner.open).toBe(false));
    expect(outer.open).toBe(true);
    expect(document.activeElement).toBe(advanced);

    await userEvent.keyboard("{Escape}");
    await closed(outer);
  });

  test("a JokiSelect inside opens above the dialog, a click chooses an option, and Escape closes only the select", async () => {
    renderProfile({ withSelect: true });
    const element = await openWithTrigger();
    const region = within(element).getByRole("combobox", { name: "Region" });

    await userEvent.click(region);
    await userEvent.click(await screen.findByRole("option", { name: "Mediah" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(region.textContent?.trim()).toBe("Mediah");
    expect(element.open).toBe(true);

    region.focus();
    await userEvent.keyboard("{ArrowDown}");
    await screen.findByRole("listbox", { name: "Region" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(element.open).toBe(true);
    expect(document.activeElement).toBe(region);
    await userEvent.keyboard("{Escape}");
    await closed(element);
  });
});
