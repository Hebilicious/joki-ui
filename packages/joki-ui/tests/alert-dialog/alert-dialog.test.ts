import { hydrate, render, renderToHtml, screen, waitFor, within, withModel } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { describe, expect, test } from "vite-plus/test";

import JokiAlertDialogClose from "../../src/alert-dialog/JokiAlertDialogClose.vue";
import JokiAlertDialogContent from "../../src/alert-dialog/JokiAlertDialogContent.vue";
import JokiAlertDialogDescription from "../../src/alert-dialog/JokiAlertDialogDescription.vue";
import JokiAlertDialogTitle from "../../src/alert-dialog/JokiAlertDialogTitle.vue";
import JokiAlertDialogTrigger from "../../src/alert-dialog/JokiAlertDialogTrigger.vue";
import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { settle } from "../shared/support/pattern-run.ts";
import DeleteAlertDialog from "./fixtures/DeleteAlertDialog.vue";

type FixtureProps = Partial<{
  dismissible: boolean;
  withTrigger: boolean;
  autofocusConfirm: boolean;
  disableCancel: boolean;
  disableCancelFieldset: boolean;
  withoutClose: boolean;
  textOnly: boolean;
  nestedInDialog: boolean;
}>;

function renderDelete(props: FixtureProps = {}, container?: HTMLElement) {
  const fixture = withModel(DeleteAlertDialog, { ...props, open: false }, "open");
  return container === undefined ? render(fixture) : render(fixture, { container });
}

const trigger = () => screen.getByRole("button", { name: "Delete project" });
const alertDialog = () => screen.getByRole<HTMLDialogElement>("alertdialog", { name: "Delete project?" });
const field = () => within(alertDialog()).getByRole<HTMLInputElement>("textbox", { name: "Confirm name" });
const openState = () => screen.getByTestId("open-state").textContent;

async function openWithTrigger(): Promise<HTMLDialogElement> {
  await userEvent.click(trigger());
  await waitFor(() => expect(alertDialog().open).toBe(true));
  return alertDialog();
}

async function closed(element: HTMLDialogElement): Promise<void> {
  await waitFor(() => expect(element.open).toBe(false));
  await waitFor(() => expect(openState()).toBe("closed"));
}

const BACKDROP = { x: 5, y: 5 };

describe("JokiAlertDialog, hydration", () => {
  test("server HTML has role alertdialog, aria-modal, aria-labelledby and aria-describedby, and hydration adopts an already-open modal", async () => {
    const html = await renderToHtml("./fixtures/DeleteAlertDialog.vue", { open: false });
    const parsed = new DOMParser().parseFromString(html, "text/html").querySelector("dialog")!;
    expect(parsed.getAttribute("role")).toBe("alertdialog");
    expect(parsed.getAttribute("aria-modal")).toBe("true");
    const title = parsed.ownerDocument.getElementById(parsed.getAttribute("aria-labelledby") ?? "");
    const description = parsed.ownerDocument.getElementById(parsed.getAttribute("aria-describedby") ?? "");
    expect(title?.textContent).toBe("Delete project?");
    expect(description?.textContent).toBe("This permanently removes the project.");

    await hydrate(withModel(DeleteAlertDialog, { open: false }, "open"), {
      html,
      async beforeHydrate(container) {
        const element = container.querySelector("dialog")!;
        element.showModal();
        const input = element.querySelector("input")!;
        input.focus();
        await userEvent.keyboard("my-app");
      },
    });

    await waitFor(() => expect(openState()).toBe("open"));
    const element = alertDialog();
    expect(element.open).toBe(true);
    expect(element.matches(":modal")).toBe(true);
    expect(element.getAttribute("aria-modal")).toBe("true");
    expect(element.getAttribute("aria-describedby")).toBe(description?.id);
    expect(element.dataset.state).toBe("open");
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(field());
    expect(field().value).toBe("my-app");

    await userEvent.pointer({ coords: BACKDROP, keys: "[MouseLeft]" });
    await settle();
    expect(element.open).toBe(true);

    await userEvent.keyboard("{Escape}");
    await closed(element);
    expect(document.activeElement).toBe(trigger());
  });
});

describe("JokiAlertDialog", () => {
  test("an open alert dialog passes the alertdialog pattern check, left to right and right to left", async () => {
    await checkPatternInBothDirections("alertdialog", async (container) => {
      renderDelete({}, container);
      within(container).getByRole("button", { name: "Delete project" }).focus();
      await userEvent.keyboard("{Enter}");
    });
  });

  test("renders role alertdialog, aria-modal true, and opens modally", async () => {
    renderDelete();
    expect(trigger().getAttribute("aria-haspopup")).toBe("dialog");
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(trigger().classList.contains("delete-trigger")).toBe(true);

    const element = await openWithTrigger();
    expect(element.getAttribute("role")).toBe("alertdialog");
    expect(element.getAttribute("aria-modal")).toBe("true");
    expect(element.matches(":modal")).toBe(true);
    expect(element.dataset.state).toBe("open");
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
  });

  test.each([
    [
      "the next tabbable Close part when the first Close part is disabled",
      { disableCancel: true },
      () => within(alertDialog()).getByRole("button", { name: "Confirm delete" }),
    ],
    [
      "the next tabbable Close part when the first Close part is inside a disabled fieldset",
      { disableCancelFieldset: true },
      () => within(alertDialog()).getByRole("button", { name: "Confirm delete" }),
    ],
    [
      "an element with explicit autofocus",
      { autofocusConfirm: true },
      () => within(alertDialog()).getByRole("button", { name: "Confirm delete" }),
    ],
    ["the first focusable element when no Close part is present", { withoutClose: true }, () => field()],
    ["the alert dialog itself when nothing in it is focusable", { textOnly: true }, () => alertDialog()],
  ] as const)("opening focuses %s", async (_, props, expected) => {
    renderDelete(props);
    await openWithTrigger();
    await waitFor(() => expect(document.activeElement).toBe(expected()));
  });

  test("outside press never closes it, while Escape and Close parts do", async () => {
    renderDelete();
    const element = await openWithTrigger();

    await userEvent.pointer({ coords: BACKDROP, keys: "[MouseLeft]" });
    await settle();
    expect(element.open).toBe(true);
    expect(openState()).toBe("open");

    await userEvent.keyboard("{Escape}");
    await closed(element);
    expect(document.activeElement).toBe(trigger());

    await openWithTrigger();
    await userEvent.click(within(element).getByRole("button", { name: "Cancel" }));
    await closed(element);
    expect(document.activeElement).toBe(trigger());
  });

  test("with dismissible false, both Escape and outside press leave it open, and a Close part closes it", async () => {
    renderDelete({ dismissible: false });
    const element = await openWithTrigger();

    await userEvent.keyboard("{Escape}");
    await userEvent.pointer({ coords: BACKDROP, keys: "[MouseLeft]" });
    await settle();
    expect(element.open).toBe(true);
    expect(openState()).toBe("open");

    await userEvent.click(within(element).getByRole("button", { name: "Cancel" }));
    await closed(element);
    expect(document.activeElement).toBe(trigger());
  });

  test("closing without a trigger returns focus to the element focused before it opened", async () => {
    renderDelete({ withTrigger: false });
    const opener = screen.getByRole("button", { name: "Open from elsewhere" });
    await userEvent.click(opener);
    const element = await waitFor(() => {
      const el = alertDialog();
      expect(el.open).toBe(true);
      return el;
    });
    await waitFor(() => expect(document.activeElement).toBe(within(element).getByRole("button", { name: "Cancel" })));

    await userEvent.click(within(element).getByRole("button", { name: "Cancel" }));
    await closed(element);
    expect(document.activeElement).toBe(opener);
  });

  test("nested inside JokiDialog, backdrop press closes neither and Escape closes only the alert dialog", async () => {
    renderDelete({ nestedInDialog: true });
    await userEvent.click(screen.getByRole("button", { name: "Project settings" }));
    const outer = await screen.findByRole<HTMLDialogElement>("dialog", { name: "Project settings" });
    const innerTrigger = within(outer).getByRole("button", { name: "Delete project" });
    await userEvent.click(innerTrigger);
    const inner = await screen.findByRole<HTMLDialogElement>("alertdialog", { name: "Delete project?" });
    await waitFor(() => expect(document.activeElement).toBe(within(inner).getByRole("button", { name: "Cancel" })));

    await userEvent.pointer({ coords: BACKDROP, keys: "[MouseLeft]" });
    await settle();
    expect(inner.open).toBe(true);
    expect(outer.open).toBe(true);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(inner.open).toBe(false));
    expect(outer.open).toBe(true);
    expect(document.activeElement).toBe(innerTrigger);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(outer.open).toBe(false));
  });

  test("trigger ref exposes focus()", async () => {
    renderDelete();
    await userEvent.click(screen.getByRole("button", { name: "Focus trigger" }));
    expect(document.activeElement).toBe(trigger());
  });

  test.each([
    ["JokiAlertDialogTrigger", JokiAlertDialogTrigger],
    ["JokiAlertDialogContent", JokiAlertDialogContent],
    ["JokiAlertDialogTitle", JokiAlertDialogTitle],
    ["JokiAlertDialogDescription", JokiAlertDialogDescription],
    ["JokiAlertDialogClose", JokiAlertDialogClose],
  ] as const)("%s throws outside <JokiAlertDialog>", (name, Component) => {
    expect(() => render(Component)).toThrow(`<${name}> must be used inside <JokiAlertDialog>`);
  });
});
