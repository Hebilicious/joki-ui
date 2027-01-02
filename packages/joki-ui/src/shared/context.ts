import {
  inject,
  onBeforeUnmount,
  provide,
  shallowRef,
  useId,
  watch,
  type InjectionKey,
  type Ref,
  type ShallowRef,
} from "vue";

export interface PartElements {
  readonly triggerId: string;
  readonly panelId: string;
  readonly setPanelId: (id: string | undefined) => void;
  readonly trigger: () => HTMLElement | null;
  readonly panel: ShallowRef<HTMLElement | null>;
  readonly present: ShallowRef<boolean>;
}

export function partElements(customTriggerId?: string, customPanelId?: string): PartElements {
  const id = useId();
  const triggerId = customTriggerId ?? `joki-trigger-${id}`;
  const fallbackPanelId = customPanelId ?? `joki-panel-${id}`;
  const adoptedPanelId = shallowRef<string | undefined>(undefined);
  return {
    triggerId,
    get panelId() {
      return adoptedPanelId.value ?? fallbackPanelId;
    },
    setPanelId(next) {
      adoptedPanelId.value = next;
    },
    trigger: () => (typeof document === "undefined" ? null : document.getElementById(triggerId)),
    panel: shallowRef(null),
    present: shallowRef(false),
  };
}

export function provideFamily<T>(key: InjectionKey<T>, value: T): T {
  provide(key, value);
  return value;
}

export function useFamily<T>(key: InjectionKey<T>, part: string, root: string): T {
  const family = inject(key, null);
  if (family === null) throw new Error(`<${part}> must be used inside <${root}>`);
  return family;
}

export function adoptPanelId(elements: PartElements, attrs: Record<string, unknown>): void {
  watch(
    () => (typeof attrs.id === "string" && attrs.id.length > 0 ? attrs.id : undefined),
    (id) => {
      elements.setPanelId(id);
    },
    { immediate: true, flush: "sync" },
  );
  onBeforeUnmount(() => {
    elements.setPanelId(undefined);
  });
}

export function bindPanel(
  elements: PartElements,
  panel: Readonly<ShallowRef<HTMLElement | null>>,
  attrs: Record<string, unknown>,
): void {
  adoptPanelId(elements, attrs);
  watch(
    panel,
    (element) => {
      elements.panel.value = element;
    },
    { immediate: true, flush: "sync" },
  );
  onBeforeUnmount(() => {
    elements.panel.value = null;
  });
}

export function bindPresence(elements: PartElements, present: Readonly<Ref<boolean>>): void {
  watch(
    present,
    (value) => {
      elements.present.value = value;
    },
    { immediate: true, flush: "sync" },
  );
  onBeforeUnmount(() => {
    elements.present.value = false;
  });
}
