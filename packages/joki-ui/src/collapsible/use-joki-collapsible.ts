import { computed, onBeforeUnmount, onMounted, watch, type Ref, type ShallowRef } from "vue";
import { createReconciler } from "../shared/controllable.js";

export interface JokiCollapsibleOptions {
  readonly open: Ref<boolean>;
  readonly isControlled?: () => boolean;
  readonly disabled: () => boolean;
  readonly details: Readonly<ShallowRef<HTMLDetailsElement | null>>;
  readonly panel: Readonly<ShallowRef<HTMLElement | null>>;
}

/** The custom property, on the `<details>`, that holds the panel's height for an open and close animation. */
export const PANEL_HEIGHT = "--joki-collapsible-panel-height";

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
  const reconciler = createReconciler();
  const state = computed(() => (open.value ? "open" : "closed"));
  const disabledAttribute = () => (options.disabled() ? "" : undefined);

  function reconcileDetails(): void {
    const element = details.value;
    if (element !== null && element.open !== open.value) {
      element.open = open.value;
    }
  }

  /**
   * Writes the panel's height, where the `<details>` and its content inherit it, from a ResizeObserver entry: the
   * observer reports it after the browser's own layout, so nothing here forces one.
   */
  function writeHeight(entries: readonly ResizeObserverEntry[]): void {
    const size = entries[entries.length - 1]?.borderBoxSize[0];
    if (size === undefined || details.value === null) return;
    details.value.style.setProperty(PANEL_HEIGHT, `${size.blockSize}px`);
  }

  /**
   * Reads the closed panel's height just before it opens, so a transition runs towards it. The observer cannot give
   * it: the browser skips the content of a closed `<details>`, and reports no size for it. This read comes from a
   * click or a change to `open`, never from mounting.
   */
  function measureBeforeOpening(): void {
    const element = panel.value;
    if (element === null || details.value === null || details.value.open) return;
    details.value.style.setProperty(PANEL_HEIGHT, `${element.getBoundingClientRect().height}px`);
  }
  // `v-model:open` opening it: before the root's `open` binding writes the change to the element.
  watch(open, (shown) => shown && measureBeforeOpening(), { flush: "sync" });

  onMounted(() => {
    const element = details.value;
    if (element !== null && element.open !== open.value) {
      open.value = element.open;
      reconciler.schedule(reconcileDetails);
    }
  });

  // While open, the height follows the panel: the observer reports it once the panel shows, then again when its content
  // grows or shrinks. Reading the height at mount instead would force a style and layout pass while the page hydrates.
  let resizes: ResizeObserver | undefined;
  watch(
    panel,
    (element) => {
      resizes?.disconnect();
      resizes = undefined;
      if (element === null) return;
      resizes = new ResizeObserver(writeHeight);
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
      if (event.target instanceof HTMLDetailsElement && event.target.open !== open.value) {
        open.value = event.target.open;
        reconciler.schedule(reconcileDetails);
      }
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
      measureBeforeOpening();
      if (options.isControlled?.()) {
        event.preventDefault();
        open.value = !open.value;
      }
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
