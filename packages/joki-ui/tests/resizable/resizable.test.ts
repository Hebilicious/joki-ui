import { cleanup, hydrate, render, renderToHtml, screen, waitFor, within, withProps } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import {
  createResizableController,
  JokiResizableHandle,
  JokiResizablePanel,
  resizableStorageKey,
  type ResizableLayoutChangeDetails,
  type ResizableLayoutCommitDetails,
  type ResizableStorage,
} from "../../src/index.js";
import { checkPattern, checkPatternInBothDirections } from "../shared/check-pattern.ts";
import ResizableEditor from "./fixtures/ResizableEditor.vue";
import ResizableRenderPerf from "./fixtures/ResizableRenderPerf.vue";
import ResizableSsr from "./fixtures/ResizableSsr.vue";

const EDITOR_SPACE = 800 - 2 * 3;

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

const sidebarHandle = () => screen.getByRole("separator", { name: "Resize sidebar" });
const previewHandle = () => screen.getByRole("separator", { name: "Resize preview" });
const terminalHandle = () => screen.getByRole("separator", { name: "Resize terminal" });
const panelByLabel = (name: string) => document.querySelector<HTMLElement>(`[aria-label="${name}"]`)!;

function centerOf(el: Element): { readonly x: number; readonly y: number } {
  const rect = el.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function sizeOf(el: Element, axis: "width" | "height" = "width"): number {
  return el.getBoundingClientRect()[axis];
}

let nextPointerId = 10;

async function pointerDrag(
  from: { readonly x: number; readonly y: number },
  delta: { readonly x?: number; readonly y?: number },
  options: {
    readonly steps?: number;
    readonly pointerType?: "mouse" | "touch";
    readonly button?: number;
    readonly isPrimary?: boolean;
    readonly target?: Element | null;
    readonly release?: boolean;
  } = {},
): Promise<number> {
  const {
    steps = 4,
    pointerType = "mouse",
    button = 0,
    isPrimary = true,
    target = document.elementFromPoint(from.x, from.y),
    release = true,
  } = options;
  const dx = delta.x ?? 0;
  const dy = delta.y ?? 0;
  const pointerId = ++nextPointerId;
  const downTarget = target ?? document.body;

  downTarget.dispatchEvent(
    new PointerEvent("pointerdown", {
      pointerId,
      pointerType,
      button,
      buttons: button === 0 ? 1 : button === 2 ? 2 : 4,
      isPrimary,
      clientX: from.x,
      clientY: from.y,
      bubbles: true,
      cancelable: true,
    }),
  );
  await nextTick();

  for (let step = 1; step <= steps; step++) {
    const ratio = step / steps;
    document.dispatchEvent(
      new PointerEvent("pointermove", {
        pointerId,
        pointerType,
        buttons: button === 0 ? 1 : button === 2 ? 2 : 4,
        isPrimary,
        clientX: from.x + dx * ratio,
        clientY: from.y + dy * ratio,
        bubbles: true,
        cancelable: true,
      }),
    );
    await frame();
    await nextTick();
  }

  if (release) {
    document.dispatchEvent(
      new PointerEvent("pointerup", {
        pointerId,
        pointerType,
        button,
        buttons: 0,
        isPrimary,
        clientX: from.x + dx,
        clientY: from.y + dy,
        bubbles: true,
        cancelable: true,
      }),
    );
    await nextTick();
  }
  return pointerId;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.dir = "";
  localStorage.clear();
  cleanup();
});

describe("JokiResizable: structure, out-of-root guards, and WAI-ARIA", () => {
  test.each([
    ["JokiResizablePanel", JokiResizablePanel],
    ["JokiResizableHandle", JokiResizableHandle],
  ])("%s throws outside <JokiResizable>", (name, Component) => {
    expect(() => render(Component)).toThrow(`<${name}> must be used inside <JokiResizable>`);
  });

  test("passes the WAI-ARIA window-splitter pattern check in both LTR and RTL", async () => {
    await checkPatternInBothDirections(
      "window-splitter",
      async (container) => {
        render(ResizableEditor, { container, props: { nested: false } });
        await waitFor(() => {
          expect(within(container).getByRole("separator", { name: "Resize sidebar" }).getAttribute("aria-valuenow")).toBe(
            "25",
          );
        });
        return container.querySelector<HTMLElement>(".editor-group")!;
      },
    );
  });

  test("passes window-splitter check when vertical, collapsed, or disabled", async () => {
    const vertical = render(ResizableEditor, { props: { orientation: "vertical", nested: false } });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));
    await checkPattern(vertical.container.querySelector<HTMLElement>(".editor-group")!, "window-splitter");
    vertical.unmount();
    cleanup();

    const collapsed = render(ResizableEditor, { props: { nested: false, defaultLayout: [0, 75, 25] } });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("0"));
    await checkPattern(collapsed.container.querySelector<HTMLElement>(".editor-group")!, "window-splitter");
    collapsed.unmount();
    cleanup();

    const disabled = render(ResizableEditor, { props: { nested: false, disabled: true } });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));
    await checkPattern(disabled.container.querySelector<HTMLElement>(".editor-group")!, "window-splitter");
  });

  test("handle carries perpendicular aria-orientation, aria-controls, and panel size as aria-valuenow", async () => {
    render(ResizableEditor);
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    expect(sidebarHandle().getAttribute("aria-orientation")).toBe("vertical");
    expect(sidebarHandle().getAttribute("aria-controls")).toBe("sidebar");
    expect(sidebarHandle().getAttribute("data-orientation")).toBe("horizontal");
    expect(sidebarHandle().getAttribute("data-state")).toBe("idle");

    expect(previewHandle().getAttribute("aria-orientation")).toBe("vertical");
    expect(previewHandle().getAttribute("aria-controls")).toBe("main");
    expect(previewHandle().getAttribute("aria-valuenow")).toBe("50");

    expect(terminalHandle().getAttribute("aria-orientation")).toBe("horizontal");
    expect(terminalHandle().getAttribute("aria-controls")).toBe("code");
    expect(terminalHandle().getAttribute("aria-valuenow")).toBe("70");
    expect(terminalHandle().getAttribute("data-orientation")).toBe("vertical");
  });

  test("a collapsed panel's content receives inert and leaves the tab order", async () => {
    render(ResizableEditor, { props: { nested: false } });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    sidebarHandle().focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("0"));

    const sidebar = panelByLabel("Sidebar");
    expect(sidebar.getAttribute("data-state")).toBe("collapsed");
    expect(sidebar.hasAttribute("inert")).toBe(true);

    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(sidebarHandle());
  });
});

describe("JokiResizable: keyboard", () => {
  test("starts at each panel's defaultSize and unsized panels share the rest", async () => {
    render(ResizableEditor);
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));
    expect(previewHandle().getAttribute("aria-valuenow")).toBe("50");
    expect(terminalHandle().getAttribute("aria-valuenow")).toBe("70");
    expect(Math.abs(sizeOf(panelByLabel("Sidebar")) - EDITOR_SPACE * 0.25)).toBeLessThan(2);
    expect(Math.abs(sizeOf(panelByLabel("Main")) - EDITOR_SPACE * 0.5)).toBeLessThan(2);
  });

  test("ArrowRight grows and ArrowLeft shrinks by step; Shift+Arrow moves by largeStep; cross-axis arrows no-op", async () => {
    const changes: { layout: number[]; reason: string }[] = [];
    render(ResizableEditor, {
      props: {
        nested: false,
        onLayoutChange: (layout: number[], details: ResizableLayoutChangeDetails) => {
          changes.push({ layout: layout.map(Math.round), reason: details.reason });
        },
      },
    });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    sidebarHandle().focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("26");
    expect(changes.at(-1)).toEqual({ layout: [26, 49, 25], reason: "step-key" });

    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("24");

    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("34");

    const upEvent = new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true });
    sidebarHandle().dispatchEvent(upEvent);
    expect(upEvent.defaultPrevented).toBe(false);
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("34");
  });

  test("ArrowDown and ArrowUp move a vertical group's handle", async () => {
    render(ResizableEditor);
    await waitFor(() => expect(terminalHandle().getAttribute("aria-valuenow")).toBe("70"));

    terminalHandle().focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(terminalHandle().getAttribute("aria-valuenow")).toBe("71");
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(terminalHandle().getAttribute("aria-valuenow")).toBe("69");
  });

  test("Home collapses collapsible panel and stops at min for non-collapsible; End stops where bounds meet", async () => {
    render(ResizableEditor, { props: { nested: false } });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    sidebarHandle().focus();
    await userEvent.keyboard("{Home}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("0");
    await userEvent.keyboard("{End}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("40");

    previewHandle().focus();
    await userEvent.keyboard("{Home}");
    expect(previewHandle().getAttribute("aria-valuenow")).toBe("30");

    await userEvent.keyboard("{End}");
    expect(Math.abs(sizeOf(panelByLabel("Preview")) - 120)).toBeLessThan(2);
  });

  test("Enter toggles collapse on panel before handle (remembering size) or panel after when only that is collapsible", async () => {
    const collapsed: number[] = [];
    const expanded: number[] = [];
    const commits: { layout: number[]; reason: string }[] = [];
    render(ResizableEditor, {
      props: {
        onSidebarCollapse: (size: number) => collapsed.push(Math.round(size)),
        onSidebarExpand: (size: number) => expanded.push(Math.round(size)),
        onLayoutCommit: (layout: number[], details: ResizableLayoutCommitDetails) => {
          commits.push({ layout: layout.map(Math.round), reason: details.reason });
        },
      },
    });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    sidebarHandle().focus();
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("35");
    await userEvent.keyboard("{Enter}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("0");
    expect(collapsed).toEqual([0]);
    expect(commits.at(-1)).toEqual({ layout: [0, 75, 25], reason: "collapse" });

    await userEvent.keyboard("{Enter}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("35");
    expect(expanded).toEqual([35]);

    terminalHandle().focus();
    await userEvent.keyboard("{Enter}");
    expect(terminalHandle().getAttribute("aria-valuenow")).toBe("100");
    await userEvent.keyboard("{Enter}");
    expect(terminalHandle().getAttribute("aria-valuenow")).toBe("70");
  });

  test("one step past a collapsible panel's minimum collapses it, and one step back opens it", async () => {
    render(ResizableEditor, { props: { nested: false, defaultLayout: [15, 60, 25] } });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("15"));

    sidebarHandle().focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("0");
    await userEvent.keyboard("{ArrowRight}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("15");
  });

  test("cascades past a panel at its minimum, honors step/largeStep, and ignores modifier keys and IME", async () => {
    render(ResizableEditor, { props: { nested: false, step: 5, largeStep: 12 } });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    sidebarHandle().focus();
    sidebarHandle().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", altKey: true, bubbles: true }));
    sidebarHandle().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", ctrlKey: true, bubbles: true }));
    sidebarHandle().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", metaKey: true, bubbles: true }));
    sidebarHandle().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", isComposing: true, bubbles: true }));
    sidebarHandle().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", keyCode: 229, bubbles: true }));
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25");

    await userEvent.keyboard("{ArrowRight}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("30");
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("18");
  });

  test("a panel at its minimum passes the rest on to the next one", async () => {
    render(ResizableEditor, { props: { nested: false } });
    await waitFor(() => expect(previewHandle().getAttribute("aria-valuenow")).toBe("50"));

    previewHandle().focus();
    for (let i = 0; i < 3; i++) {
      await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    }
    expect(previewHandle().getAttribute("aria-valuenow")).toBe("30");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("15");
  });

  test("held or rapid keys all land and emit a single layoutCommit on keyup or focusout", async () => {
    const commits: { layout: number[]; reason: string }[] = [];
    render(ResizableEditor, {
      props: {
        nested: false,
        onLayoutCommit: (layout: number[], details: ResizableLayoutCommitDetails) => {
          commits.push({ layout: layout.map(Math.round), reason: details.reason });
        },
      },
    });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    sidebarHandle().focus();
    for (let i = 0; i < 3; i++) {
      sidebarHandle().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    }
    await nextTick();
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("28");
    expect(commits).toHaveLength(0);

    sidebarHandle().dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }));
    expect(commits).toEqual([{ layout: [28, 47, 25], reason: "step-key" }]);

    sidebarHandle().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    await nextTick();
    expect(commits).toHaveLength(1);
    screen.getByRole("button", { name: "After" }).focus();
    await nextTick();
    expect(commits).toEqual([
      { layout: [28, 47, 25], reason: "step-key" },
      { layout: [29, 46, 25], reason: "step-key" },
    ]);
  });

  test("RTL: first panel starts on the right, ArrowLeft grows it, and dragging left grows it", async () => {
    const container = document.body.appendChild(document.createElement("div"));
    container.dir = "rtl";
    render(ResizableEditor, { container, props: { nested: false } });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    expect(panelByLabel("Sidebar").getBoundingClientRect().left).toBeGreaterThan(
      panelByLabel("Main").getBoundingClientRect().left,
    );

    sidebarHandle().focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("26");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("24");

    const before = sizeOf(panelByLabel("Sidebar"));
    await pointerDrag(centerOf(sidebarHandle()), { x: -60 });
    expect(Math.abs(sizeOf(panelByLabel("Sidebar")) - (before + 60))).toBeLessThan(2);

    container.remove();
  });
});

describe("JokiResizable: controlled, cancelable, and disabled", () => {
  test("a canceled layoutChange keeps the layout and emits no commit", async () => {
    const commits: number[][] = [];
    render(ResizableEditor, {
      props: {
        nested: false,
        cancelChanges: true,
        onLayoutCommit: (layout: number[]) => commits.push(layout),
      },
    });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    sidebarHandle().focus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25");
    expect(commits).toHaveLength(0);
  });

  test("controlled v-model follows accepted changes and commits nothing when ignored", async () => {
    const acceptedLayout = shallowRef<number[]>([25, 50, 25]);
    const acceptedCommits: { layout: number[]; reason: string }[] = [];
    const view = render(
      withProps(ResizableEditor, () => ({
        nested: false,
        modelValue: acceptedLayout.value,
        "onUpdate:modelValue": (next: number[]) => {
          acceptedLayout.value = next;
        },
        onLayoutCommit: (layout: number[], details: ResizableLayoutCommitDetails) => {
          acceptedCommits.push({ layout: layout.map(Math.round), reason: details.reason });
        },
      })),
    );
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    sidebarHandle().focus();
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("35"));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("0"));
    await waitFor(() => expect(acceptedCommits.at(-1)).toEqual({ layout: [0, 75, 25], reason: "collapse" }));

    view.unmount();
    cleanup();

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const ignoredModel = shallowRef<number[]>([25, 50, 25]);
    const ignoredCommits: number[][] = [];
    const ignoredChanges: number[][] = [];
    render(
      withProps(ResizableEditor, () => ({
        nested: false,
        modelValue: ignoredModel.value,
        onLayoutChange: (layout: number[]) => ignoredChanges.push(layout),
        onLayoutCommit: (layout: number[]) => ignoredCommits.push(layout),
      })),
    );
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    sidebarHandle().focus();
    sidebarHandle().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    sidebarHandle().dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }));
    sidebarHandle().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    sidebarHandle().dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }));
    expect(ignoredChanges.map((layout) => Math.round(layout[0]!))).toEqual([26, 26]);
    ignoredModel.value = [32, 43, 25];
    await nextTick();
    await vi.advanceTimersByTimeAsync(150);
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("32");
    expect(ignoredCommits).toHaveLength(0);

    sidebarHandle().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    ignoredModel.value = [28, 47, 25];
    await nextTick();
    sidebarHandle().dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }));
    await vi.advanceTimersByTimeAsync(150);
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("28");
    expect(ignoredCommits).toHaveLength(0);

    const start = centerOf(sidebarHandle());
    const dragChanges: number[][] = [];
    const pointerId = await pointerDrag(start, { x: Math.round(EDITOR_SPACE * 0.1) }, { release: false });
    const countBeforeEscape = ignoredChanges.length;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    document.dispatchEvent(new PointerEvent("pointerup", { pointerId, pointerType: "mouse", button: 0, isPrimary: true, bubbles: true }));
    await nextTick();
    dragChanges.push(...ignoredChanges.slice(countBeforeEscape));
    expect(dragChanges).toHaveLength(1);
    expect(Math.round(dragChanges[0]![0]!)).toBe(28);
    expect(ignoredCommits).toHaveLength(0);
  });

  test("disabled handle acts as a cascade barrier for keys and drags", async () => {
    render(ResizableEditor, { props: { nested: false, lockedHandle: true } });
    await waitFor(() => expect(previewHandle().getAttribute("aria-valuemin")).toBe("30"));

    expect(sidebarHandle().getAttribute("aria-disabled")).toBe("true");
    expect(sidebarHandle().getAttribute("tabindex")).toBeNull();

    previewHandle().focus();
    for (let i = 0; i < 4; i++) {
      await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    }
    expect(previewHandle().getAttribute("aria-valuenow")).toBe("30");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25");

    await pointerDrag(centerOf(previewHandle()), { x: -300 });
    expect(previewHandle().getAttribute("aria-valuenow")).toBe("30");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25");
  });

  test("disabled group and ancestor <fieldset disabled> remove handles from tab order and ignore drags", async () => {
    const fieldsetDisabled = shallowRef(false);
    const groupDisabled = shallowRef(true);
    render(
      withProps(ResizableEditor, () => ({
        nested: false,
        disabled: groupDisabled.value,
        fieldsetDisabled: fieldsetDisabled.value,
      })),
    );
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    expect(sidebarHandle().hasAttribute("tabindex")).toBe(false);
    expect(sidebarHandle().getAttribute("aria-disabled")).toBe("true");
    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Sidebar action" }));

    await pointerDrag(centerOf(sidebarHandle()), { x: 80 });
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25");

    groupDisabled.value = false;
    await nextTick();
    await waitFor(() => expect(sidebarHandle().getAttribute("tabindex")).toBe("0"));

    fieldsetDisabled.value = true;
    await nextTick();
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-disabled")).toBe("true"));
    expect(sidebarHandle().hasAttribute("tabindex")).toBe(false);
  });
});

describe("JokiResizable: pointer, hit areas, crossing handles, and touch", () => {
  test("dragging moves handle, emits drag reason and single commit, updates data-state, and keeps focus", async () => {
    const changes: string[] = [];
    const commits: { layout: number[]; reason: string }[] = [];
    const rootDrags: boolean[] = [];
    const handleDrags: boolean[] = [];
    render(ResizableEditor, {
      props: {
        nested: false,
        onLayoutChange: (_layout: number[], details: ResizableLayoutChangeDetails) => changes.push(details.reason),
        onLayoutCommit: (layout: number[], details: ResizableLayoutCommitDetails) => {
          commits.push({ layout: layout.map(Math.round), reason: details.reason });
        },
        onDraggingChange: (dragging: boolean) => rootDrags.push(dragging),
        onHandleDraggingChange: (dragging: boolean) => handleDrags.push(dragging),
      },
    });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    const beforeBtn = screen.getByRole("button", { name: "Before" });
    const initialCursor = getComputedStyle(beforeBtn).cursor;
    beforeBtn.focus();

    const start = centerOf(sidebarHandle());
    const pointerId = await pointerDrag(start, { x: Math.round(EDITOR_SPACE / 10) }, { release: false });
    const rootEl = document.querySelector<HTMLElement>(".editor-group")!;
    expect(rootEl.getAttribute("data-state")).toBe("dragging");
    expect(sidebarHandle().getAttribute("data-state")).toBe("dragging");
    expect(getComputedStyle(beforeBtn).cursor).toBe("ew-resize");
    expect(document.activeElement).toBe(beforeBtn);

    document.dispatchEvent(
      new PointerEvent("pointerup", {
        pointerId,
        pointerType: "mouse",
        button: 0,
        buttons: 0,
        isPrimary: true,
        bubbles: true,
      }),
    );
    await nextTick();

    expect(rootEl.getAttribute("data-state")).toBe("idle");
    expect(sidebarHandle().getAttribute("data-state")).toBe("idle");
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("35");
    expect(changes.every((reason) => reason === "drag")).toBe(true);
    expect(commits).toEqual([{ layout: [35, 40, 25], reason: "drag" }]);
    expect(rootDrags).toEqual([true, false]);
    expect(handleDrags).toEqual([true, false]);
    expect(getComputedStyle(beforeBtn).cursor).toBe(initialCursor);
  });

  test("dragging past half a collapsible panel's minimum collapses it, dragging back opens it, and Escape restores start", async () => {
    const commits: number[][] = [];
    render(ResizableEditor, {
      props: {
        nested: false,
        onLayoutCommit: (layout: number[]) => commits.push(layout),
      },
    });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    const start = centerOf(sidebarHandle());
    const pointerId = await pointerDrag(start, { x: -Math.round(9 * 7.94) }, { release: false });
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("16");

    document.dispatchEvent(
      new PointerEvent("pointermove", {
        pointerId,
        pointerType: "mouse",
        buttons: 1,
        isPrimary: true,
        clientX: start.x - Math.round(19 * 7.94),
        clientY: start.y,
        bubbles: true,
      }),
    );
    await frame();
    await nextTick();
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("0");

    document.dispatchEvent(
      new PointerEvent("pointermove", {
        pointerId,
        pointerType: "mouse",
        buttons: 1,
        isPrimary: true,
        clientX: start.x - Math.round(15 * 7.94),
        clientY: start.y,
        bubbles: true,
      }),
    );
    await frame();
    await nextTick();
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("15");

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await nextTick();
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25");
    expect(commits).toHaveLength(0);

    document.dispatchEvent(
      new PointerEvent("pointermove", {
        pointerId,
        pointerType: "mouse",
        buttons: 1,
        isPrimary: true,
        clientX: start.x + 120,
        clientY: start.y,
        bubbles: true,
      }),
    );
    await frame();
    document.dispatchEvent(new PointerEvent("pointerup", { pointerId, pointerType: "mouse", button: 0, isPrimary: true, bubbles: true }));
    await nextTick();
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25");
    expect(commits).toHaveLength(0);
  });

  test("Escape never commits or saves even if a layoutChange listener cancels restoration, and keyboard input is ignored during drag", async () => {
    const commits: number[][] = [];
    const backing = new Map<string, string>();
    const storage: ResizableStorage = {
      getItem: (key) => backing.get(key) ?? null,
      setItem: (key, value) => {
        backing.set(key, value);
      },
    };
    let cancelNext = false;
    render(ResizableEditor, {
      props: {
        nested: false,
        autoSaveId: "esc-guard",
        storage,
        onLayoutChange: (_layout: number[], details: ResizableLayoutChangeDetails) => {
          if (cancelNext) details.cancel();
        },
        onLayoutCommit: (layout: number[]) => commits.push(layout),
      },
    });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    sidebarHandle().focus();
    const start = centerOf(sidebarHandle());
    const pointerId = await pointerDrag(start, { x: Math.round(EDITOR_SPACE * 0.1) }, { release: false });
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("35");

    sidebarHandle().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    sidebarHandle().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await nextTick();
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("35");

    cancelNext = true;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    document.dispatchEvent(new PointerEvent("pointerup", { pointerId, pointerType: "mouse", button: 0, isPrimary: true, bubbles: true }));
    await nextTick();
    expect(commits).toHaveLength(0);
    expect(backing.size).toBe(0);
  });

  test("double-click toggles collapse, and drag stops at bounds with limit-aware hover cursor", async () => {
    render(ResizableEditor, { props: { nested: false } });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    sidebarHandle().dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));
    await nextTick();
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("0");

    sidebarHandle().dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));
    await nextTick();
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25");

    await pointerDrag(centerOf(sidebarHandle()), { x: 300 });
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("40");

    const point = centerOf(sidebarHandle());
    document.dispatchEvent(
      new PointerEvent("pointermove", {
        pointerType: "mouse",
        buttons: 0,
        clientX: point.x,
        clientY: point.y,
        bubbles: true,
      }),
    );
    await frame();
    await nextTick();
    expect(sidebarHandle().getAttribute("data-state")).toBe("hovering");
    expect(sidebarHandle().hasAttribute("data-hovering")).toBe(true);
    expect(getComputedStyle(document.body).cursor).toBe("w-resize");

    document.documentElement.dispatchEvent(new PointerEvent("pointerleave"));
    await nextTick();
    expect(sidebarHandle().getAttribute("data-state")).toBe("idle");
  });

  test("hit area grabs presses just beside handle, ignores far presses, swallows clicks under hit area, and respects overlays/scrollbars/buttons/iframes", async () => {
    render(ResizableEditor);
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    const box = sidebarHandle().getBoundingClientRect();
    const before = sizeOf(panelByLabel("Sidebar"));
    await pointerDrag({ x: box.right + 3, y: box.top + 80 }, { x: 40 });
    expect(Math.abs(sizeOf(panelByLabel("Sidebar")) - (before + 40))).toBeLessThan(2);

    const afterHitDrag = sidebarHandle().getAttribute("aria-valuenow");
    const newBox = sidebarHandle().getBoundingClientRect();
    await pointerDrag({ x: newBox.right + 12, y: newBox.top + 80 }, { x: 40 });
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe(afterHitDrag);

    const main = panelByLabel("Main");
    main.style.position = "relative";
    const edgeButton = document.createElement("button");
    edgeButton.type = "button";
    edgeButton.textContent = "Edge";
    edgeButton.style.cssText = "position:absolute;left:0;top:0;width:24px;height:200px;z-index:1";
    let clicked = 0;
    edgeButton.addEventListener("click", () => {
      clicked += 1;
    });
    main.append(edgeButton);

    const b2 = sidebarHandle().getBoundingClientRect();
    edgeButton.dispatchEvent(
      new PointerEvent("pointerdown", {
        pointerId: 50,
        pointerType: "mouse",
        button: 0,
        buttons: 1,
        isPrimary: true,
        clientX: b2.right + 2,
        clientY: b2.top + 40,
        bubbles: true,
        cancelable: true,
      }),
    );
    document.dispatchEvent(new PointerEvent("pointerup", { pointerId: 50, pointerType: "mouse", button: 0, isPrimary: true, bubbles: true }));
    edgeButton.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(clicked).toBe(0);
    edgeButton.remove();

    const beforeBtnTest = sidebarHandle().getAttribute("aria-valuenow");
    await pointerDrag(centerOf(sidebarHandle()), { x: 40 }, { button: 2 });
    await pointerDrag(centerOf(sidebarHandle()), { x: 40 }, { button: 1 });
    await pointerDrag(centerOf(sidebarHandle()), { x: 40 }, { pointerType: "touch", isPrimary: false });
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe(beforeBtnTest);

    const overlay = document.createElement("div");
    overlay.style.cssText = "position:fixed;inset:0;z-index:999";
    document.body.append(overlay);
    await pointerDrag(centerOf(sidebarHandle()), { x: 40 }, { target: overlay });
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe(beforeBtnTest);
    overlay.remove();

    const scroller = document.createElement("div");
    scroller.style.cssText = "position:absolute;left:0;top:0;width:40px;height:150px;overflow-y:scroll";
    scroller.innerHTML = '<div style="height:600px">Scrollable</div>';
    main.append(scroller);
    const scrollerRect = scroller.getBoundingClientRect();
    const scrollbarWidth = scroller.offsetWidth - scroller.clientWidth;
    if (scrollbarWidth > 0) {
      await pointerDrag(
        { x: scrollerRect.right - 2, y: scrollerRect.top + 30 },
        { x: 40 },
        { target: scroller },
      );
      expect(sidebarHandle().getAttribute("aria-valuenow")).toBe(beforeBtnTest);
    }
    scroller.remove();

    const iframe = document.createElement("iframe");
    iframe.title = "Preview frame";
    iframe.style.cssText = "width:100%;height:100%;border:0";
    panelByLabel("Code").append(iframe);
    const pointerId = await pointerDrag(centerOf(sidebarHandle()), { x: 20 }, { release: false });
    expect(getComputedStyle(iframe).pointerEvents).toBe("none");
    document.dispatchEvent(new PointerEvent("pointerup", { pointerId, pointerType: "mouse", button: 0, isPrimary: true, bubbles: true }));
    await nextTick();
    expect(getComputedStyle(iframe).pointerEvents).not.toBe("none");
  });

  test("nested crossing handles drag both axes together with move cursor", async () => {
    render(ResizableEditor);
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    const outer = sidebarHandle().getBoundingClientRect();
    const inner = terminalHandle().getBoundingClientRect();
    const sidebarBefore = sizeOf(panelByLabel("Sidebar"));
    const codeBefore = sizeOf(panelByLabel("Code"), "height");

    const start = { x: outer.left + outer.width / 2, y: inner.top + inner.height / 2 };
    const pointerId = await pointerDrag(start, { x: 30, y: 30 }, { release: false, target: sidebarHandle() });
    expect(getComputedStyle(document.body).cursor).toBe("move");
    document.dispatchEvent(new PointerEvent("pointerup", { pointerId, pointerType: "mouse", button: 0, isPrimary: true, bubbles: true }));
    await nextTick();

    expect(Math.abs(sizeOf(panelByLabel("Sidebar")) - (sidebarBefore + 30))).toBeLessThan(2);
    expect(Math.abs(sizeOf(panelByLabel("Code"), "height") - (codeBefore + 30))).toBeLessThan(2);
  });

  test("touch drag starting in the 24px coarse hit area resizes and prevents touchmove scrolling", async () => {
    render(ResizableEditor);
    await waitFor(() => expect(terminalHandle().getAttribute("aria-valuenow")).toBe("70"));

    const box = terminalHandle().getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.bottom + 9;
    const pointerId = await pointerDrag(
      { x, y },
      { y: -60 },
      { pointerType: "touch", target: panelByLabel("Terminal"), release: false },
    );

    const touchMove = new Event("touchmove", { bubbles: true, cancelable: true });
    document.dispatchEvent(touchMove);
    expect(touchMove.defaultPrevented).toBe(true);

    document.dispatchEvent(
      new PointerEvent("pointerup", { pointerId, pointerType: "touch", button: 0, isPrimary: true, bubbles: true }),
    );
    await nextTick();

    expect(Number(terminalHandle().getAttribute("aria-valuenow"))).toBeLessThan(55);
  });
});

describe("JokiResizable: controller, storage, dynamic panels, ResizeObserver, custom as, and render perf", () => {
  test("createResizableController() collapses, expands, resizes in pixels, and sets layout with imperative reason", async () => {
    const controller = createResizableController();
    const commits: { layout: number[]; reason: string }[] = [];
    render(ResizableEditor, {
      props: {
        nested: false,
        controller,
        onLayoutCommit: (layout: number[], details: ResizableLayoutCommitDetails) => {
          commits.push({ layout: layout.map(Math.round), reason: details.reason });
        },
      },
    });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    expect(controller.getLayout().map(Math.round)).toEqual([25, 50, 25]);
    expect(controller.isCollapsed("sidebar")).toBe(false);

    expect(controller.collapse("sidebar")).toBe(true);
    await nextTick();
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("0");
    expect(controller.isCollapsed("sidebar")).toBe(true);
    expect(commits.at(-1)).toEqual({ layout: [0, 75, 25], reason: "imperative" });

    expect(controller.expand("sidebar")).toBe(true);
    await nextTick();
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25");
    expect(controller.isCollapsed("sidebar")).toBe(false);

    expect(controller.resize("preview", "200px")).toBe(true);
    await nextTick();
    expect(Math.abs(sizeOf(panelByLabel("Preview")) - 200)).toBeLessThan(2);

    expect(controller.setLayout([30, 45, 25])).toBe(true);
    await nextTick();
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("30");
  });

  test("autoSaveId persists committed layouts under resizableStorageKey and restores on initial mount", async () => {
    const backing = new Map<string, string>();
    const storage: ResizableStorage = {
      getItem: (key) => backing.get(key) ?? null,
      setItem: (key, value) => {
        backing.set(key, value);
      },
    };

    const first = render(ResizableEditor, {
      props: { nested: false, autoSaveId: "workspace", storage },
    });
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    sidebarHandle().focus();
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
    await waitFor(() => expect(backing.has(resizableStorageKey("workspace"))).toBe(true));
    first.unmount();
    cleanup();

    render(ResizableEditor, {
      props: { nested: false, autoSaveId: "workspace", storage },
    });
    expect(panelByLabel("Sidebar").style.getPropertyValue("--joki-resizable-panel-size")).toBe("35%");
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("35"));
  });

  test("dynamic panel add/remove carries staying panel ratios", async () => {
    const showExtra = shallowRef(false);
    render(
      withProps(ResizableEditor, () => ({
        nested: false,
        showExtraPanel: showExtra.value,
      })),
    );
    await waitFor(() => expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25"));

    showExtra.value = true;
    await nextTick();
    await waitFor(() => expect(screen.getByRole("separator", { name: "Resize extra" })).toBeTruthy());
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("20");

    showExtra.value = false;
    await nextTick();
    await waitFor(() => expect(screen.queryByRole("separator", { name: "Resize extra" })).toBeNull());
    expect(sidebarHandle().getAttribute("aria-valuenow")).toBe("25");
  });

  test("ResizeObserver keeps pixel/rem minSize as container shrinks and keeps shares as container grows", async () => {
    const reasons: string[] = [];
    const width = shallowRef("800px");
    render(
      withProps(ResizableEditor, () => ({
        nested: false,
        width: width.value,
        onLayoutChange: (_layout: number[], details: ResizableLayoutChangeDetails) => reasons.push(details.reason),
      })),
    );
    await waitFor(() => expect(previewHandle().getAttribute("aria-valuenow")).toBe("50"));

    previewHandle().focus();
    await userEvent.keyboard("{End}");
    expect(Math.abs(sizeOf(panelByLabel("Preview")) - 120)).toBeLessThan(2);

    width.value = "600px";
    await nextTick();
    await waitFor(() => expect(reasons.at(-1)).toBe("resize"));
    expect(Math.abs(sizeOf(panelByLabel("Preview")) - 120)).toBeLessThan(2);

    const shareAt600 = sizeOf(panelByLabel("Sidebar")) / (600 - 6);
    width.value = "1000px";
    await nextTick();
    await waitFor(() => expect(Math.abs(sizeOf(panelByLabel("Sidebar")) - (1000 - 6) * shareAt600)).toBeLessThan(2));
  });

  test("ResizeObserver enforces rem minSize as container shrinks", async () => {
    const width = shallowRef("800px");
    render(
      withProps(ResizableEditor, () => ({
        nested: false,
        previewMinSize: "7.5rem",
        width: width.value,
      })),
    );
    await waitFor(() => expect(previewHandle().getAttribute("aria-valuenow")).toBe("50"));

    const remPx = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const expectedMinPx = 7.5 * remPx;

    previewHandle().focus();
    await userEvent.keyboard("{End}");
    expect(Math.abs(sizeOf(panelByLabel("Preview")) - expectedMinPx)).toBeLessThan(2);

    width.value = "500px";
    await nextTick();
    await waitFor(() => expect(Math.abs(sizeOf(panelByLabel("Preview")) - expectedMinPx)).toBeLessThan(2));
  });

  test("custom as element keeps separator role/keys, slot state updates, and drag/keys skip unaffected panels across panel counts", async () => {
    for (const panelCount of [4, 16]) {
      const counters = { panel0Slot: 0, panel1Slot: 0, lastPanelSlot: 0 };
      const view = render(ResizableRenderPerf, { props: { panelCount, counters } });

      const filesHandle = screen.getByRole("separator", { name: "Resize files" });
      await waitFor(() => expect(filesHandle.getAttribute("aria-valuenow")).toBe("30"));
      expect(filesHandle.tagName).toBe("SPAN");
      expect(document.querySelector(".panel-state")?.textContent).toBe("Open");

      const beforeSlot0 = counters.panel0Slot;
      const beforeLast = counters.lastPanelSlot;
      const beforeSlot1 = counters.panel1Slot;

      await pointerDrag(centerOf(filesHandle), { x: 48 }, { steps: 6 });

      expect(Number(filesHandle.getAttribute("aria-valuenow"))).toBeGreaterThan(34);
      expect(counters.panel1Slot).toBeGreaterThan(beforeSlot1);
      expect(counters.panel0Slot).toBe(beforeSlot0);
      expect(counters.lastPanelSlot).toBe(beforeLast);

      filesHandle.focus();
      const beforeKeyValue = Number(filesHandle.getAttribute("aria-valuenow"));
      const beforeKeySlot0 = counters.panel0Slot;
      const beforeKeySlot1 = counters.panel1Slot;
      const beforeKeyLast = counters.lastPanelSlot;
      await userEvent.keyboard("{ArrowRight}{ArrowRight}");
      expect(Number(filesHandle.getAttribute("aria-valuenow"))).toBe(beforeKeyValue + 2);
      expect(counters.panel1Slot).toBeGreaterThan(beforeKeySlot1);
      expect(counters.panel0Slot).toBe(beforeKeySlot0);
      expect(counters.lastPanelSlot).toBe(beforeKeyLast);

      await userEvent.keyboard("{Enter}");
      await waitFor(() => expect(document.querySelector(".panel-state")?.textContent).toBe("Collapsed"));

      view.unmount();
      cleanup();
    }
  });
});

describe("JokiResizable: SSR and hydration", () => {
  test("server HTML renders default sizes, omits handle tabindex for pre-hydration a11y, and hydrates without mismatches", async () => {
    const html = await renderToHtml("./fixtures/ResizableSsr.vue", {});
    const preContainer = document.body.appendChild(document.createElement("div"));
    preContainer.innerHTML = html;

    const ssrSidebar = preContainer.querySelector<HTMLElement>("#ssr-sidebar")!;
    const ssrPreview = preContainer.querySelector<HTMLElement>("#ssr-preview")!;
    const ssrCode = preContainer.querySelector<HTMLElement>("#ssr-code")!;
    const ssrHandles = [...preContainer.querySelectorAll<HTMLElement>('[role="separator"]')];

    expect(ssrHandles).toHaveLength(3);
    for (const handle of ssrHandles) {
      expect(handle.hasAttribute("tabindex")).toBe(false);
      expect(handle.hasAttribute("aria-valuenow")).toBe(false);
      expect(["horizontal", "vertical"]).toContain(handle.getAttribute("aria-orientation"));
    }

    const preSidebarWidth = sizeOf(ssrSidebar);
    const prePreviewWidth = sizeOf(ssrPreview);
    const preCodeHeight = sizeOf(ssrCode, "height");
    expect(Math.abs(preSidebarWidth - 800 * 0.25)).toBeLessThan(3);
    expect(Math.abs(prePreviewWidth - 800 * 0.25)).toBeLessThan(3);
    expect(Math.abs(preCodeHeight - 300 * 0.7)).toBeLessThan(3);
    preContainer.remove();

    const { container } = await hydrate(ResizableSsr, { html });
    const handle = within(container).getByRole("separator", { name: "Resize sidebar" });
    await waitFor(() => expect(handle.getAttribute("tabindex")).toBe("0"));
    expect(handle.getAttribute("aria-valuenow")).toBe("25");
    expect(handle.getAttribute("aria-controls")).toBe("ssr-sidebar");

    const postSidebarWidth = sizeOf(container.querySelector<HTMLElement>("#ssr-sidebar")!);
    expect(Math.abs(postSidebarWidth - preSidebarWidth)).toBeLessThan(4);

    handle.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(handle.getAttribute("aria-valuenow")).toBe("26");
  });
});
