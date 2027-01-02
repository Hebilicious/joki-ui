import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";

import {
  bridgeBetween,
  createHoverIntent,
  createHoverWarmGroup,
  createSafeArea,
  defaultHoverWarmGroup,
  resetHoverWarmGroup,
  type HoverCloseDetails,
  type HoverIntent,
  type HoverOpenDetails,
} from "../../src/shared/hover-intent.js";

const disposables: HoverIntent[] = [];

function track(intent: HoverIntent): HoverIntent {
  disposables.push(intent);
  return intent;
}

function pointerEvent(
  type: string,
  options: {
    pointerType?: string;
    clientX?: number;
    clientY?: number;
    relatedTarget?: EventTarget | null;
  } = {},
): PointerEvent {
  return new PointerEvent(type, {
    bubbles: true,
    pointerType: options.pointerType ?? "mouse",
    clientX: options.clientX ?? 0,
    clientY: options.clientY ?? 0,
    relatedTarget: options.relatedTarget ?? null,
  });
}

function placeBox(tag: "button" | "div", rect: { left: number; top: number; width: number; height: number }) {
  const el = document.createElement(tag);
  el.style.position = "fixed";
  el.style.left = `${rect.left}px`;
  el.style.top = `${rect.top}px`;
  el.style.width = `${rect.width}px`;
  el.style.height = `${rect.height}px`;
  el.style.margin = "0";
  el.style.padding = "0";
  el.style.border = "0";
  document.body.append(el);
  return el;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  while (disposables.length > 0) {
    disposables.pop()?.dispose();
  }
  resetHoverWarmGroup(defaultHoverWarmGroup);
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe("open and close delays", () => {
  test("tooltip preset waits 600 ms to open and closes at once on leave", () => {
    const opened: HoverOpenDetails[] = [];
    const closed: HoverCloseDetails[] = [];
    const intent = track(
      createHoverIntent({
        preset: "tooltip",
        onOpen: (details) => opened.push(details),
        onClose: (details) => closed.push(details),
      }),
    );

    intent.enterTrigger(pointerEvent("pointerenter"));
    expect(intent.state).toBe("opening");
    expect(intent.isOpen).toBe(false);

    vi.advanceTimersByTime(599);
    expect(opened).toEqual([]);
    expect(intent.isOpen).toBe(false);

    vi.advanceTimersByTime(1);
    expect(opened).toEqual([{ by: "hover", instant: false }]);
    expect(intent.state).toBe("open");
    expect(intent.isOpen).toBe(true);
    expect(intent.opener).toBe("hover");

    intent.leaveTrigger(pointerEvent("pointerleave"));
    expect(closed).toEqual([{ reason: "hover-leave" }]);
    expect(intent.state).toBe("idle");
    expect(intent.isOpen).toBe(false);
  });

  test("hover card preset waits 600 ms to open and 300 ms to close", () => {
    const opened: HoverOpenDetails[] = [];
    const closed: HoverCloseDetails[] = [];
    const intent = track(
      createHoverIntent({
        preset: "hoverCard",
        onOpen: (details) => opened.push(details),
        onClose: (details) => closed.push(details),
      }),
    );

    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);
    expect(opened).toHaveLength(1);

    intent.leaveTrigger(pointerEvent("pointerleave"));
    expect(intent.state).toBe("closing");
    expect(intent.isOpen).toBe(true);

    vi.advanceTimersByTime(299);
    expect(closed).toEqual([]);

    vi.advanceTimersByTime(1);
    expect(closed).toEqual([{ reason: "hover-leave" }]);
    expect(intent.state).toBe("idle");
  });

  test("leaving before the open delay cancels opening", () => {
    const onOpen = vi.fn();
    const intent = track(createHoverIntent({ preset: "tooltip", onOpen }));

    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(400);
    intent.leaveTrigger(pointerEvent("pointerleave"));
    expect(intent.state).toBe("idle");

    vi.advanceTimersByTime(1000);
    expect(onOpen).not.toHaveBeenCalled();
  });

  test("re-entering the trigger or content during the close delay keeps it open", () => {
    const onClose = vi.fn();
    const intent = track(createHoverIntent({ preset: "hoverCard", onClose }));

    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);

    intent.leaveTrigger(pointerEvent("pointerleave"));
    vi.advanceTimersByTime(200);
    intent.enterContent(pointerEvent("pointerenter"));
    expect(intent.state).toBe("open");

    vi.advanceTimersByTime(500);
    expect(onClose).not.toHaveBeenCalled();

    intent.leaveContent(pointerEvent("pointerleave"));
    vi.advanceTimersByTime(150);
    intent.enterTrigger(pointerEvent("pointerenter"));
    expect(intent.state).toBe("open");

    vi.advanceTimersByTime(500);
    expect(onClose).not.toHaveBeenCalled();
  });

  test("disabled prevents opening and aborts a pending open delay", () => {
    let disabled = true;
    const onOpen = vi.fn();
    const intent = track(
      createHoverIntent({
        preset: "tooltip",
        disabled: () => disabled,
        onOpen,
      }),
    );

    intent.enterTrigger(pointerEvent("pointerenter"));
    intent.focus();
    vi.advanceTimersByTime(1000);
    expect(onOpen).not.toHaveBeenCalled();

    disabled = false;
    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(300);
    disabled = true;
    vi.advanceTimersByTime(400);
    expect(onOpen).not.toHaveBeenCalled();
    expect(intent.state).toBe("idle");
  });
});

describe("warm group", () => {
  test("keeps only one member open and opens the next at once while active or within 400 ms", () => {
    let now = 10_000;
    const group = createHoverWarmGroup({ now: () => now });
    const aOpened: HoverOpenDetails[] = [];
    const aClosed: HoverCloseDetails[] = [];
    const bOpened: HoverOpenDetails[] = [];
    const bClosed: HoverCloseDetails[] = [];

    const a = track(
      createHoverIntent({
        preset: "tooltip",
        warmGroup: group,
        onOpen: (details) => aOpened.push(details),
        onClose: (details) => aClosed.push(details),
      }),
    );
    const b = track(
      createHoverIntent({
        preset: "tooltip",
        warmGroup: group,
        onOpen: (details) => bOpened.push(details),
        onClose: (details) => bClosed.push(details),
      }),
    );

    a.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);
    now += 600;
    expect(aOpened).toEqual([{ by: "hover", instant: false }]);

    b.enterTrigger(pointerEvent("pointerenter"));
    expect(aClosed).toEqual([{ reason: "warm-group" }]);
    expect(a.isOpen).toBe(false);
    expect(bOpened).toEqual([{ by: "hover", instant: true }]);
    expect(b.isOpen).toBe(true);

    b.leaveTrigger(pointerEvent("pointerleave"));
    expect(bClosed).toEqual([{ reason: "hover-leave" }]);
    now += 399;

    a.enterTrigger(pointerEvent("pointerenter"));
    expect(aOpened).toEqual([
      { by: "hover", instant: false },
      { by: "hover", instant: true },
    ]);
    expect(a.isOpen).toBe(true);

    a.leaveTrigger(pointerEvent("pointerleave"));
    now += 400;

    b.enterTrigger(pointerEvent("pointerenter"));
    expect(b.state).toBe("opening");
    expect(bOpened).toHaveLength(1);
    vi.advanceTimersByTime(600);
    expect(bOpened).toEqual([
      { by: "hover", instant: true },
      { by: "hover", instant: false },
    ]);
  });

  test("removing an active warm-group member does not expose an earlier member's cooldown", () => {
    let now = 10_000;
    const group = createHoverWarmGroup({ now: () => now });
    const a = track(createHoverIntent({ preset: "tooltip", warmGroup: group }));
    const b = track(createHoverIntent({ preset: "tooltip", warmGroup: group }));
    const c = track(createHoverIntent({ preset: "tooltip", warmGroup: group }));

    a.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);
    now += 600;
    expect(a.isOpen).toBe(true);
    a.leaveTrigger(pointerEvent("pointerleave"));
    now += 50;

    b.enterTrigger(pointerEvent("pointerenter"));
    expect(b.isOpen).toBe(true);
    now += 50;
    b.dispose();

    c.enterTrigger(pointerEvent("pointerenter"));
    expect(c.state).toBe("opening");
    expect(c.isOpen).toBe(false);
  });

  test("cancelling a pending open never warms the group", () => {
    const group = createHoverWarmGroup();
    const a = track(createHoverIntent({ preset: "tooltip", warmGroup: group }));
    const b = track(createHoverIntent({ preset: "tooltip", warmGroup: group }));

    a.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(200);
    a.leaveTrigger(pointerEvent("pointerleave"));

    b.enterTrigger(pointerEvent("pointerenter"));
    expect(b.state).toBe("opening");
    expect(b.isOpen).toBe(false);
  });

  test("defaultHoverWarmGroup uses the 400 ms window with fake timers", () => {
    const a = track(createHoverIntent({ preset: "tooltip", warmGroup: defaultHoverWarmGroup }));
    const b = track(createHoverIntent({ preset: "tooltip", warmGroup: defaultHoverWarmGroup }));

    a.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);
    expect(a.isOpen).toBe(true);

    a.leaveTrigger(pointerEvent("pointerleave"));
    vi.advanceTimersByTime(200);
    b.enterTrigger(pointerEvent("pointerenter"));
    expect(b.isOpen).toBe(true);

    b.leaveTrigger(pointerEvent("pointerleave"));
    vi.advanceTimersByTime(400);
    a.enterTrigger(pointerEvent("pointerenter"));
    expect(a.isOpen).toBe(false);
    expect(a.state).toBe("opening");
  });
});

describe("touch ignored", () => {
  test("ignores touch pointerenter and pointerleave on trigger and content", () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const intent = track(createHoverIntent({ preset: "tooltip", onOpen, onClose }));

    intent.enterTrigger(pointerEvent("pointerenter", { pointerType: "touch" }));
    vi.advanceTimersByTime(1000);
    expect(onOpen).not.toHaveBeenCalled();
    expect(intent.state).toBe("idle");

    intent.enterTrigger(pointerEvent("pointerenter", { pointerType: "mouse" }));
    vi.advanceTimersByTime(600);
    expect(onOpen).toHaveBeenCalledTimes(1);

    intent.leaveTrigger(pointerEvent("pointerleave", { pointerType: "touch" }));
    intent.leaveContent(pointerEvent("pointerleave", { pointerType: "touch" }));
    expect(onClose).not.toHaveBeenCalled();
    expect(intent.isOpen).toBe(true);
  });

  test("pen pointers are treated as hover pointers", () => {
    const onOpen = vi.fn();
    const intent = track(createHoverIntent({ preset: "tooltip", onOpen }));

    intent.enterTrigger(pointerEvent("pointerenter", { pointerType: "pen" }));
    vi.advanceTimersByTime(600);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe("focus opening and interleaving", () => {
  test("focus opens immediately without waiting for the hover delay", () => {
    const opened: HoverOpenDetails[] = [];
    const closed: HoverCloseDetails[] = [];
    const intent = track(
      createHoverIntent({
        preset: "tooltip",
        onOpen: (details) => opened.push(details),
        onClose: (details) => closed.push(details),
      }),
    );

    intent.focus();
    expect(opened).toEqual([{ by: "focus", instant: false }]);
    expect(intent.isOpen).toBe(true);
    expect(intent.opener).toBe("focus");

    intent.leaveTrigger(pointerEvent("pointerleave"));
    expect(intent.isOpen).toBe(true);
    expect(closed).toEqual([]);

    intent.blur();
    expect(closed).toEqual([{ reason: "focus-leave" }]);
    expect(intent.isOpen).toBe(false);
  });

  test("focus cancels a pending hover open delay and opens at once", () => {
    const opened: HoverOpenDetails[] = [];
    const intent = track(
      createHoverIntent({
        preset: "tooltip",
        onOpen: (details) => opened.push(details),
      }),
    );

    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(200);
    expect(opened).toEqual([]);

    intent.focus();
    expect(opened).toEqual([{ by: "focus", instant: false }]);
    expect(intent.opener).toBe("focus");

    vi.advanceTimersByTime(600);
    expect(opened).toHaveLength(1);
  });

  test("focus promotes a hover-opened or closing popup so pointer leave keeps it open", () => {
    const onClose = vi.fn();
    const intent = track(createHoverIntent({ preset: "hoverCard", onClose }));

    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);
    intent.leaveTrigger(pointerEvent("pointerleave"));
    expect(intent.state).toBe("closing");

    intent.focus();
    expect(intent.state).toBe("open");
    expect(intent.opener).toBe("focus");

    vi.advanceTimersByTime(500);
    expect(onClose).not.toHaveBeenCalled();

    intent.leaveTrigger(pointerEvent("pointerleave"));
    vi.advanceTimersByTime(500);
    expect(onClose).not.toHaveBeenCalled();

    intent.blur();
    expect(onClose).toHaveBeenCalledWith({ reason: "focus-leave" });
  });

  test("focus moving from trigger into content keeps the popup open until focus leaves both", () => {
    const trigger = placeBox("button", { left: 100, top: 100, width: 80, height: 30 });
    const content = placeBox("div", { left: 100, top: 140, width: 160, height: 80 });
    const link = document.createElement("a");
    link.href = "#";
    link.textContent = "Details";
    content.append(link);

    const onClose = vi.fn();
    const intent = track(
      createHoverIntent({
        preset: "hoverCard",
        trigger: () => trigger,
        content: () => content,
        onClose,
      }),
    );

    intent.focus();
    expect(intent.isOpen).toBe(true);

    intent.blur(new FocusEvent("blur", { relatedTarget: link }));
    expect(intent.isOpen).toBe(true);
    expect(onClose).not.toHaveBeenCalled();

    intent.blur(new FocusEvent("blur", { relatedTarget: document.body }));
    expect(intent.isOpen).toBe(false);
    expect(onClose).toHaveBeenCalledWith({ reason: "focus-leave" });
  });

  test("active focus inside content prevents hover leave from closing", () => {
    const trigger = placeBox("button", { left: 100, top: 100, width: 80, height: 30 });
    const content = placeBox("div", { left: 100, top: 140, width: 160, height: 80 });
    const innerButton = document.createElement("button");
    content.append(innerButton);

    const onClose = vi.fn();
    const intent = track(
      createHoverIntent({
        preset: "tooltip",
        trigger: () => trigger,
        content: () => content,
        onClose,
      }),
    );

    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);
    innerButton.focus();

    intent.leaveContent(pointerEvent("pointerleave", { clientX: 500, clientY: 500 }));
    expect(intent.isOpen).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  test("custom positive focusDelay waits and cancels on blur", () => {
    const onOpen = vi.fn();
    const intent = track(createHoverIntent({ openDelay: 600, closeDelay: 0, focusDelay: 250, onOpen }));

    intent.focus();
    vi.advanceTimersByTime(200);
    intent.blur();
    vi.advanceTimersByTime(200);
    expect(onOpen).not.toHaveBeenCalled();

    intent.focus();
    vi.advanceTimersByTime(250);
    expect(onOpen).toHaveBeenCalledWith({ by: "focus", instant: false });
  });
});

describe("safe area and pointer corridor", () => {
  test("bridgeBetween covers trigger, content, and diagonal corridor between them", () => {
    const trigger = { left: 100, right: 180, top: 100, bottom: 130 };
    const content = { left: 60, right: 220, top: 150, bottom: 250 };
    const inside = bridgeBetween(trigger, content);

    expect(inside({ x: 140, y: 115 })).toBe(true);
    expect(inside({ x: 140, y: 200 })).toBe(true);
    expect(inside({ x: 140, y: 140 })).toBe(true);
    expect(inside({ x: 85, y: 140 })).toBe(true);
    expect(inside({ x: 195, y: 140 })).toBe(true);

    expect(inside({ x: 140, y: 80 })).toBe(false);
    expect(inside({ x: 140, y: 270 })).toBe(false);
    expect(inside({ x: 40, y: 140 })).toBe(false);
    expect(inside({ x: 240, y: 140 })).toBe(false);
  });

  test("moving across the gap from trigger to content keeps the popup open, and leaving the corridor closes it", () => {
    const trigger = placeBox("button", { left: 100, top: 100, width: 80, height: 30 });
    const content = placeBox("div", { left: 60, top: 150, width: 160, height: 100 });
    const onClose = vi.fn();

    const intent = track(
      createHoverIntent({
        preset: "tooltip",
        trigger: () => trigger,
        content: () => content,
        onClose,
      }),
    );

    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);
    expect(intent.isOpen).toBe(true);

    intent.leaveTrigger(pointerEvent("pointerleave", { clientX: 140, clientY: 132 }));
    expect(intent.state).toBe("bridging");
    expect(intent.isOpen).toBe(true);
    expect(onClose).not.toHaveBeenCalled();

    document.dispatchEvent(pointerEvent("pointermove", { clientX: 90, clientY: 142 }));
    expect(intent.state).toBe("bridging");
    expect(onClose).not.toHaveBeenCalled();

    document.dispatchEvent(
      pointerEvent("pointermove", { pointerType: "touch", clientX: 400, clientY: 400 }),
    );
    expect(intent.state).toBe("bridging");

    intent.enterContent(pointerEvent("pointerenter"));
    expect(intent.state).toBe("open");

    document.dispatchEvent(pointerEvent("pointermove", { clientX: 400, clientY: 400 }));
    expect(intent.state).toBe("open");

    intent.leaveContent(pointerEvent("pointerleave", { clientX: 140, clientY: 145 }));
    expect(intent.state).toBe("bridging");
    document.dispatchEvent(pointerEvent("pointermove", { clientX: 320, clientY: 145 }));
    expect(intent.state).toBe("idle");
    expect(onClose).toHaveBeenCalledWith({ reason: "hover-leave" });
  });

  test("leaving the corridor with a close delay transitions from bridging to closing and can be cancelled", () => {
    const trigger = placeBox("button", { left: 100, top: 100, width: 80, height: 30 });
    const content = placeBox("div", { left: 60, top: 150, width: 160, height: 100 });
    const onClose = vi.fn();

    const intent = track(
      createHoverIntent({
        preset: "hoverCard",
        trigger: () => trigger,
        content: () => content,
        onClose,
      }),
    );

    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);

    intent.leaveTrigger(pointerEvent("pointerleave", { clientX: 140, clientY: 132 }));
    expect(intent.state).toBe("bridging");

    document.dispatchEvent(pointerEvent("pointermove", { clientX: 320, clientY: 132 }));
    expect(intent.state).toBe("closing");
    vi.advanceTimersByTime(150);
    expect(onClose).not.toHaveBeenCalled();

    intent.enterContent(pointerEvent("pointerenter"));
    expect(intent.state).toBe("open");
    vi.advanceTimersByTime(400);
    expect(onClose).not.toHaveBeenCalled();

    intent.leaveContent(pointerEvent("pointerleave", { clientX: 140, clientY: 145 }));
    document.dispatchEvent(pointerEvent("pointermove", { clientX: 320, clientY: 145 }));
    expect(intent.state).toBe("closing");
    vi.advanceTimersByTime(300);
    expect(intent.state).toBe("idle");
    expect(onClose).toHaveBeenCalledWith({ reason: "hover-leave" });
  });

  test("leaving trigger away from content closes without entering bridging", () => {
    const trigger = placeBox("button", { left: 100, top: 100, width: 80, height: 30 });
    const content = placeBox("div", { left: 60, top: 150, width: 160, height: 100 });
    const onClose = vi.fn();

    const intent = track(
      createHoverIntent({
        preset: "tooltip",
        trigger: () => trigger,
        content: () => content,
        onClose,
      }),
    );

    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);

    intent.leaveTrigger(pointerEvent("pointerleave", { clientX: 140, clientY: 80 }));
    expect(intent.state).toBe("idle");
    expect(onClose).toHaveBeenCalledWith({ reason: "hover-leave" });
  });

  test("leaving trigger directly onto content via relatedTarget stays open without bridging", () => {
    const trigger = placeBox("button", { left: 100, top: 100, width: 80, height: 30 });
    const content = placeBox("div", { left: 100, top: 130, width: 120, height: 80 });
    const onClose = vi.fn();

    const intent = track(
      createHoverIntent({
        preset: "tooltip",
        trigger: () => trigger,
        content: () => content,
        onClose,
      }),
    );

    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);

    intent.leaveTrigger(pointerEvent("pointerleave", { relatedTarget: content }));
    expect(intent.state).toBe("open");
    expect(onClose).not.toHaveBeenCalled();
  });

  test("createSafeArea protects diagonal moves toward a popup, rejects backing away, and expires on rest", () => {
    const content = placeBox("div", { left: 100, top: 160, width: 200, height: 100 });
    const safeArea = createSafeArea();
    const onRest = vi.fn();

    safeArea.start({ x: 140, y: 120 }, content, "y");
    expect(safeArea.active()).toBe(true);

    expect(safeArea.contains({ x: 180, y: 135 }, onRest)).toBe(true);
    expect(safeArea.contains({ x: 210, y: 148 }, onRest)).toBe(true);

    expect(safeArea.contains({ x: 350, y: 150 }, onRest)).toBe(false);
    expect(safeArea.active()).toBe(false);

    safeArea.start({ x: 140, y: 120 }, content, "y");
    expect(safeArea.contains({ x: 160, y: 140 }, onRest)).toBe(true);
    expect(safeArea.contains({ x: 160, y: 130 }, onRest)).toBe(false);
    expect(safeArea.active()).toBe(false);

    safeArea.start({ x: 140, y: 120 }, content, "y");
    expect(safeArea.contains({ x: 160, y: 140 }, onRest)).toBe(true);
    vi.advanceTimersByTime(299);
    expect(onRest).not.toHaveBeenCalled();
    expect(safeArea.active()).toBe(true);

    vi.advanceTimersByTime(1);
    expect(onRest).toHaveBeenCalledTimes(1);
    expect(safeArea.active()).toBe(false);
    expect(safeArea.contains({ x: 170, y: 150 }, onRest)).toBe(false);

    const submenu = placeBox("div", { left: 220, top: 100, width: 150, height: 180 });
    safeArea.start({ x: 180, y: 140 }, submenu, "x");
    expect(safeArea.contains({ x: 200, y: 180 }, onRest)).toBe(true);
    expect(safeArea.contains({ x: 200, y: 60 }, onRest)).toBe(false);

    safeArea.stop();
    expect(safeArea.active()).toBe(false);
    vi.advanceTimersByTime(300);
    expect(onRest).toHaveBeenCalledTimes(1);
  });
});

describe("sync and lifecycle", () => {
  test("syncOpen(true) is idempotent while already open by hover and does not break pointer leave", () => {
    const onClose = vi.fn();
    const intent = track(createHoverIntent({ preset: "tooltip", onClose }));

    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);
    expect(intent.opener).toBe("hover");

    intent.syncOpen(true);
    expect(intent.opener).toBe("hover");

    intent.leaveTrigger(pointerEvent("pointerleave"));
    expect(onClose).toHaveBeenCalledWith({ reason: "hover-leave" });
  });

  test("syncOpen(true) from closed marks opener external and takes over the warm group", () => {
    const group = createHoverWarmGroup();
    const aClosed = vi.fn();
    const a = track(createHoverIntent({ preset: "tooltip", warmGroup: group, onClose: aClosed }));
    const b = track(createHoverIntent({ preset: "tooltip", warmGroup: group }));

    a.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);

    b.syncOpen(true);
    expect(aClosed).toHaveBeenCalledWith({ reason: "warm-group" });
    expect(b.opener).toBe("external");

    b.leaveTrigger(pointerEvent("pointerleave"));
    expect(b.isOpen).toBe(true);

    b.syncOpen(false);
    expect(b.state).toBe("idle");
    a.enterTrigger(pointerEvent("pointerenter"));
    expect(a.isOpen).toBe(true);
  });

  test("clear cancels pending open or close timers and close() emits imperative reason only when open", () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const intent = track(createHoverIntent({ preset: "hoverCard", onOpen, onClose }));

    intent.enterTrigger(pointerEvent("pointerenter"));
    intent.clear();
    expect(intent.state).toBe("idle");
    vi.advanceTimersByTime(1000);
    expect(onOpen).not.toHaveBeenCalled();

    intent.enterTrigger(pointerEvent("pointerenter"));
    intent.close();
    expect(intent.state).toBe("idle");
    expect(onClose).not.toHaveBeenCalled();

    intent.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);
    intent.leaveTrigger(pointerEvent("pointerleave"));
    expect(intent.state).toBe("closing");

    intent.clear();
    expect(intent.state).toBe("open");
    vi.advanceTimersByTime(500);
    expect(onClose).not.toHaveBeenCalled();

    intent.close();
    expect(onClose).toHaveBeenCalledWith({ reason: "imperative" });
    expect(intent.state).toBe("idle");
  });

  test("dispose cancels pending timers and detaches an active member from its warm group without closing or warming", () => {
    const group = createHoverWarmGroup();
    const onOpen = vi.fn();
    const onClose = vi.fn();

    const pending = createHoverIntent({ preset: "tooltip", warmGroup: group, onOpen });
    pending.enterTrigger(pointerEvent("pointerenter"));
    pending.dispose();
    vi.advanceTimersByTime(1000);
    expect(onOpen).not.toHaveBeenCalled();

    const active = createHoverIntent({ preset: "hoverCard", warmGroup: group, onClose });
    active.enterTrigger(pointerEvent("pointerenter"));
    vi.advanceTimersByTime(600);
    expect(active.isOpen).toBe(true);
    active.leaveTrigger(pointerEvent("pointerleave"));
    expect(active.state).toBe("closing");

    active.dispose();
    vi.advanceTimersByTime(1000);
    expect(onClose).not.toHaveBeenCalled();

    const probe = track(createHoverIntent({ preset: "tooltip", warmGroup: group }));
    probe.enterTrigger(pointerEvent("pointerenter"));
    expect(probe.state).toBe("opening");
    expect(probe.isOpen).toBe(false);
  });
});
