import { hydrate, render, renderToHtml, screen, waitFor, within, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import {
  createToaster,
  JokiToast,
  JokiToastAction,
  JokiToastClose,
  JokiToastDescription,
  JokiToastTitle,
  toast,
  type ToastAlign,
  type ToastDismissDetails,
  type ToastSide,
  type Toaster,
} from "../../src/index.ts";
import { closeToast } from "../../src/toast/toaster.js";
import ToastFixture from "./fixtures/ToastFixture.vue";
import ToastModalFixture from "./fixtures/ToastModalFixture.vue";

function mountToast(
  props: {
    toaster?: Toaster;
    side?: ToastSide;
    align?: ToastAlign;
    maxVisible?: number;
    expanded?: boolean;
    shortcut?: string | null;
    label?: string;
    animate?: boolean;
    useDefaultSlot?: boolean;
    onCloseClick?: () => void;
  } = {},
  container?: HTMLElement,
) {
  const toaster = props.toaster ?? createToaster({ duration: 1000 });
  const view =
    container === undefined
      ? render(ToastFixture, { props: { ...props, toaster } })
      : render(ToastFixture, { props: { ...props, toaster }, container });
  const regionEl = () => view.container.querySelector<HTMLElement>(".toast-region")!;
  const items = () => [...regionEl().querySelectorAll<HTMLElement>("ol > li")];
  const polite = () => regionEl().querySelector<HTMLElement>('[role="status"][aria-live="polite"]')!;
  const assertive = () => regionEl().querySelector<HTMLElement>('[role="alert"][aria-live="assertive"]')!;
  return { toaster, view, regionEl, items, polite, assertive };
}

function dispatchPointer(
  target: EventTarget,
  type: string,
  x: number,
  y: number,
  timeStamp: number,
  pointerId = 1,
  pointerType = "mouse",
): void {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId,
    pointerType,
    button: 0,
    isPrimary: true,
    clientX: x,
    clientY: y,
  });
  Object.defineProperty(event, "timeStamp", { value: timeStamp });
  target.dispatchEvent(event);
}

function dispatchPointerSwipe(el: HTMLElement, dx: number, dy: number, stepMs = 40): void {
  const box = el.getBoundingClientRect();
  const startX = box.left + 4;
  const startY = box.top + 4;
  const steps = 8;
  let time = 100;

  dispatchPointer(el, "pointerdown", startX, startY, time);
  for (let step = 1; step <= steps; step++) {
    time += stepMs;
    dispatchPointer(window, "pointermove", startX + (dx * step) / steps, startY + (dy * step) / steps, time);
  }
  dispatchPointer(window, "pointerup", startX + dx, startY + dy, time + stepMs);
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("JokiToastRegion, showing and imperative API", () => {
  test("renders title, description, action, CSS stack vars, newest-first order, and data-type", async () => {
    const onAction = vi.fn();
    const { toaster, regionEl, items } = mountToast();

    expect(regionEl().getAttribute("role")).toBeNull();
    expect(regionEl().getAttribute("aria-label")).toBeNull();
    expect(regionEl().getAttribute("aria-keyshortcuts")).toBeNull();
    expect(regionEl().style.getPropertyValue("--joki-toast-count")).toBe("0");

    toaster("Draft saved", {
      description: "Stored locally.",
      type: "info",
      duration: Infinity,
      action: { label: "Undo", onAction },
    });
    toaster.error("Sync failed", { duration: Infinity });
    await nextTick();

    const region = screen.getByRole("region", { name: "Notifications" });
    expect(region).toBe(regionEl());
    expect(region.getAttribute("aria-keyshortcuts")).toBe("F6");
    expect(region.style.getPropertyValue("--joki-toast-count")).toBe("2");

    const rendered = items();
    expect(rendered).toHaveLength(2);
    expect(rendered[0]?.dataset.type).toBe("error");
    expect(rendered[0]?.dataset.front).toBe("");
    expect(rendered[0]?.style.getPropertyValue("--joki-toast-index")).toBe("0");
    expect(rendered[1]?.dataset.type).toBe("info");
    expect(rendered[1]?.dataset.front).toBeUndefined();
    expect(rendered[1]?.style.getPropertyValue("--joki-toast-index")).toBe("1");

    const infoToast = rendered[1]!;
    expect(infoToast.getAttribute("aria-labelledby")).toBeTruthy();
    expect(infoToast.getAttribute("aria-describedby")).toBeTruthy();
    expect(document.getElementById(infoToast.getAttribute("aria-labelledby")!)?.textContent).toBe("Draft saved");
    expect(document.getElementById(infoToast.getAttribute("aria-describedby")!)?.textContent).toBe("Stored locally.");

    await userEvent.click(within(infoToast).getByRole("button", { name: "Undo" }));
    expect(onAction).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(items()).toHaveLength(1));
    expect(region.style.getPropertyValue("--joki-toast-count")).toBe("1");

    toaster.dismiss();
    await waitFor(() => expect(items()).toHaveLength(0));
    expect(regionEl().getAttribute("role")).toBeNull();
    expect(regionEl().getAttribute("aria-label")).toBeNull();
    expect(regionEl().getAttribute("aria-keyshortcuts")).toBeNull();
    expect(regionEl().style.getPropertyValue("--joki-toast-count")).toBe("0");
  });

  test("renders default toast layout when no slot is provided and honors custom aria-label", async () => {
    const onCancel = vi.fn();
    const { toaster, regionEl } = mountToast({ useDefaultSlot: true, label: "Alerts" });

    expect(regionEl().getAttribute("aria-label")).toBeNull();

    toaster("Archived", {
      description: "Moved to trash.",
      duration: Infinity,
      cancel: { label: "Close", onCancel },
    });
    await nextTick();

    const region = screen.getByRole("region", { name: "Alerts" });
    const list = within(region).getByRole("list");
    expect(within(list).getByText("Archived")).toBeTruthy();
    expect(within(list).getByText("Moved to trash.")).toBeTruthy();
    await userEvent.click(within(region).getByRole("button", { name: "Close" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(regionEl().getAttribute("role")).toBeNull());
  });

  test("Toaster is nominally branded to reject non-factory objects at compile time and runtime", () => {
    const validFromFactory: Toaster = createToaster();
    const validDefault: Toaster = toast;
    expect(validFromFactory.toasts()).toEqual([]);
    expect(validDefault.toasts()).toEqual([]);

    const forged = Object.assign(() => "fake", {
      success: () => "fake",
      error: () => "fake",
      info: () => "fake",
      warning: () => "fake",
      loading: () => "fake",
      promise: () => "fake",
      update: () => false,
      dismiss: () => {},
      toasts: () => [],
      subscribe: () => () => {},
    });

    const _checkNominalBrand = () => {
      // @ts-expect-error structural objects cannot satisfy the branded Toaster type
      const rejected: Toaster = forged;
      return rejected;
    };
    void _checkNominalBrand;
    expect(() => closeToast(forged as unknown as Toaster, "id", "imperative")).toThrow(
      "Expected a toaster created by createToaster().",
    );
    expect(() => closeToast(new Proxy(validFromFactory, {}), "id", "imperative")).toThrow(
      "Expected a toaster created by createToaster().",
    );
  });

  test("JokiToastClose runs a call-site click listener alongside dismissal", async () => {
    const onCloseClick = vi.fn();
    const { toaster, items } = mountToast({ onCloseClick });

    toaster("Saved", { duration: Infinity });
    await nextTick();
    expect(items()).toHaveLength(1);

    await userEvent.click(within(items()[0]!).getByRole("button", { name: "Dismiss" }));
    expect(onCloseClick).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(items()).toHaveLength(0));
  });

  test("updates an existing id in place and ignores updates after dismissal", async () => {
    const { toaster, items } = mountToast();
    const id = toaster({ id: "upload", title: "Uploading", type: "loading" });
    await nextTick();
    expect(items()).toHaveLength(1);
    expect(items()[0]?.dataset.type).toBe("loading");

    toaster({ id: "upload", title: "Uploaded", type: "success", duration: Infinity });
    await nextTick();
    expect(items()).toHaveLength(1);
    expect(items()[0]?.dataset.type).toBe("success");
    expect(items()[0]?.textContent).toContain("Uploaded");

    toaster.dismiss(id);
    await waitFor(() => expect(items()).toHaveLength(0));
    expect(toaster.update(id, "Revived")).toBe(false);
    await nextTick();
    expect(items()).toHaveLength(0);
  });

  test("toast.promise transitions loading to success or error, stays closed if dismissed early, and ignores superseded settlements on reused ids", async () => {
    const { toaster, items } = mountToast();

    let resolveSuccess!: (value: number) => void;
    const successPromise = new Promise<number>((resolve) => {
      resolveSuccess = resolve;
    });
    toaster.promise(
      successPromise,
      { loading: "Saving...", success: (count) => `Saved ${count} files`, error: "Failed" },
      { duration: Infinity },
    );
    await nextTick();
    expect(items()[0]?.dataset.type).toBe("loading");
    expect(items()[0]?.textContent).toContain("Saving...");

    resolveSuccess(3);
    await successPromise;
    await nextTick();
    expect(items()[0]?.dataset.type).toBe("success");
    expect(items()[0]?.textContent).toContain("Saved 3 files");

    let rejectLive!: (error: Error) => void;
    const liveErrorPromise = new Promise<void>((_, reject) => {
      rejectLive = reject;
    });
    toaster.promise(
      liveErrorPromise,
      { loading: "Syncing...", error: (err) => `Sync error: ${String(err)}` },
      { duration: Infinity },
    );
    await nextTick();
    expect(items()[0]?.dataset.type).toBe("loading");

    rejectLive(new Error("offline"));
    await liveErrorPromise.catch(() => {});
    await nextTick();
    expect(items()[0]?.dataset.type).toBe("error");
    expect(items()[0]?.textContent).toContain("Sync error: Error: offline");

    let rejectDismissed!: (error: Error) => void;
    const dismissedPromise = new Promise<void>((_, reject) => {
      rejectDismissed = reject;
    });
    const dismissedId = toaster.promise(dismissedPromise, { loading: "Deleting...", error: "Delete failed" });
    await nextTick();
    toaster.dismiss(dismissedId);
    await nextTick();
    const countAfterDismiss = items().length;

    rejectDismissed(new Error("boom"));
    await dismissedPromise.catch(() => {});
    await nextTick();
    expect(items()).toHaveLength(countAfterDismiss);
    expect(items().some((el) => el.textContent?.includes("Delete failed"))).toBe(false);

    let resolveStale!: (value: string) => void;
    const stalePromise = new Promise<string>((resolve) => {
      resolveStale = resolve;
    });
    toaster.promise(
      stalePromise,
      { loading: "Upload 1", success: "Upload 1 done" },
      { id: "upload", duration: Infinity },
    );
    await nextTick();

    let resolveSuperseding!: (value: string) => void;
    const supersedingPromise = new Promise<string>((resolve) => {
      resolveSuperseding = resolve;
    });
    toaster.promise(
      supersedingPromise,
      { loading: "Upload 2", success: "Upload 2 done" },
      { id: "upload", duration: Infinity },
    );
    await nextTick();

    resolveStale("done");
    await stalePromise;
    await nextTick();
    expect(items()[0]?.dataset.type).toBe("loading");
    expect(items()[0]?.textContent).toContain("Upload 2");

    resolveSuperseding("done");
    await supersedingPromise;
    await nextTick();
    expect(items()[0]?.dataset.type).toBe("success");
    expect(items()[0]?.textContent).toContain("Upload 2 done");

    let resolveReentrant!: (value: string) => void;
    const reentrantPromise = new Promise<string>((resolve) => {
      resolveReentrant = resolve;
    });
    const unsubscribe = toaster.subscribe(() => {
      const target = toaster.toasts().find((entry) => entry.id === "reentrant" && entry.type === "loading");
      if (target) toaster.update("reentrant", { title: "Blocked by subscriber", type: "error" });
    });
    toaster.promise(
      reentrantPromise,
      { loading: "Starting", success: "Should not overwrite" },
      { id: "reentrant", duration: Infinity },
    );
    unsubscribe();
    resolveReentrant("late");
    await reentrantPromise;
    await nextTick();
    expect(items()[0]?.dataset.type).toBe("error");
    expect(items()[0]?.textContent).toContain("Blocked by subscriber");
  });

  test("enforces maxVisible, keeping overflowed toasts paused until room opens", async () => {
    vi.useFakeTimers();
    const { toaster, items } = mountToast({ maxVisible: 2 });

    toaster("One", { duration: 400 });
    toaster("Two", { duration: Infinity });
    const threeId = toaster("Three", { duration: Infinity });
    await nextTick();

    expect(items()).toHaveLength(2);
    expect(items().map((el) => el.textContent)).toEqual([
      expect.stringContaining("Three"),
      expect.stringContaining("Two"),
    ]);

    vi.advanceTimersByTime(1000);
    await nextTick();

    toaster.dismiss(threeId);
    await nextTick();
    expect(items()).toHaveLength(2);
    expect(items()[1]?.textContent).toContain("One");

    vi.advanceTimersByTime(399);
    await nextTick();
    expect(items()).toHaveLength(2);
    vi.advanceTimersByTime(1);
    await nextTick();
    expect(items()).toHaveLength(1);
  });

  test("onDismiss receives reason and details.cancel() keeps the toast open", async () => {
    const reasons: string[] = [];
    let allowClose = false;
    const { toaster, items } = mountToast();

    toaster("Sticky", {
      duration: Infinity,
      onDismiss(details: ToastDismissDetails) {
        reasons.push(details.reason);
        if (!allowClose) details.cancel();
      },
    });
    await nextTick();

    await userEvent.click(within(items()[0]!).getByRole("button", { name: "Dismiss" }));
    await nextTick();
    expect(reasons).toEqual(["close-press"]);
    expect(items()).toHaveLength(1);

    allowClose = true;
    await userEvent.click(within(items()[0]!).getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(items()).toHaveLength(0));
    expect(reasons).toEqual(["close-press", "close-press"]);
  });

  test("async action holds timer open, sets pending attributes, and keeps toast open on rejection", async () => {
    vi.useFakeTimers();
    const { toaster, items } = mountToast();

    let rejectAction!: (err: Error) => void;
    let resolveAction!: () => void;
    let attempt = 0;

    toaster("Deleted", {
      duration: 300,
      action: {
        label: "Undo",
        onAction: () =>
          new Promise<void>((resolve, reject) => {
            attempt++;
            resolveAction = resolve;
            rejectAction = reject;
          }),
      },
    });
    await nextTick();

    const actionButton = within(items()[0]!).getByRole("button", { name: "Undo" });
    actionButton.click();
    await nextTick();

    expect(actionButton.getAttribute("data-pending")).toBe("");
    expect(actionButton.getAttribute("aria-busy")).toBe("true");
    expect(actionButton.getAttribute("aria-disabled")).toBe("true");

    vi.advanceTimersByTime(1000);
    await nextTick();
    expect(items()).toHaveLength(1);

    rejectAction(new Error("network"));
    await Promise.resolve();
    await nextTick();
    expect(items()).toHaveLength(1);
    expect(actionButton.getAttribute("data-pending")).toBeNull();

    actionButton.click();
    await nextTick();
    expect(attempt).toBe(2);
    resolveAction();
    await Promise.resolve();
    await nextTick();
    expect(items()).toHaveLength(0);
  });

  test("overlapping async action and cancel holds keep the timer paused until both settle", async () => {
    vi.useFakeTimers();
    const { toaster, items } = mountToast({ useDefaultSlot: true });

    let rejectAction!: (err: Error) => void;
    let resolveCancel!: () => void;

    toaster("Working", {
      duration: 200,
      action: {
        label: "Retry",
        onAction: () =>
          new Promise<void>((_, reject) => {
            rejectAction = reject;
          }),
      },
      cancel: {
        label: "Abort",
        onCancel: () =>
          new Promise<void>((resolve) => {
            resolveCancel = resolve;
          }),
      },
    });
    await nextTick();

    const retryButton = within(items()[0]!).getByRole("button", { name: "Retry" });
    const abortButton = within(items()[0]!).getByRole("button", { name: "Abort" });
    retryButton.click();
    abortButton.click();
    await nextTick();

    rejectAction(new Error("retry failed"));
    await Promise.resolve();
    await nextTick();

    vi.advanceTimersByTime(1000);
    await nextTick();
    expect(items()).toHaveLength(1);

    resolveCancel();
    await Promise.resolve();
    await nextTick();
    expect(items()).toHaveLength(0);
  });

  test("removing a pending action button via toaster.update releases its hold and resumes expiry", async () => {
    vi.useFakeTimers();
    const { toaster, items } = mountToast();

    let resolveAction!: () => void;
    const id = toaster("Saving", {
      duration: 300,
      action: {
        label: "Undo",
        onAction: () =>
          new Promise<void>((resolve) => {
            resolveAction = resolve;
          }),
      },
    });
    await nextTick();

    within(items()[0]!).getByRole("button", { name: "Undo" }).click();
    await nextTick();

    vi.advanceTimersByTime(1000);
    await nextTick();
    expect(items()).toHaveLength(1);

    toaster.update(id, { action: undefined, duration: 300 });
    await nextTick();

    vi.advanceTimersByTime(300);
    await nextTick();
    expect(items()).toHaveLength(0);

    resolveAction();
    await Promise.resolve();
    await nextTick();
    expect(items()).toHaveLength(0);
  });
});

describe("JokiToastRegion, timers and pauses", () => {
  test("auto-dismisses after duration, keeps Infinity open, and preserves remaining time across hover, focus, window blur, and hidden visibility", async () => {
    vi.useFakeTimers();
    const { toaster, regionEl, items } = mountToast();

    toaster("Ephemeral", { duration: 1000 });
    toaster("Persistent", { duration: Infinity });
    await nextTick();
    expect(items()).toHaveLength(2);

    vi.advanceTimersByTime(400);
    await nextTick();
    expect(items()).toHaveLength(2);

    regionEl().dispatchEvent(new PointerEvent("pointerenter", { pointerType: "touch" }));
    expect(regionEl().dataset.expanded).toBeUndefined();

    regionEl().dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    await nextTick();
    expect(regionEl().dataset.expanded).toBe("");

    vi.advanceTimersByTime(2000);
    await nextTick();
    expect(items()).toHaveLength(2);

    items()[0]!.focus();
    await nextTick();
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new FocusEvent("blur"));
    vi.advanceTimersByTime(10);

    regionEl().dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    vi.advanceTimersByTime(2000);
    await nextTick();
    expect(items()).toHaveLength(2);

    screen.getByRole("button", { name: "After" }).focus();
    await nextTick();
    vi.advanceTimersByTime(2000);
    await nextTick();
    expect(items()).toHaveLength(2);

    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    vi.advanceTimersByTime(2000);
    await nextTick();
    expect(items()).toHaveLength(2);

    window.dispatchEvent(new FocusEvent("focus"));
    vi.advanceTimersByTime(599);
    await nextTick();
    expect(items()).toHaveLength(2);

    vi.advanceTimersByTime(1);
    await nextTick();
    expect(items()).toHaveLength(1);
    expect(items()[0]?.textContent).toContain("Persistent");

    vi.advanceTimersByTime(10_000);
    await nextTick();
    expect(items()).toHaveLength(1);
  });

  test("expanded prop keeps data-expanded set without hover or focus", async () => {
    const { toaster, regionEl, items } = mountToast({ expanded: true });
    toaster("Always expanded", { duration: Infinity });
    await nextTick();
    expect(regionEl().dataset.expanded).toBe("");
    expect(items()[0]?.dataset.expanded).toBe("");
  });
});

describe("JokiToastRegion, keyboard (F6, custom shortcut, Escape) and modal stacking", () => {
  test("F6 does nothing while empty, jumps to newest toast when present, toggles back, and Escape walks focus cleanly", async () => {
    const { toaster, items } = mountToast();
    const before = screen.getByRole("button", { name: "Before" });
    before.focus();

    const emptyEvent = new KeyboardEvent("keydown", { key: "F6", bubbles: true, cancelable: true });
    before.dispatchEvent(emptyEvent);
    expect(emptyEvent.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(before);

    toaster("First", { duration: Infinity });
    toaster("Second", { duration: Infinity });
    await nextTick();

    await userEvent.keyboard("{F6}");
    expect(document.activeElement).toBe(items()[0]);
    await userEvent.keyboard("{F6}");
    expect(document.activeElement).toBe(before);

    const input = screen.getByRole("textbox", { name: "Message" });
    input.focus();
    await userEvent.keyboard("{F6}");
    expect(document.activeElement).toBe(items()[0]);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(items()).toHaveLength(1));
    expect(document.activeElement).toBe(items()[0]);
    expect(items()[0]?.textContent).toContain("First");

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(items()).toHaveLength(0));
    expect(document.activeElement).toBe(input);
  });

  test("supports custom shortcut and disables shortcut when null", async () => {
    const custom = mountToast({ shortcut: "alt+t" });
    custom.toaster("Custom key", { duration: Infinity });
    await nextTick();

    expect(custom.regionEl().getAttribute("aria-keyshortcuts")).toBe("Alt+T");
    const before = within(custom.view.container).getByRole("button", { name: "Before" });
    before.focus();
    await userEvent.keyboard("{Alt>}t{/Alt}");
    expect(document.activeElement).toBe(custom.items()[0]);
    custom.view.unmount();

    const disabled = mountToast({ shortcut: null });
    disabled.toaster("No shortcut", { duration: Infinity });
    await nextTick();
    expect(disabled.regionEl().getAttribute("aria-keyshortcuts")).toBeNull();
    disabled.view.unmount();

    const invalid = mountToast({ shortcut: "unknown+t" });
    invalid.toaster("Invalid shortcut", { duration: Infinity });
    await nextTick();
    expect(invalid.regionEl().getAttribute("aria-keyshortcuts")).toBeNull();
  });

  test("non-dismissible toast ignores Escape and Close button while toaster.dismiss still closes it", async () => {
    const { toaster, items } = mountToast();
    const id = toaster("Required", { dismissible: false, duration: Infinity });
    await nextTick();

    items()[0]!.focus();
    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(items()).toHaveLength(1);

    await userEvent.click(within(items()[0]!).getByRole("button", { name: "Dismiss" }));
    await nextTick();
    expect(items()).toHaveLength(1);

    toaster.dismiss(id);
    await waitFor(() => expect(items()).toHaveLength(0));
  });

  test("renders in the top layer above a modal JokiDialog and Escape on toast leaves the modal open", async () => {
    const toaster = createToaster({ duration: Infinity });
    const view = render(ToastModalFixture, { props: { toaster } });

    await userEvent.click(screen.getByRole("button", { name: "Open modal" }));
    const dialog = await screen.findByRole<HTMLDialogElement>("dialog", { name: "Settings" });
    expect(dialog.open).toBe(true);

    await userEvent.click(within(dialog).getByRole("button", { name: "Notify" }));
    const region = await screen.findByRole("region", { name: "Notifications" });
    expect(region.matches(":popover-open")).toBe(true);

    const toastEl = region.querySelector<HTMLElement>("ol > li")!;
    toastEl.focus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(region.querySelectorAll("ol > li")).toHaveLength(0));
    expect(dialog.open).toBe(true);
    view.unmount();
  });
});

describe("JokiToastRegion, swipe to dismiss", () => {
  test("swiping toward side or aligned edge dismisses, short and opposite swipes snap back, and non-dismissible ignores swipe", async () => {
    const reasons: string[] = [];
    const { toaster, items } = mountToast({ side: "bottom", align: "end" });

    toaster("Swipe down", {
      duration: Infinity,
      onDismiss: (d) => reasons.push(d.reason),
    });
    await nextTick();
    dispatchPointerSwipe(items()[0]!, 0, 80);
    await waitFor(() => expect(items()).toHaveLength(0));
    expect(reasons).toEqual(["swipe"]);

    toaster("Swipe right", { duration: Infinity });
    await nextTick();
    dispatchPointerSwipe(items()[0]!, 80, 0);
    await waitFor(() => expect(items()).toHaveLength(0));

    toaster("Snap back", { duration: Infinity });
    await nextTick();
    const snapEl = items()[0]!;
    dispatchPointerSwipe(snapEl, 0, 20, 60);
    await nextTick();
    expect(items()).toHaveLength(1);
    expect(snapEl.getAttribute("data-swiping")).toBeNull();
    expect(snapEl.style.getPropertyValue("--joki-toast-swipe-y")).toBe("");

    dispatchPointerSwipe(snapEl, 0, -120);
    dispatchPointerSwipe(snapEl, -120, 0);
    await nextTick();
    expect(items()).toHaveLength(1);

    toaster("Locked", { dismissible: false, duration: Infinity });
    await nextTick();
    dispatchPointerSwipe(items()[0]!, 0, 100);
    await nextTick();
    expect(items()).toHaveLength(2);
  });

  test("a competing second pointer during an active swipe never strands the first swipe or its timer pause", async () => {
    vi.useFakeTimers();
    const { toaster, items } = mountToast({ side: "bottom", align: "end" });
    toaster("Swipe safe", { duration: 400 });
    await nextTick();

    const el = items()[0]!;
    const box = el.getBoundingClientRect();
    const startX = box.left + 4;
    const startY = box.top + 4;

    dispatchPointer(el, "pointerdown", startX, startY, 100, 1, "mouse");
    dispatchPointer(window, "pointermove", startX, startY + 20, 150, 1, "mouse");
    expect(el.hasAttribute("data-swiping")).toBe(true);

    dispatchPointer(el, "pointerdown", startX, startY, 160, 2, "touch");
    dispatchPointer(window, "pointerup", startX, startY, 180, 2, "touch");

    dispatchPointer(window, "pointerup", startX, startY + 20, 260, 1, "mouse");
    await nextTick();
    expect(el.hasAttribute("data-swiping")).toBe(false);

    vi.advanceTimersByTime(400);
    await nextTick();
    expect(items()).toHaveLength(0);
  });

  test("top-center toast swipes up and snaps back on swipe down, and RTL align='end' swipes left", async () => {
    const top = mountToast({ side: "top", align: "center" });
    top.toaster("Top toast", { duration: Infinity });
    await nextTick();
    dispatchPointerSwipe(top.items()[0]!, 0, 80);
    await nextTick();
    expect(top.items()).toHaveLength(1);
    dispatchPointerSwipe(top.items()[0]!, 0, -80);
    await waitFor(() => expect(top.items()).toHaveLength(0));
    top.view.unmount();

    const rtlHost = document.body.appendChild(document.createElement("div"));
    rtlHost.dir = "rtl";
    try {
      const rtl = mountToast({ side: "bottom", align: "end" }, rtlHost);
      rtl.toaster("RTL toast", { duration: Infinity });
      await nextTick();
      dispatchPointerSwipe(rtl.items()[0]!, -80, 0);
      await waitFor(() => expect(rtl.items()).toHaveLength(0));
      rtl.view.unmount();
    } finally {
      rtlHost.remove();
    }
  });
});

describe("JokiToastRegion, presence exit animation and announcements", () => {
  test("keeps a closing toast rendered with data-state='closed' and its index until exit animation completes", async () => {
    const { toaster, items } = mountToast({ animate: true });
    toaster("Older", { duration: Infinity });
    const frontId = toaster("Newer", { duration: Infinity });
    await nextTick();

    const newerEl = items()[0]!;
    expect(newerEl.dataset.state).toBe("open");
    expect(newerEl.dataset.front).toBe("");

    toaster.dismiss(frontId);
    await nextTick();
    expect(items()).toHaveLength(2);
    expect(newerEl.dataset.state).toBe("closed");
    expect(newerEl.inert).toBe(true);
    expect(newerEl.getAttribute("tabindex")).toBeNull();
    expect(newerEl.dataset.front).toBe("");
    expect(newerEl.style.getPropertyValue("--joki-toast-index")).toBe("0");

    await waitFor(() => expect(items()).toHaveLength(1));
    expect(items()[0]?.textContent).toContain("Older");
    expect(items()[0]?.dataset.front).toBe("");
  });

  test("announces normal toasts politely, error toasts assertively, and re-announces updates", async () => {
    vi.useFakeTimers();
    const { toaster, polite, assertive } = mountToast();

    const id = toaster("Draft saved", { description: "Just now", duration: Infinity });
    await nextTick();
    vi.advanceTimersByTime(60);
    await nextTick();
    expect(polite().textContent?.trim()).toBe("Draft saved. Just now");
    expect(assertive().textContent?.trim()).toBe("");

    toaster.error("Connection lost", { duration: Infinity });
    await nextTick();
    vi.advanceTimersByTime(60);
    await nextTick();
    expect(assertive().textContent?.trim()).toBe("Connection lost");

    toaster.update(id, { title: "Draft synced", description: "All devices updated" });
    await nextTick();
    vi.advanceTimersByTime(60);
    await nextTick();
    expect(polite().textContent?.trim()).toBe("Draft synced. All devices updated");
  });

  test("an overflowed toast that missed its initial batch still announces once room opens", async () => {
    vi.useFakeTimers();
    const { toaster, polite } = mountToast({ maxVisible: 1 });

    toaster("First queued", { duration: Infinity });
    const secondId = toaster("Second on top", { duration: Infinity });
    await nextTick();
    vi.advanceTimersByTime(60);
    await nextTick();
    expect(polite().textContent?.trim()).toBe("Second on top");

    toaster.dismiss(secondId);
    await nextTick();
    vi.advanceTimersByTime(60);
    await nextTick();
    expect(polite().textContent?.trim()).toBe("First queued");
  });
});

describe("JokiToastRegion, SSR, hydration, and out-of-root errors", () => {
  test("renders cleanly on the server without role='region' and hydrates without mismatch", async () => {
    const html = await renderToHtml("./fixtures/ToastFixture.vue", { useDefaultSlot: true });
    const parsed = new DOMParser().parseFromString(html, "text/html").querySelector(".toast-region")!;
    expect(parsed).not.toBeNull();
    expect(parsed.getAttribute("role")).toBeNull();
    expect(parsed.getAttribute("aria-label")).toBeNull();
    expect(parsed.getAttribute("aria-keyshortcuts")).toBeNull();

    const toaster = createToaster({ duration: Infinity });
    const view = await hydrate(
      withProps(ToastFixture, () => ({ useDefaultSlot: true, toaster })),
      { html },
    );
    toaster("Hydrated toast");
    await nextTick();
    const region = within(view.container).getByRole("region", { name: "Notifications" });
    expect(within(within(region).getByRole("list")).getByText("Hydrated toast")).toBeTruthy();
  });

  test("toast.promise transitions loading to error (or dismisses) when the factory throws synchronously", async () => {
    const { toaster, items } = mountToast();

    const errorId = toaster.promise(
      () => {
        throw new Error("boom");
      },
      {
        loading: "Saving...",
        error: (err) => `Failed: ${err instanceof Error ? err.message : String(err)}`,
      },
    );
    await nextTick();

    const current = toaster.toasts().find((item) => item.id === errorId);
    expect(current?.type).toBe("error");
    expect(current?.title).toBe("Failed: boom");
    expect(Number.isFinite(current?.duration)).toBe(true);
    expect(items()).toHaveLength(1);
    expect(items()[0]?.dataset.type).toBe("error");

    const dismissedId = toaster.promise(
      () => {
        throw new Error("no handler");
      },
      { loading: "Silent..." },
    );
    await nextTick();
    expect(toaster.toasts().some((item) => item.id === dismissedId)).toBe(false);

    let resolveRetry!: (value: string) => void;
    const retryPromise = new Promise<string>((resolve) => {
      resolveRetry = resolve;
    });
    toaster.promise(
      () => {
        throw new Error("first attempt");
      },
      {
        loading: "Attempt 1",
        error: () => {
          toaster.promise(
            retryPromise,
            { loading: "Attempt 2", success: (value) => `Recovered: ${value}` },
            { id: "retry-toast" },
          );
          return "Stale error";
        },
      },
      { id: "retry-toast" },
    );
    await nextTick();
    expect(toaster.toasts().find((item) => item.id === "retry-toast")?.title).toBe("Attempt 2");
    expect(toaster.toasts().find((item) => item.id === "retry-toast")?.type).toBe("loading");

    resolveRetry("ok");
    await waitFor(() => {
      const retried = toaster.toasts().find((item) => item.id === "retry-toast");
      expect(retried?.type).toBe("success");
      expect(retried?.title).toBe("Recovered: ok");
    });
  });

  test("module-global toast singleton is a no-op during SSR while per-request createToaster() isolates state", async () => {
    const firstGlobal = await renderToHtml("./fixtures/ToastSsrLeakFixture.vue", {
      message: "Secret from request A",
    });
    expect(firstGlobal).not.toContain("Secret from request A");
    expect(firstGlobal).not.toContain("SSR loading");
    expect(firstGlobal).not.toContain("SSR error");
    expect(firstGlobal).toContain('data-testid="ssr-factory-invoked">false<');

    const secondGlobal = await renderToHtml("./fixtures/ToastSsrLeakFixture.vue", {
      message: "",
    });
    expect(secondGlobal).not.toContain("Secret from request A");

    const isolated = await renderToHtml("./fixtures/ToastSsrLeakFixture.vue", {
      message: "Request-local toast",
      perRequest: true,
    });
    expect(isolated).toContain("Request-local toast");

    const nextIsolated = await renderToHtml("./fixtures/ToastSsrLeakFixture.vue", {
      message: "",
      perRequest: true,
    });
    expect(nextIsolated).not.toContain("Request-local toast");
  });

  test.each([
    ["JokiToast", JokiToast],
    ["JokiToastTitle", JokiToastTitle],
    ["JokiToastDescription", JokiToastDescription],
    ["JokiToastAction", JokiToastAction],
    ["JokiToastClose", JokiToastClose],
  ] as const)("%s throws when rendered outside JokiToastRegion", (name, Component) => {
    expect(() => render(Component)).toThrow(`<${name}> must be used inside <JokiToastRegion>`);
  });
});
