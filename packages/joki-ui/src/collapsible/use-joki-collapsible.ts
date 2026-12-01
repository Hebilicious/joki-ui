import { computed, onBeforeUnmount, onMounted, watch, type Ref, type ShallowRef } from "vue";

export interface JokiCollapsibleOptions {
  readonly open: Ref<boolean>;
  readonly disabled: () => boolean;
  readonly details: Readonly<ShallowRef<HTMLDetailsElement | null>>;
  readonly panel: Readonly<ShallowRef<HTMLElement | null>>;
}

/** The custom property, on the `<details>`, that holds the panel's height for an open and close animation. */
export const PANEL_HEIGHT = "--joki-panel-height";

/**
 * A disclosure on the browser's own `<details>` and `<summary>`. The browser opens and closes it, before hydration
 * too, and opens it when find in page or a link's fragment reaches text inside; the `toggle` event reports each
 * change to `open`, and the root's `open` binding writes a change to `open` back to the element.
 *
 * The server writes `open`, so the HTML shows open before any script runs. A page may open or close the `<details>`
 * before hydration, which keeps the element as it is: a property in a `v-bind` object is not written while hydrating,
 * and the root's `data-allow-mismatch="attribute"` tells Vue the difference is expected. On mount, the element's own
 * state then wins over `open`.
 */
export function useJokiCollapsible(options: JokiCollapsibleOptions) {
  const { open, details, panel } = options;
  const state = computed(() => (open.value ? "open" : "closed"));
  const disabledAttribute = () => (options.disabled() ? "" : undefined);

  /** Writes the panel's height, measured even while closed, where the `<details>` and its content inherit it. */
  function measure(): void {
    const element = panel.value;
    if (element === null || details.value === null) return;
    details.value.style.setProperty(PANEL_HEIGHT, `${element.getBoundingClientRect().height}px`);
  }

  onMounted(() => {
    const element = details.value;
    if (element !== null && element.open !== open.value) open.value = element.open;
  });

  // The height follows the panel: measured once it mounts, and again when its content grows or shrinks.
  let resizes: ResizeObserver | undefined;
  watch(
    panel,
    (element) => {
      resizes?.disconnect();
      resizes = undefined;
      if (element === null) return;
      measure();
      resizes = new ResizeObserver(measure);
      resizes.observe(element);
    },
    { flush: "sync" },
  );
  onBeforeUnmount(() => resizes?.disconnect());

  const root = computed(() => ({
    open: open.value,
    "data-state": state.value,
    "data-disabled": disabledAttribute(),
    onToggle: (event: Event) => {
      if (event.target instanceof HTMLDetailsElement) open.value = event.target.open;
    },
  }));

  const trigger = computed(() => ({
    "aria-disabled": options.disabled() ? ("true" as const) : undefined,
    "data-state": state.value,
    "data-disabled": disabledAttribute(),
    onClick: (event: MouseEvent) => {
      // A click, or Enter or Space, on a disabled summary would still toggle its `<details>`; it stays focusable.
      if (options.disabled()) {
        event.preventDefault();
        return;
      }
      // Before the browser toggles it, so a transition starts towards the panel's current height.
      measure();
    },
  }));

  const panelBindings = computed(() => ({ "data-state": state.value }));

  return {
    get root() {
      return root.value;
    },
    get trigger() {
      return trigger.value;
    },
    get panel() {
      return panelBindings.value;
    },
  };
}
