import type { InjectionKey, Ref, ShallowRef } from "vue";
import type { ToastData, ToastDismissReason, ToastItem, ToastPauseReason } from "./toaster.js";

export interface ToastRegionContext {
  readonly items: Readonly<Ref<readonly ToastItem[]>>;
  readonly expanded: Readonly<Ref<boolean>>;
  readonly registerToastElement: (toastId: string, element: HTMLElement | null) => void;
  readonly registerPartElement: (toastId: string, part: "title" | "description", element: HTMLElement | null) => void;
  readonly completeExit: (toastId: string) => void;
  readonly close: (toastId: string, reason: ToastDismissReason, event?: Event) => boolean;
  readonly startSwipe: (toastId: string, element: HTMLElement, event: PointerEvent) => void;
  readonly hold: (token: string, toastId: string) => void;
  readonly release: (token: string) => void;
  readonly focus: () => boolean;
  readonly pause: (reason: ToastPauseReason) => void;
  readonly resume: (reason: ToastPauseReason) => void;
}

export interface ToastItemContext {
  readonly item: () => ToastItem;
  readonly toast: () => ToastData;
  readonly titleId: string;
  readonly descriptionId: string;
  readonly hasTitle: ShallowRef<boolean>;
  readonly hasDescription: ShallowRef<boolean>;
}

export const TOAST_REGION: InjectionKey<ToastRegionContext> = Symbol("JokiToastRegion");
export const TOAST_ITEM: InjectionKey<ToastItemContext> = Symbol("JokiToastItem");
