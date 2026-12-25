import type { InjectionKey, ShallowRef } from "vue";

export type TimelineOrientation = "horizontal" | "vertical";
export type TimelineStatus = "complete" | "current" | "upcoming";

export const TIMELINE_COUNT_VAR = "--joki-timeline-count";
export const TIMELINE_INDEX_VAR = "--joki-timeline-index";

export interface RegisteredTimelineItem {
  readonly key: string;
  readonly value: () => string | undefined;
  readonly status: () => TimelineStatus | undefined;
  readonly element: Readonly<ShallowRef<HTMLElement | null>>;
}

export interface TimelineFamily {
  readonly orientation: () => TimelineOrientation;
  readonly feed: () => boolean;
  readonly register: (item: RegisteredTimelineItem) => void;
  readonly isTabStop: (key: string) => boolean;
  readonly isFirst: (key: string) => boolean;
  readonly isLast: (key: string) => boolean;
  readonly positionOf: (key: string) => number | undefined;
  readonly size: () => number;
  readonly remember: (key: string) => void;
  readonly keydown: (event: KeyboardEvent, el: HTMLElement | null) => void;
}

export interface TimelineItemContext {
  readonly titleId: string;
  readonly timeId: string;
  readonly descriptionId: string;
  readonly status: () => TimelineStatus | undefined;
  readonly orientation: () => TimelineOrientation;
  readonly registerTitle: () => () => void;
  readonly registerTime: () => () => void;
  readonly registerDescription: () => () => void;
}

export const TIMELINE: InjectionKey<TimelineFamily> = Symbol("joki-timeline");
export const TIMELINE_ITEM: InjectionKey<TimelineItemContext> = Symbol("joki-timeline-item");
