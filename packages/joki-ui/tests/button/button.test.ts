import { cleanup, hydrate, render, renderToHtml, screen, waitFor, within } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import { checkPatternInBothDirections } from "../shared/check-pattern.ts";
import { confirmCompositionWithEnter } from "../shared/support/input-method.ts";
import ButtonPlayground from "./fixtures/ButtonPlayground.vue";
import ButtonTooltip from "./fixtures/ButtonTooltip.vue";

const button = (name: string) => screen.getByRole("button", { name });
const submissions = () => screen.getByRole("status", { name: "Submissions" });
const lastAction = () => screen.getByTestId("last-action").textContent ?? "";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const el of document.querySelectorAll('[role="status"][aria-live="polite"]')) {
    el.textContent = "";
  }
  if (window.location.hash) {
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }
});

describe("JokiButton", () => {
  test("defaults type to button, clicks run the handler, and Space/Enter activate a focused button", async () => {
    render(ButtonPlayground);
    const save = button("Save");
    expect(save.getAttribute("type")).toBe("button");
    expect(save.hasAttribute("role")).toBe(false);

    await userEvent.click(save);
    expect(lastAction()).toBe("save");

    save.focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("action-runs").textContent).toBe("2");

    await userEvent.keyboard(" ");
    expect(screen.getByTestId("action-runs").textContent).toBe("3");
  });

  test("submit and reset types submit and reset their form", async () => {
    render(ButtonPlayground);
    await userEvent.click(button("Submit"));
    expect(submissions().textContent).toBe("1");

    const nameInput = screen.getByRole("textbox", { name: "Name" }) as HTMLInputElement;
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Grace");
    expect(nameInput.value).toBe("Grace");

    await userEvent.click(button("Reset"));
    await waitFor(() => expect(nameInput.value).toBe("Ada"));
    expect(submissions().textContent).toBe("0");
  });

  test("a disabled button leaves the tab order, cannot be focused, and refuses clicks", async () => {
    render(ButtonPlayground);
    const remove = button("Delete");
    expect(remove.hasAttribute("disabled")).toBe(true);
    expect(remove.hasAttribute("aria-disabled")).toBe(false);
    expect(remove.getAttribute("data-disabled")).toBe("");

    remove.focus();
    expect(document.activeElement).not.toBe(remove);

    await userEvent.click(remove, { force: true });
    expect(lastAction()).toBe("");
  });

  test("focusableWhenDisabled stays in the tab order with aria-disabled and refuses clicks, Space, Enter, and form submission", async () => {
    render(ButtonPlayground);
    const archive = button("Archive");
    expect(archive.hasAttribute("disabled")).toBe(false);
    expect(archive.getAttribute("aria-disabled")).toBe("true");
    expect(archive.getAttribute("data-disabled")).toBe("");

    button("Reset").focus();
    await userEvent.keyboard("{Tab}");
    await waitFor(() => expect(document.activeElement).toBe(archive));

    await userEvent.click(archive, { force: true });
    expect(lastAction()).toBe("");
    expect(submissions().textContent).toBe("0");

    archive.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Enter}");
    expect(lastAction()).toBe("");
    expect(submissions().textContent).toBe("0");
  });

  test("follows an enclosing disabled fieldset and respects focusableWhenDisabled", async () => {
    render(ButtonPlayground, { props: { mode: "fieldset", fieldsetDisabled: true } });
    const nativeBtn = button("Fieldset action");
    const focusableBtn = button("Focusable fieldset action");

    await waitFor(() => expect(nativeBtn.getAttribute("data-disabled")).toBe(""));
    expect(nativeBtn.hasAttribute("disabled")).toBe(true);
    expect(focusableBtn.getAttribute("data-disabled")).toBe("");
    expect(focusableBtn.getAttribute("aria-disabled")).toBe("true");

    await userEvent.click(nativeBtn, { force: true });
    await userEvent.click(focusableBtn, { force: true });
    expect(lastAction()).toBe("");
  });

  test("a focusableWhenDisabled JokiButton hosts a JokiTooltip on focus and hover without dev warnings", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const view = render(ButtonTooltip, { props: { mode: "focusable-disabled" } });

    const archive = button("Archive");
    expect(archive.getAttribute("aria-disabled")).toBe("true");
    expect(archive.hasAttribute("disabled")).toBe(false);
    expect(warnSpy).not.toHaveBeenCalled();

    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    await waitFor(() => expect(document.activeElement).toBe(archive));

    const tip = await screen.findByRole("tooltip");
    expect(tip.textContent).toBe("Only admins can archive");
    expect(archive.getAttribute("aria-describedby")).toBe(tip.id);

    await userEvent.click(archive, { force: true });
    expect(screen.getByTestId("clicks").textContent).toBe("0");
    view.unmount();

    const nativeView = render(ButtonTooltip, { props: { mode: "native-disabled" } });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toContain("disabled button");
    nativeView.unmount();

    const nestedView = render(ButtonTooltip, { props: { mode: "button-in-content" } });
    const infoTrigger = button("Info");
    infoTrigger.focus();
    const contentTip = await screen.findByRole("tooltip");
    expect(infoTrigger.getAttribute("aria-describedby")).toBe(contentTip.id);
    const innerBtn = within(contentTip).getByRole("button", { name: "Inner action" });
    expect(innerBtn.getAttribute("aria-describedby")).toBeNull();
    nestedView.unmount();
  });

  test("pending Promise marks busy and aria-disabled, keeps focus, refuses re-entry, and clears on settle", async () => {
    render(ButtonPlayground);
    const publish = screen.getByRole("button", { name: /Publish/ });
    expect(publish.hasAttribute("aria-busy")).toBe(false);
    expect(publish.hasAttribute("aria-disabled")).toBe(false);
    expect(publish.hasAttribute("data-pending")).toBe(false);

    publish.focus();
    await userEvent.keyboard("{Enter}");

    expect(lastAction()).toBe("publishing");
    expect(publish.getAttribute("aria-busy")).toBe("true");
    expect(publish.getAttribute("aria-disabled")).toBe("true");
    expect(publish.hasAttribute("disabled")).toBe(false);
    expect(publish.getAttribute("data-pending")).toBe("");
    expect(document.activeElement).toBe(publish);

    await userEvent.click(publish, { force: true });
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("action-runs").textContent).toBe("1");

    await userEvent.click(button("Finish publishing"));
    await waitFor(() => expect(publish.hasAttribute("aria-busy")).toBe(false));
    expect(publish.hasAttribute("aria-disabled")).toBe(false);
    expect(publish.hasAttribute("data-pending")).toBe(false);
    expect(lastAction()).toBe("published");

    const submitAsync = button("Submit async");
    await userEvent.click(submitAsync);
    expect(submissions().textContent).toBe("1");
    expect(submitAsync.getAttribute("aria-busy")).toBe("true");
    await userEvent.click(submitAsync, { force: true });
    expect(submissions().textContent).toBe("1");
    await userEvent.click(button("Finish publishing"));
    await waitFor(() => expect(submitAsync.hasAttribute("aria-busy")).toBe(false));
  });

  test("announces pendingAnnouncement politely after 1000ms, cancels when settled sooner, and stays silent for empty string", async () => {
    vi.useFakeTimers();
    const view = render(ButtonPlayground);
    const publish = screen.getByRole("button", { name: /Publish/ });

    publish.click();
    await nextTick();
    expect(publish.getAttribute("aria-busy")).toBe("true");

    vi.advanceTimersByTime(999);
    await nextTick();
    expect(document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? "").toBe("");

    vi.advanceTimersByTime(101);
    await nextTick();
    expect(document.querySelector('[role="status"][aria-live="polite"]')?.textContent).toBe("Loading");

    button("Finish publishing").click();
    await Promise.resolve();
    await nextTick();
    expect(publish.hasAttribute("aria-busy")).toBe(false);
    view.unmount();

    const announcer = document.querySelector<HTMLElement>('[role="status"][aria-live="polite"]');
    if (announcer) announcer.textContent = "";

    const fastView = render(ButtonPlayground, { props: { pendingAnnouncement: "Saving draft" } });
    const fastPublish = screen.getByRole("button", { name: /Publish/ });
    fastPublish.click();
    await nextTick();
    vi.advanceTimersByTime(500);
    button("Finish publishing").click();
    await Promise.resolve();
    await nextTick();
    vi.advanceTimersByTime(1000);
    expect(document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? "").toBe("");
    fastView.unmount();

    const silentView = render(ButtonPlayground, { props: { pendingAnnouncement: "" } });
    const silentPublish = screen.getByRole("button", { name: /Publish/ });
    silentPublish.click();
    await nextTick();
    vi.advanceTimersByTime(1500);
    expect(document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? "").toBe("");
    silentView.unmount();

    const unmountedView = render(ButtonPlayground, { props: { pendingAnnouncement: "Still working" } });
    const unmountPublish = screen.getByRole("button", { name: /Publish/ });
    unmountPublish.click();
    await nextTick();
    vi.advanceTimersByTime(1020);
    unmountedView.unmount();
    vi.advanceTimersByTime(200);
    expect(document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? "").toBe("");
  });

  test("rejected Promise and synchronous throws clear pending, expose error in slot state, and clear error on next press", async () => {
    const view = render(ButtonPlayground);
    const publish = screen.getByRole("button", { name: /Publish/ });

    await userEvent.click(publish);
    expect(publish.getAttribute("aria-busy")).toBe("true");

    await userEvent.click(button("Fail publishing"));
    await waitFor(() => expect(publish.hasAttribute("aria-busy")).toBe(false));
    expect(lastAction()).toBe("publishing");
    expect(JSON.parse(screen.getByTestId("publish-slot-state").textContent!)).toEqual({
      disabled: false,
      pending: false,
      error: "publish failed",
    });

    await userEvent.click(publish);
    expect(JSON.parse(screen.getByTestId("publish-slot-state").textContent!)).toEqual({
      disabled: false,
      pending: true,
      error: "",
    });
    await userEvent.click(button("Finish publishing"));
    await waitFor(() => expect(publish.hasAttribute("aria-busy")).toBe(false));
    view.unmount();

    render(ButtonPlayground, { props: { syncThrow: true } });
    const throwPublish = screen.getByRole("button", { name: /Publish/ });
    await userEvent.click(throwPublish);
    expect(throwPublish.hasAttribute("aria-busy")).toBe(false);
    expect(JSON.parse(screen.getByTestId("publish-slot-state").textContent!)).toEqual({
      disabled: false,
      pending: false,
      error: "sync failure",
    });
  });

  test("non-button elements: link stays a link, disabled link blocks navigation, and div/hrefless anchor act as buttons with Space/Enter", async () => {
    render(ButtonPlayground);

    const docs = screen.getByRole("link", { name: "Docs" });
    expect(docs.getAttribute("href")).toBe("#docs");
    expect(docs.hasAttribute("type")).toBe(false);
    expect(docs.hasAttribute("role")).toBe(false);
    docs.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(window.location.hash).toBe("#docs"));

    const disabledLink = screen.getByRole("link", { name: "Disabled link" });
    expect(disabledLink.getAttribute("aria-disabled")).toBe("true");
    expect(disabledLink.hasAttribute("tabindex")).toBe(false);
    disabledLink.focus();
    expect(document.activeElement).toBe(disabledLink);
    await userEvent.keyboard("{Enter}");
    await userEvent.click(disabledLink, { force: true });
    expect(window.location.hash).toBe("#docs");

    const hardDisabledLink = screen.getByRole("link", { name: "Hard disabled link" });
    expect(hardDisabledLink.getAttribute("aria-disabled")).toBe("true");
    expect(hardDisabledLink.getAttribute("tabindex")).toBe("-1");

    const divAction = button("Div action");
    expect(divAction.tagName).toBe("DIV");
    expect(divAction.getAttribute("role")).toBe("button");
    expect(divAction.getAttribute("tabindex")).toBe("0");
    expect(divAction.hasAttribute("type")).toBe(false);

    divAction.focus();
    confirmCompositionWithEnter(divAction, "isComposing");
    confirmCompositionWithEnter(divAction, "safari-keycode-229");
    expect(screen.getByTestId("div-clicks").textContent).toBe("0");

    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("div-clicks").textContent).toBe("1");
    await userEvent.keyboard(" ");
    expect(screen.getByTestId("div-clicks").textContent).toBe("2");

    const disabledDiv = button("Disabled div");
    expect(disabledDiv.getAttribute("aria-disabled")).toBe("true");
    expect(disabledDiv.hasAttribute("tabindex")).toBe(false);
    disabledDiv.focus();
    expect(document.activeElement).not.toBe(disabledDiv);

    const focusableDisabledDiv = button("Focusable disabled div");
    expect(focusableDisabledDiv.getAttribute("aria-disabled")).toBe("true");
    expect(focusableDisabledDiv.getAttribute("tabindex")).toBe("0");
    focusableDisabledDiv.focus();
    expect(document.activeElement).toBe(focusableDisabledDiv);
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(screen.getByTestId("div-clicks").textContent).toBe("2");

    const hreflessAnchor = button("Hrefless anchor");
    expect(hreflessAnchor.tagName).toBe("A");
    expect(hreflessAnchor.getAttribute("role")).toBe("button");
    expect(hreflessAnchor.getAttribute("tabindex")).toBe("0");
    hreflessAnchor.focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("div-clicks").textContent).toBe("3");
  });

  test.each([
    { label: "native", mode: "pattern-native" as const },
    { label: "non-button div", mode: "pattern-div" as const },
    { label: "focusableWhenDisabled", mode: "pattern-focusable-disabled" as const },
  ])("$label JokiButton passes the WAI-ARIA button pattern check in both directions", async ({ mode }) => {
    await checkPatternInBothDirections("button", async (container) => {
      render(ButtonPlayground, { container, props: { mode } });
    });
  });

  test("renders SSR HTML and hydrates without mismatch", async () => {
    const html = await renderToHtml("./fixtures/ButtonPlayground.vue", { mode: "ssr" });
    const page = document.createElement("div");
    page.innerHTML = html;

    const buttons = [...page.querySelectorAll("button")];
    const defaultBtn = buttons.find((el) => el.textContent?.trim() === "Default")!;
    const submitBtn = buttons.find((el) => el.textContent?.trim() === "Submit")!;
    const disabledBtn = buttons.find((el) => el.textContent?.trim() === "Disabled")!;
    const softBtn = buttons.find((el) => el.textContent?.trim() === "Soft disabled")!;

    expect(defaultBtn.getAttribute("type")).toBe("button");
    expect(submitBtn.getAttribute("type")).toBe("submit");
    expect(disabledBtn.hasAttribute("disabled")).toBe(true);
    expect(disabledBtn.getAttribute("data-disabled")).toBe("");
    expect(softBtn.hasAttribute("disabled")).toBe(false);
    expect(softBtn.getAttribute("aria-disabled")).toBe("true");
    expect(softBtn.getAttribute("data-disabled")).toBe("");

    const docsLink = page.querySelector('a[href="#docs"]')!;
    expect(docsLink.hasAttribute("role")).toBe(false);
    expect(docsLink.hasAttribute("type")).toBe(false);

    const lockedLink = page.querySelector('a[href="#locked"]')!;
    expect(lockedLink.getAttribute("aria-disabled")).toBe("true");
    expect(lockedLink.getAttribute("tabindex")).toBe("-1");

    const divBtn = [...page.querySelectorAll('div[role="button"]')].find(
      (el) => el.textContent?.trim() === "Div button",
    )!;
    expect(divBtn.getAttribute("tabindex")).toBe("0");

    const anchorBtn = [...page.querySelectorAll('a[role="button"]')].find(
      (el) => el.textContent?.trim() === "Anchor button",
    )!;
    expect(anchorBtn.getAttribute("tabindex")).toBe("0");

    const { container } = await hydrate(ButtonPlayground, { html, props: { mode: "ssr" } });
    const hydratedDiv = within(container).getByRole("button", { name: "Div button" });
    hydratedDiv.focus();
    await userEvent.keyboard("{Enter}");
    expect(within(container).getByTestId("div-clicks").textContent).toBe("1");

    const hydratedAnchor = within(container).getByRole("button", { name: "Anchor button" });
    hydratedAnchor.focus();
    await userEvent.keyboard(" ");
    expect(within(container).getByTestId("last-action").textContent).toBe("save");
  });
});
