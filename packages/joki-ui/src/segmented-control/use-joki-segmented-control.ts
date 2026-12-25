/* Segmented control: a radio group styled as buttons with a moving indicator that tracks the
   checked item via `--joki-indicator-*` CSS custom properties.

   Follows the design of ui-sdk's segmented control (https://github.com/vercel-labs/ui,
   packages/core/src/components/segmented-control/segmented-control.ts, commit c4d98a8). ui-sdk
   is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { useJokiRadioGroup, type JokiRadioGroupOptions, type JokiRadioOptions } from "../radio/use-joki-radio-group.js";
import type { SegmentedControlOrientation } from "./indicator-layout.js";

export interface JokiSegmentedControlOptions extends JokiRadioGroupOptions {
  readonly orientation: () => SegmentedControlOrientation;
}

export function useJokiSegmentedControl(options: JokiSegmentedControlOptions) {
  const group = useJokiRadioGroup(options);

  return {
    rootEl: options.root,
    orientation: options.orientation,
    value: group.value,
    initial: group.initial,
    disabled: group.disabled,
    focus: group.focus,
    controlOf: group.controlOf,
    registerRadio: group.registerRadio,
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
