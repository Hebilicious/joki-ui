import {
  computed,
  getCurrentScope,
  nextTick,
  onScopeDispose,
  shallowRef,
  watch,
  type ComputedRef,
  type WritableComputedRef,
} from "vue";

export interface Reconciler {
  schedule(fn: () => void): void;
  cancel(): void;
}

export function createReconciler(): Reconciler {
  let token = 0;
  let disposed = false;

  if (getCurrentScope() !== undefined) {
    onScopeDispose(() => {
      disposed = true;
      token += 1;
    });
  }

  return {
    schedule(fn: () => void): void {
      if (disposed) return;
      const current = ++token;
      void nextTick(() => {
        if (disposed || current !== token) return;
        fn();
      });
    },
    cancel(): void {
      token += 1;
    },
  };
}

export interface CancelableChangeDetails {
  readonly canceled: boolean;
  cancel(): void;
}

export function createCancelableDetails(): CancelableChangeDetails {
  let isCanceled = false;
  return {
    cancel() {
      isCanceled = true;
    },
    get canceled() {
      return isCanceled;
    },
  };
}

export interface ControllableOptions<T> {
  readonly value: () => T | undefined;
  readonly defaultValue: () => T;
  readonly onUpdate: (next: T) => void;
  readonly onBeforeChange?: ((next: T, details: CancelableChangeDetails) => void) | undefined;
  readonly equals?: ((a: T, b: T) => boolean) | undefined;
}

export interface ControllableState<T> {
  readonly value: ComputedRef<T>;
  readonly isControlled: () => boolean;
  set(next: T): boolean;
  readonly model: WritableComputedRef<T>;
}

export function useControllable<T>(options: ControllableOptions<T>): ControllableState<T> {
  const equals = options.equals ?? Object.is;
  const local = shallowRef<T>(options.defaultValue());

  watch(
    options.value,
    (next, previous) => {
      if (next === undefined && previous !== undefined) {
        local.value = options.defaultValue();
      }
    },
    { flush: "sync" },
  );

  const isControlled = (): boolean => options.value() !== undefined;
  const read = (): T => {
    const owned = options.value();
    return owned !== undefined ? owned : local.value;
  };

  function set(next: T): boolean {
    if (equals(next, read())) return false;
    if (options.onBeforeChange !== undefined) {
      const details = createCancelableDetails();
      options.onBeforeChange(next, details);
      if (details.canceled) return false;
    }
    if (!isControlled()) local.value = next;
    options.onUpdate(next);
    return true;
  }

  const model = computed<T>({
    get: read,
    set: (next) => {
      set(next);
    },
  });

  return {
    value: model,
    isControlled,
    set,
    model,
  };
}
