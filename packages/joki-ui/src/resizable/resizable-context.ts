// Family context, public types, and external controller for JokiResizable.
//
// API surface follows ui-sdk's resizable primitive (https://github.com/vercel-labs/ui,
// packages/core/src/components/resizable/resizable.ts, at commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). joki-ui's code is
// its own, written for Vue Vapor.

import { markRaw, shallowRef, toRaw, type InjectionKey, type ShallowRef } from "vue";
import type { PanelSizes, ResizableSize } from "./resizable-layout.js";

export type ResizableOrientation = "horizontal" | "vertical";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type ResizableLayoutChangeReason = "drag" | "step-key" | "collapse" | "resize" | "imperative" | (string & {});

export interface ResizableLayoutChangeDetails {
  readonly reason: ResizableLayoutChangeReason;
  readonly event?: Event | undefined;
  readonly canceled: boolean;
  cancel(): void;
}

export interface ResizableLayoutCommitDetails {
  readonly reason: ResizableLayoutChangeReason;
  readonly event?: Event | undefined;
}

export interface ResizableChangeOptions {
  readonly reason?: ResizableLayoutChangeReason | undefined;
  readonly event?: Event | undefined;
}

export interface ResizableState {
  readonly orientation: ResizableOrientation;
  readonly disabled: boolean;
  readonly dragging: boolean;
  readonly layout: readonly number[];
}

export interface ResizablePanelState {
  readonly orientation: ResizableOrientation;
  readonly size: number;
  readonly collapsed: boolean;
  readonly collapsible: boolean;
}

export interface ResizableHandleState {
  readonly orientation: ResizableOrientation;
  readonly disabled: boolean;
  readonly dragging: boolean;
  readonly hovering: boolean;
}

export interface HandleValue {
  readonly panel: string;
  readonly now: number;
  readonly min: number;
  readonly max: number;
  readonly disabled: boolean;
}

export interface ResizablePublicApi {
  readonly getLayout: () => number[];
  readonly setLayout: (layout: readonly number[], options?: ResizableChangeOptions) => boolean;
  readonly collapse: (panel: string | number, options?: ResizableChangeOptions) => boolean;
  readonly expand: (panel: string | number, options?: ResizableChangeOptions) => boolean;
  readonly resize: (panel: string | number, size: ResizableSize, options?: ResizableChangeOptions) => boolean;
  readonly isCollapsed: (panel: string | number) => boolean;
}

export interface ResizablePanelEntry {
  readonly key: string;
  readonly el: () => HTMLElement | null;
  readonly sizes: () => PanelSizes;
  readonly syncDom: (size: number) => void;
  readonly onCollapse: (size: number) => void;
  readonly onExpand: (size: number) => void;
}

export interface ResizableHandleEntry {
  readonly key: string;
  readonly el: () => HTMLElement | null;
  readonly disabled: () => boolean;
  readonly onDraggingChange: (dragging: boolean) => void;
}

export type ResizablePanelCollapseState = "expanded" | "collapsed" | "collapsed-zero";

export interface ResizableFamily extends ResizablePublicApi {
  readonly orientation: () => ResizableOrientation;
  readonly disabled: () => boolean;
  readonly dragging: () => boolean;
  readonly layout: () => readonly number[];
  readonly bindRoot: (el: HTMLElement) => () => void;
  readonly registerPanel: (entry: ResizablePanelEntry) => () => void;
  readonly notifyPanelSizesChange: () => void;
  readonly panelSize: (key: string) => number;
  readonly panelCollapseState: (key: string) => ResizablePanelCollapseState;
  readonly registerHandle: (entry: ResizableHandleEntry) => () => void;
  readonly notifyHandleDisabledChange: (key: string) => void;
  readonly handleValue: (key: string) => HandleValue | null;
  readonly handleDragging: (key: string) => boolean;
  readonly handleHovering: (key: string) => boolean;
  readonly onHandleKeydown: (event: KeyboardEvent, key: string, el: HTMLElement) => void;
  readonly onHandleKeyup: (event: KeyboardEvent) => void;
  readonly onHandleFocusout: () => void;
  readonly onHandleDblclick: (event: MouseEvent, key: string) => void;
}

export const RESIZABLE: InjectionKey<ResizableFamily> = Symbol("joki-resizable");

declare const RESIZABLE_CONTROLLER_BRAND: unique symbol;

export interface ResizableController extends ResizablePublicApi {
  readonly [RESIZABLE_CONTROLLER_BRAND]: true;
}

const resizableControllers = new WeakMap<ResizableController, ShallowRef<ResizableFamily | null>>();

export function attachResizableController(
  controller: ResizableController,
  family: ResizableFamily,
): () => void {
  const slot = resizableControllers.get(toRaw(controller));
  if (slot === undefined) return () => {};
  slot.value = family;
  return () => {
    if (slot.value === family) {
      slot.value = null;
    }
  };
}

export function createResizableController(): ResizableController {
  const family = shallowRef<ResizableFamily | null>(null);
  const raw: ResizablePublicApi = {
    getLayout: () => family.value?.getLayout() ?? [],
    setLayout: (layout, options) => family.value?.setLayout(layout, options) ?? false,
    collapse: (panel, options) => family.value?.collapse(panel, options) ?? false,
    expand: (panel, options) => family.value?.expand(panel, options) ?? false,
    resize: (panel, size, options) => family.value?.resize(panel, size, options) ?? false,
    isCollapsed: (panel) => family.value?.isCollapsed(panel) ?? false,
  };
  const controller = markRaw(raw) as ResizableController;
  resizableControllers.set(controller, family);
  return controller;
}
