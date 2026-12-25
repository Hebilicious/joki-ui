/* Segmented control: a radio group styled as buttons with a moving indicator that tracks the
   checked item via `--joki-indicator-*` CSS custom properties.

   Follows the design of ui-sdk's segmented control (https://github.com/vercel-labs/ui,
   packages/core/src/components/segmented-control/segmented-control.ts, commit c4d98a8). ui-sdk
   is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { onScopeDispose, shallowRef, type ShallowRef } from "vue";
import { useJokiRadioGroup, type JokiRadioGroupOptions, type JokiRadioOptions } from "../radio/use-joki-radio-group.js";
import type { SegmentedControlOrientation } from "./indicator-layout.js";

export interface JokiSegmentedControlOptions extends JokiRadioGroupOptions {
  readonly orientation: () => SegmentedControlOrientation;
}

interface RegisteredItem {
  readonly value: () => string;
  readonly control: Readonly<ShallowRef<HTMLElement | null>>;
}

export function useJokiSegmentedControl(options: JokiSegmentedControlOptions) {
  const group = useJokiRadioGroup(options);
  const items = shallowRef<readonly RegisteredItem[]>([]);

  return {
    rootEl: options.root,
    orientation: options.orientation,
    value: group.value,
    initial: group.initial,
    disabled: group.disabled,
    focus: group.focus,
    controlOf(itemValue: string): HTMLElement | null {
      return items.value.find((entry) => entry.value() === itemValue)?.control.value ?? null;
    },
    registerItem(item: JokiRadioOptions): void {
      group.registerRadio(item);
      const entry: RegisteredItem = { value: item.value, control: item.control };
      items.value = [...items.value, entry];
      onScopeDispose(() => {
        items.value = items.value.filter((other) => other !== entry);
      });
    },
    get root() {
      const orientation = options.orientation();
      return {
        ...group.root,
        "aria-orientation": orientation,
        "data-orientation": orientation,
      };
    },
    item: (item: JokiRadioOptions) => group.radio(item),
    input: (item: JokiRadioOptions) => group.input(item),
  };
}

export type JokiSegmentedControl = ReturnType<typeof useJokiSegmentedControl>;
