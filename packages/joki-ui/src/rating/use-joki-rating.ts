/* Star rating composable: radiogroup of whole or fractional star steps, XState-owned pointer hover
   preview, RTL-aware arrow/Home/End navigation, deselectable toggle, read-only img presentation,
   and hidden native inputs for form submission, constraint validation, and reset.

   Behavioral design follows ui-sdk's rating and radio primitives (https://github.com/vercel-labs/ui,
   packages/core/src/components/rating/rating.ts and packages/core/src/components/radio/, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed under
   the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

import { computed, onMounted, onScopeDispose, shallowRef, watch, type ShallowRef } from "vue";
import { createActor } from "xstate";
import {
  HIDDEN_INPUT_STYLE,
  dispatchNativeChange,
  submitImplicitly,
  watchFieldsetDisabled,
  watchFormReset,
  type FormResetWatcher,
} from "../shared/form.js";
import { isInputMethodKeydown } from "../shared/input-method.js";
import { createRovingFocus } from "../shared/roving-focus.js";
import {
  normalizeMax,
  ratingItemValues,
  type RatingChangeOptions,
  type RatingFamily,
  type RatingItemFillState,
  type RatingItemState,
  type RatingValueChangeDetails,
  type RatingValueChangeReason,
  type RegisteredRatingRadio,
} from "./rating-context.js";
import { isRatingPreviewing, normalizeScore, ratingMachine } from "./rating-machine.js";

export interface JokiRatingOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly modelValue: () => number | null | undefined;
  readonly defaultValue: () => number | null | undefined;
  readonly onUpdate: (value: number | null) => void;
  readonly onValueChange: (value: number | null, details: RatingValueChangeDetails) => void;
  readonly onValidityChange?: (() => void) | undefined;
  readonly max: () => number;
  readonly step: () => number;
  readonly deselectable: () => boolean;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly form: () => string | undefined;
  readonly loop: () => boolean;
  readonly getValueLabel: () => ((value: number, max: number) => string) | undefined;
}

const defaultLabel = (value: number): string => (value === 1 ? "1 star" : `${value} stars`);

function parseScoreAttr(raw: string | undefined): number | null {
  if (raw === undefined || raw === "") return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export function useJokiRating(options: JokiRatingOptions) {
  let disposed = false;
  const formDisabled = shallowRef(false);
  const radios = shallowRef<readonly RegisteredRatingRadio[]>([]);

  const initialControlled = options.modelValue();
  const initialValue =
    initialControlled !== undefined
      ? normalizeScore(initialControlled)
      : normalizeScore(options.defaultValue());
  const initialDefault =
    options.defaultValue() !== undefined ? normalizeScore(options.defaultValue()) : initialValue;

  const actor = createActor(ratingMachine, {
    input: {
      initialValue,
      initialDefault,
      disabled: options.disabled(),
      readonly: options.readonly(),
    },
  });
  actor.start();
  const snapshot = shallowRef(actor.getSnapshot());
  const subscription = actor.subscribe((next) => {
    snapshot.value = next;
  });

  onScopeDispose(() => {
    disposed = true;
    subscription.unsubscribe();
    actor.stop();
  });

  let resetWatcher: FormResetWatcher | undefined;

  const groupDisabled = computed(() => options.disabled() || formDisabled.value);
  const isReadonly = computed(() => options.readonly());
  const maxStars = computed(() => normalizeMax(options.max()));
  const items = computed<readonly number[]>(() =>
    Array.from({ length: maxStars.value }, (_, index) => index + 1),
  );
  const allScores = computed<readonly number[]>(() => {
    const step = options.step();
    const scores: number[] = [];
    for (let index = 1; index <= maxStars.value; index++) {
      scores.push(...ratingItemValues(index, step));
    }
    return scores;
  });

  watch(options.defaultValue, (next) => {
    if (next !== undefined) {
      actor.send({ type: "SYNC_INITIAL", value: normalizeScore(next) });
    }
  });

  watch(
    options.modelValue,
    (next) => {
      resetWatcher?.invalidate();
      actor.send({ type: "SYNC_VALUE", value: normalizeScore(next) });
    },
    { flush: "sync" },
  );

  watch(
    [groupDisabled, isReadonly],
    ([disabled, readonly]) => {
      actor.send({ type: "SYNC_MODES", disabled, readonly });
    },
    { flush: "sync" },
  );

  const value = computed<number | null>(() => {
    const controlled = options.modelValue();
    return controlled !== undefined ? normalizeScore(controlled) : snapshot.value.context.value;
  });

  const highlighted = computed<number | null>(() => snapshot.value.context.highlighted);
  const previewing = computed(() => isRatingPreviewing(snapshot.value));
  const hasCheckedRadio = computed(() => value.value !== null && allScores.value.includes(value.value));

  const tabStop = computed<number | null>(() => {
    if (groupDisabled.value || isReadonly.value) return null;
    const scores = allScores.value;
    if (scores.length === 0) return null;
    const current = value.value;
    if (current !== null && scores.includes(current)) return current;
    return scores[0] ?? null;
  });

  const labelOf = (score: number): string => (options.getValueLabel() ?? defaultLabel)(score, maxStars.value);

  const findRadio = (score: number): RegisteredRatingRadio | undefined =>
    radios.value.find((entry) => entry.score() === score);

  function radioOf(target: EventTarget | null): HTMLElement | undefined {
    const radio = target instanceof Element ? target.closest<HTMLElement>('[role="radio"]') : null;
    const root = options.root.value;
    if (radio === null || root === null) return undefined;
    return radio.closest('[role="radiogroup"]') === root ? radio : undefined;
  }

  function groupItems(): HTMLElement[] {
    const root = options.root.value;
    if (root === null) return [];
    return [...root.querySelectorAll<HTMLElement>('[role="radio"]')].filter(
      (el) => el.closest('[role="radiogroup"]') === root,
    );
  }

  const roving = createRovingFocus({
    items: groupItems,
    orientation: () => "both",
    loop: options.loop,
  });

  function formElement(): HTMLFormElement | null {
    for (const entry of radios.value) {
      const form = entry.input.value?.form;
      if (form) return form;
    }
    return options.root.value?.closest("form") ?? null;
  }

  function syncInputs(): void {
    const current = value.value;
    for (const entry of radios.value) {
      const input = entry.input.value;
      if (input !== null) {
        const shouldBeChecked = current === entry.score();
        if (input.checked !== shouldBeChecked) input.checked = shouldBeChecked;
      }
    }
  }

  function commit(
    next: number | null,
    reason: RatingValueChangeReason,
    event?: Event | undefined,
  ): boolean {
    if (reason !== "reset" && (groupDisabled.value || isReadonly.value)) return false;
    if (next !== null && !Number.isFinite(next)) return false;

    const previous = value.value;
    if (previous === next) {
      syncInputs();
      return false;
    }

    let canceled = false;
    const details: RatingValueChangeDetails = {
      reason,
      event,
      cancel() {
        canceled = true;
      },
      get canceled() {
        return canceled;
      },
    };
    options.onValueChange(next, details);
    if (canceled) return false;

    if (reason !== "reset") resetWatcher?.invalidate();

    const clearPreview = reason === "list-navigation" || reason === "reset" || next === null;
    if (options.modelValue() === undefined) {
      if (reason === "reset") {
        actor.send({ type: "RESET" });
      } else {
        actor.send({ type: "COMMIT_VALUE", value: next, clearPreview });
      }
    } else if (clearPreview) {
      actor.send({ type: "POINTER_LEAVE" });
    }

    options.onUpdate(next);
    options.onValidityChange?.();

    if (reason !== "reset") {
      const fallbackScore = next ?? previous;
      dispatchNativeChange(
        () =>
          (fallbackScore !== null ? findRadio(fallbackScore)?.input.value : undefined) ??
          radios.value[0]?.input.value,
        () => !disposed && value.value === next,
      );
    }

    return true;
  }

  function setValue(next: number | null, changeOptions?: RatingChangeOptions): boolean {
    return commit(next, changeOptions?.reason ?? "imperative", changeOptions?.event);
  }

  function press(score: number, event?: Event): void {
    if (groupDisabled.value || isReadonly.value) return;
    const next = score === value.value && options.deselectable() ? null : score;
    commit(next, "item-press", event);
  }

  function reset(): void {
    const target = snapshot.value.context.initial;
    commit(target, "reset");
    syncInputs();
  }

  function focus(): void {
    if (groupDisabled.value || isReadonly.value) return;
    const stop = tabStop.value;
    const target = (stop !== null ? findRadio(stop)?.control.value : undefined) ?? roving.enabled()[0];
    target?.focus();
  }

  function handleKeydown(event: KeyboardEvent, currentScore: number): void {
    if (event.defaultPrevented || isInputMethodKeydown(event)) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (groupDisabled.value || isReadonly.value) return;

    if (event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat) submitImplicitly(formElement());
      return;
    }

    const from = findRadio(currentScore)?.control.value ?? radioOf(event.target);
    if (from === undefined) return;
    if (!roving.keydown(event, from)) return;

    const nextEl = radioOf(document.activeElement);
    const nextScore = parseScoreAttr(nextEl?.dataset.value);
    if (nextScore !== null && (nextEl !== from || nextScore !== value.value)) {
      commit(nextScore, "list-navigation", event);
    }
  }

  function itemState(index: number): RatingItemState {
    const shown = highlighted.value ?? value.value ?? 0;
    const fill = Math.min(1, Math.max(0, Number((shown - (index - 1)).toFixed(4))));
    const state: RatingItemFillState = fill === 1 ? "filled" : fill > 0 ? "partial" : "empty";
    const current = value.value;
    const preview = highlighted.value;
    return {
      index,
      fill,
      state,
      checked: current !== null && Math.ceil(current) === index,
      highlighted: preview !== null && index <= Math.ceil(preview),
      disabled: groupDisabled.value,
      readonly: isReadonly.value,
    };
  }

  onMounted(() => {
    const root = options.root.value;
    const cleanups: (() => void)[] = [];
    if (root !== null) {
      cleanups.push(
        watchFieldsetDisabled(root, (disabled) => {
          formDisabled.value = disabled;
        }),
      );
      resetWatcher = watchFormReset(root, formElement, reset);
      cleanups.push(() => {
        resetWatcher?.stop();
        resetWatcher = undefined;
      });
    }
    onScopeDispose(() => {
      for (const cleanup of cleanups) cleanup();
    });
  });

  const rootAttrs = computed<Record<string, unknown>>(() => {
    const disabled = groupDisabled.value;
    const readonly = isReadonly.value;
    const required = options.required();
    if (readonly) {
      return {
        role: "img",
        "aria-label": labelOf(value.value ?? 0),
        "data-state": "idle",
        "data-readonly": "",
        "data-disabled": disabled ? "" : undefined,
        "data-required": required ? "" : undefined,
      };
    }
    return {
      role: "radiogroup",
      "aria-disabled": disabled ? "true" : undefined,
      "aria-required": required ? "true" : undefined,
      "data-state": previewing.value ? "previewing" : "idle",
      "data-disabled": disabled ? "" : undefined,
      "data-required": required ? "" : undefined,
      onClick: (event: MouseEvent) => {
        if (event.target === options.root.value) focus();
      },
      onPointermove: (event: PointerEvent) => {
        if (event.pointerType === "touch" || disabled || readonly) return;
        const radio = radioOf(event.target);
        const score = parseScoreAttr(radio?.dataset.value);
        if (score !== null) {
          actor.send({ type: "POINTER_PREVIEW", score });
        }
      },
      onPointerleave: () => {
        actor.send({ type: "POINTER_LEAVE" });
      },
    };
  });

  const family: RatingFamily = {
    getValue: () => value.value,
    setValue,
    focus,
    value: () => value.value,
    initial: () => snapshot.value.context.initial,
    highlighted: () => highlighted.value,
    max: () => maxStars.value,
    step: () => options.step(),
    items: () => items.value,
    disabled: () => groupDisabled.value,
    readonly: () => isReadonly.value,
    required: () => options.required(),
    itemValues: (index: number) => ratingItemValues(index, options.step()),
    itemState,
    itemAttrs(index: number) {
      const state = itemState(index);
      return {
        "data-state": state.state,
        "data-highlighted": state.highlighted ? "" : undefined,
        "data-disabled": state.disabled ? "" : undefined,
        "data-readonly": state.readonly ? "" : undefined,
        style: {
          position: "relative",
          "--joki-rating-fill": String(state.fill),
        },
      };
    },
    radioAttrs(score: number, partIndex: number, parts: number) {
      const checked = value.value === score;
      const disabled = groupDisabled.value;
      const readonly = isReadonly.value;
      const required = options.required();
      return {
        type: "button",
        role: "radio",
        "aria-label": labelOf(score),
        "aria-checked": checked ? "true" : "false",
        "aria-disabled": disabled ? "true" : undefined,
        "aria-hidden": readonly ? "true" : undefined,
        disabled: disabled || undefined,
        tabindex: readonly ? -1 : disabled ? undefined : tabStop.value === score ? 0 : -1,
        "data-state": checked ? "checked" : "unchecked",
        "data-disabled": disabled ? "" : undefined,
        "data-readonly": readonly ? "" : undefined,
        "data-required": required ? "" : undefined,
        "data-value": String(score),
        style: `position:absolute;inset-block:0;inset-inline-start:${(partIndex / parts) * 100}%;width:${100 / parts}%;margin:0;padding:0;border:0;background:none`,
        onMousedown: (event: MouseEvent) => {
          if (disabled || readonly) event.preventDefault();
        },
        onClick: (event: MouseEvent) => {
          event.preventDefault();
          press(score, event);
        },
        onKeydown: (event: KeyboardEvent) => handleKeydown(event, score),
      };
    },
    inputAttrs(score: number) {
      const disabled = groupDisabled.value;
      const isInitial = snapshot.value.context.initial === score;
      const name = options.name();
      const unnamedRequired = name === undefined && options.required();
      const required = options.required() && (name !== undefined || !hasCheckedRadio.value);
      return {
        type: unnamedRequired ? "checkbox" : "radio",
        name,
        value: String(score),
        form: options.form(),
        checked: isInitial || undefined,
        required: required || undefined,
        disabled: disabled || undefined,
        "aria-hidden": "true" as const,
        tabindex: -1,
        style: HIDDEN_INPUT_STYLE,
        onFocus: () => focus(),
      };
    },
    registerRadio(radio: RegisteredRatingRadio) {
      radios.value = [...radios.value, radio];
      onScopeDispose(() => {
        radios.value = radios.value.filter((entry) => entry !== radio);
      });
    },
  };

  return {
    rootAttrs,
    family,
  };
}
