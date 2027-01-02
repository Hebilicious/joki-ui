# joki-ui

State-machine-driven, headless UI primitives for Vue 3.6 Vapor: 53 WAI-ARIA component families (265 tree-shakeable
`Joki*` exports) with no virtual DOM. Complex stateful interactions run on XState v6 (while simpler controls use Vue
reactivity), and every popup opens in the browser's native top layer (`<dialog>` or `popover="manual"`), so no
ancestor's `overflow`, `z-index`, or `transform` clips it. joki-ui ships behavior, ARIA wiring, and placement only; the
markup and every style are yours.

Documentation, interactive examples, and AI agent endpoints (`/llms.txt`, `/llms-full.txt`, per-page `.md`, and `/mcp`)
live at [joki-ui.hebilicious.workers.dev](https://joki-ui.hebilicious.workers.dev).

At runtime it needs Vue, `xstate`, and `@xstate/vue`, all three as peer dependencies: an app that already uses XState
keeps one copy of it, which joki-ui shares. The rest of its manifest runs its own tests.

## Install

```sh
pnpm add joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
npm install --legacy-peer-deps joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
yarn add joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
bun add joki-ui vue@3.6.0-rc.21 xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
```

While Vue 3.6 and XState 6 are in prerelease, pin those prerelease versions instead of bare package names (which resolve npm `latest`); use `joki-ui@next` if you want a prerelease/beta build of joki-ui. `npm` requires `--legacy-peer-deps` because `@xstate/vue@6.0.0-beta.2` declares `vue: "^3.2.0"`, which excludes Vue 3.6 RCs under strict peer resolution.

The package ships the components compiled twice: for the browser, in Vapor mode, and for Vue's server renderer, which
Node, Cloudflare Workers (`workerd`), Vercel Edge (`edge-light`), Deno, Bun, and worker SSR runtimes pick under their
export conditions when rendering a page on the server. An app renders its pages with `renderToString` and hydrates them
with `createVaporSSRApp`, or mounts with `createVaporApp`. Types come with it.

Each module ships as its own file, and the package declares no side effects, so an app's bundler keeps only the
components it imports: an app that uses only `JokiPopover` carries none of the Select's or the Menu's code. CI checks
this on the packed package.

## Nuxt

Install `joki-ui` with its peer dependencies (`xstate` and `@xstate/vue`), then add `"joki-ui/nuxt"` to `modules` in
`nuxt.config.ts` (Nuxt 4.6+ with Vue 3.6+):

```sh
pnpm add joki-ui xstate@6.0.0-beta.13 @xstate/vue@6.0.0-beta.2
```

While Vue 3.6 is in prerelease, Nuxt 4 releases that depend on Vue 3.5 (such as Nuxt 4.7.1) do not resolve Vue 3.6
RC on their own. Pin `vue` and `@vue/*` to the same Vue 3.6 release in your package manager overrides (for example,
`pnpm-workspace.yaml`) so Nuxt keeps `vue.vapor` enabled:

```yaml
overrides:
  vue: "3.6.0-rc.21"
  "@vue/shared": "3.6.0-rc.21"
  "@vue/runtime-dom": "3.6.0-rc.21"
  "@vue/runtime-core": "3.6.0-rc.21"
  "@vue/runtime-vapor": "3.6.0-rc.21"
  "@vue/reactivity": "3.6.0-rc.21"
  "@vue/compiler-sfc": "3.6.0-rc.21"
  "@vue/compiler-dom": "3.6.0-rc.21"
  "@vue/compiler-core": "3.6.0-rc.21"
  "@vue/server-renderer": "3.6.0-rc.21"
```

```ts
export default defineNuxtConfig({
  modules: ["joki-ui/nuxt"],
  // Optional: replaces the leading `Joki` prefix (defaults to "Joki" -> <JokiPopover>;
  // "Ui" -> <UiPopover>; "" -> <Popover>).
  // Inline module options (`["joki-ui/nuxt", { prefix: "Ui" }]`) take precedence over `jokiUi`.
  jokiUi: {
    prefix: "Joki",
  },
});
```

### Vite / `unplugin-vue-components` (`joki-ui/resolver`)

Non-Nuxt Vite/Vue apps can auto-import components with the same prefix-replacement behavior using `JokiResolver` from
`"joki-ui/resolver"`:

```ts
import Components from "unplugin-vue-components/vite";
import { JokiResolver } from "joki-ui/resolver";

export default {
  plugins: [
    Components({
      resolvers: [JokiResolver({ prefix: "Ui" })], // default: "Joki" -> <JokiPopover>; "" -> <Popover>
    }),
  ],
};
```

- Every exported `Joki*` component is auto-imported in templates without manual imports, at priority `-1` so local
  `components/` override them without duplicate-component warnings.
- Non-component exports such as controllers, composables, and helpers (`toast`, `createToaster`,
  `createCalendarController`, `useFieldControl`) are not auto-imported; import them explicitly from
  `"joki-ui"` (and color/token helpers from `"joki-ui/color"` and `"joki-ui/token"`).
- The module enables `vue.vapor = true` so Nuxt installs Vue's `vaporInteropPlugin` for SSR and client hydration in
  both regular and `<script setup lang="ts" vapor>` pages.
- The module injects no CSS or stylesheets and carries no runtime dependencies.

## Effect (`joki-ui/effect`)

First-class Effect v4 (`effect` `^4.2.3`) integration is shipped via the optional `"joki-ui/effect"` subpath export.
Core `"joki-ui"` has zero Effect dependencies; `effect` is an optional peer dependency.

```sh
pnpm add effect
# Optional: also install @effect/atom-vue if you use its Vue composables (`useAtomValue`, `registryKey`, etc.)
pnpm add @effect/atom-vue
```

`build.ts` marks `effect` and `effect/*` as external and emits one module per file with `"sideEffects": false`.
`joki-ui/effect` has no runtime import of `@effect/atom-vue`, so consumers that install only `effect` work in bundled
builds, unbundled Node ESM/SSR, and strict TypeScript (`skipLibCheck: false`) without installing `@effect/atom-vue`.
When pairing `useAtomOptions(atom)` with `@effect/atom-vue` writers (`useAtomSet`, `useAtom`), share one `AtomRegistry`
by calling `provide(registryKey, registry)` in an ancestor, passing `{ registry }`, or passing the ref returned by
`useAtomValue(() => atom)` directly; without a shared registry or ref, `useAtomOptions` uses its own fallback
`AtomRegistry`, which does not share writes with `@effect/atom-vue`'s `defaultRegistry`.

### Runtime DI

Provide a `ManagedRuntime` or `Layer` once in an ancestor (or the same component) and consume it from descendant
composables:

- `createJokiRuntimeContext<R, ER>(name?)` — creates a typed, isolated DI context (`provideRuntime`, `provideLayer`,
  `useRuntime`) for services `R` and layer errors `ER` that fails fast if no provider is mounted instead of falling
  back to `Layer.empty`. Pass the context (or an explicit `ManagedRuntime`) as `{ runtime }` to `useEffectAction`,
  `useEffectOptions`, `useEffectTriggerLoader`, and `useEffectToast` whenever an Effect requires services.
- `provideJokiRuntime(runtime)` — provides an existing infallible (`ER = never`) `ManagedRuntime` via the default
  `JOKI_RUNTIME` key.
- `provideJokiLayer(layer, options?)` — builds a `ManagedRuntime` from an infallible (`ER = never`) `layer`, provides
  it via `JOKI_RUNTIME`, and disposes it automatically via `onScopeDispose`.
- `useJokiRuntime()` — returns the default provided runtime for `R = never, ER = never`, falling back to a lazy
  `Layer.empty` runtime. Pass a typed context `useJokiRuntime(AppRuntime)` to resolve services `R` with fail-fast
  checking.

### Typed errors and `Cause<E>`

Across Promise boundaries (`JokiMenu`, `useAsyncOptions`, `JokiTriggerMenu`), failures reject with
`JokiEffectError<E>` instead of squashing `Cause<E>` to `unknown`:

- `JokiEffectError<E>` — `Error` subclass exposing `cause: Cause<E>`, `kind: "fail" | "die" | "interrupt"`,
  `error: E | undefined`, `defect: unknown`, and `isInterrupted: boolean`.
- `isJokiEffectError(value)`, `extractEffectCause(value)`, `extractEffectError(value, predicate)` — preserve inferred
  error types from typed `JokiEffectError<E>` / `Cause<E>` inputs, and narrow `unknown` slot props such as
  `JokiMenuItem`'s `v-slot="{ error }"` with a runtime type guard.

### Menu actions, async options, trigger menus, toasts, and atoms

| Export | Target | Behavior |
| --- | --- | --- |
| `effectAction` / `useEffectAction` | `JokiMenu` `@action` | Runs `Effect<unknown, E, R>`, keeps the item pending, interrupts the fiber on close/unmount (`AbortSignal`), and surfaces `JokiEffectError<E>` in the item error slot |
| `effectLoader` | `useAsyncOptions` (`JokiSelect`, `JokiCombobox`, `JokiAutocomplete`) | Adapts `(query, { signal, page }) => Effect<AsyncOptionsPage<Item>, E, R>` to `AsyncOptionsLoader<Item>` with fiber interruption on `AbortSignal` |
| `useEffectOptions` | `JokiCombobox`, `JokiSelect`, `JokiAutocomplete` | Debounces via Effect's `Clock` (`Effect.sleep`, testable deterministically with `effect/testing/TestClock`), interrupts superseded fibers on query change/cancel/unmount, supports pagination (`loadMore`), and exposes typed `error: E \| null` and `cause: Cause<E> \| null` |
| `effectTriggerLoader` / `useEffectTriggerLoader` | `JokiTriggerMenu` | Adapts `(query, { signal }) => Effect<readonly Item[], E, R>` with fiber interruption on query change or dismiss |
| `effectToast` / `useEffectToast` | `Toaster` / `JokiToastRegion` | Runs `Effect<A, E, R>` with typed `success(value)`, `error(error, cause)`, `defect(defect, cause)`, and `interrupt(cause)` callbacks; dismissing the loading toast interrupts the fiber by default (`interruptOnDismiss: true`) |
| `useAtomOptions` | `@effect/atom-vue` + `JokiCombobox` / `JokiSelect` / `JokiAutocomplete` | Bridges `Atom<AsyncResult<AsyncOptionsPage<Item>, E>>` (including `AtomHttpApi` / `AtomRpc` atoms) or a `useAtomValue` ref into reactive `items`, `status`, `waiting`, `error`, `cause`, and `hasMore` |

```vue
<script setup lang="ts" vapor>
import * as Effect from "effect/Effect";
import { JokiMenu, JokiMenuContent, JokiMenuItem, JokiMenuTrigger } from "joki-ui";
import { createJokiRuntimeContext, extractEffectError, useEffectAction } from "joki-ui/effect";
import { AppLayer, ArchiveService, isArchiveError } from "./services";

const AppRuntime = createJokiRuntimeContext<ArchiveService>("App");
AppRuntime.provideLayer(AppLayer);

const onAction = useEffectAction(
  (value) => Effect.flatMap(ArchiveService, (svc) => svc.run(value)),
  { runtime: AppRuntime },
);
</script>

<template>
  <JokiMenu :on-action="onAction">
    <JokiMenuTrigger>Actions</JokiMenuTrigger>
    <JokiMenuContent aria-label="Actions">
      <JokiMenuItem v-slot="{ pending, error }" value="archive">
        {{ pending ? "Archiving..." : "Archive" }}
        <span v-if="error">{{ extractEffectError(error, isArchiveError)?.message }}</span>
      </JokiMenuItem>
    </JokiMenuContent>
  </JokiMenu>
</template>
```

## Components

Each widget is a family: a root that owns the state, and parts that render inside it.

| Root              | Parts                                                                                                                                          | Pattern                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `JokiDialog`      | `JokiDialogTrigger`, `JokiDialogContent`, `JokiDialogTitle`, `JokiDialogDescription`, `JokiDialogClose`                                        | WAI-ARIA modal dialog, on the native `<dialog>` |
| `JokiAccordion`   | `JokiAccordionItem`, `JokiAccordionTrigger`, `JokiAccordionPanel`                                                                              | WAI-ARIA accordion, on native `<details>` grouping |
| `JokiAlertDialog` | `JokiAlertDialogTrigger`, `JokiAlertDialogContent`, `JokiAlertDialogTitle`, `JokiAlertDialogDescription`, `JokiAlertDialogClose`               | WAI-ARIA alert dialog, on the native `<dialog>` |
| `JokiAutocomplete` | `JokiAutocompleteInput`, `JokiAutocompleteTrigger`, `JokiAutocompleteClear`, `JokiAutocompleteContent`, `JokiAutocompleteList`, `JokiAutocompleteItem`, `JokiAutocompleteGroup`, `JokiAutocompleteGroupLabel`, `JokiAutocompleteEmpty`, `JokiAutocompleteStatus` | WAI-ARIA editable combobox for free-text suggestions |
| `JokiAvatar`      | `JokiAvatarImage`, `JokiAvatarFallback`                                                                                                        | Image loading status and delayed fallback       |
| `JokiCalendar`    | `JokiCalendarHeading`, `JokiCalendarPrevious`, `JokiCalendarNext`, `JokiCalendarMonthSelect`, `JokiCalendarYearSelect`, `JokiCalendarGrid`, `JokiCalendarWeekdays`, `JokiCalendarWeekday`, `JokiCalendarWeeks`, `JokiCalendarDay` | WAI-ARIA calendar grid (single, multiple, range) |
| `JokiCarousel`    | `JokiCarouselViewport`, `JokiCarouselContent`, `JokiCarouselItem`, `JokiCarouselPrevious`, `JokiCarouselNext`, `JokiCarouselIndicatorGroup`, `JokiCarouselIndicator`, `JokiCarouselPlayToggle` | WAI-ARIA carousel with scroll snap, loop, and autoplay |
| `JokiColorPicker` | `JokiColorPickerArea`, `JokiColorPickerAreaThumb`, `JokiColorPickerAreaCanvas`, `JokiColorPickerSlider`, `JokiColorPickerSliderThumb`, `JokiColorPickerInput`, `JokiColorPickerChannelInput`, `JokiColorPickerSwatch`, `JokiColorPickerEyeDropper`, `JokiColorPickerSwatches`, `JokiColorPickerSwatchItem` | Color picker with 2D channel area, gamut-aware canvas, sliders, inputs, swatches listbox, and eye-dropper |
| `JokiDateInput`   | `JokiDateInputSegment`                                                                                                                         | Locale-ordered segmented date/date-time spinbuttons |
| `JokiDatePicker`  | `JokiDatePickerInput`, `JokiDatePickerTrigger`, `JokiDatePickerContent`, `JokiDatePickerHint`, `JokiDatePickerClear`, `JokiDatePickerPreset`, plus all inner `JokiCalendar*` parts | WAI-ARIA date picker dialog with locale input, range, presets |
| `JokiDrawer`      | `JokiDrawerTrigger`, `JokiDrawerContent`, `JokiDrawerTitle`, `JokiDrawerDescription`, `JokiDrawerClose`                                        | WAI-ARIA modal dialog sheet with swipe dismissal |
| `JokiPopover`     | `JokiPopoverTrigger`, `JokiPopoverContent`                                                                                                     | A dialog or region opened beside a control      |
| `JokiHoverCard`      | `JokiHoverCardTrigger`, `JokiHoverCardContent`                                                                                                 | Preview card on hover and keyboard focus        |
| `JokiMenu`           | `JokiMenuTrigger`, `JokiMenuContent`, `JokiMenuItem`, `JokiMenuCheckboxItem`, `JokiMenuRadioGroup`, `JokiMenuRadioItem`                       | WAI-ARIA menu button                            |
| `JokiMenubar`        | `JokiMenu` instances                                                                                                                           | WAI-ARIA menubar                                |
| `JokiMeter`          | `JokiMeterTrack`, `JokiMeterIndicator`, `JokiMeterLabel`, `JokiMeterValue`                                                                     | WAI-ARIA meter                                  |
| `JokiNavigationMenu` | `JokiNavigationMenuList`, `JokiNavigationMenuItem`, `JokiNavigationMenuTrigger`, `JokiNavigationMenuContent`, `JokiNavigationMenuLink`, `JokiNavigationMenuViewport`, `JokiNavigationMenuIndicator` | WAI-ARIA disclosure navigation |
| `JokiOtpInput`       | `JokiOtpInputGroup`, `JokiOtpInputSlot`, `JokiOtpInputSeparator`                                                                                | Single-input overlay one-time code slots        |
| `JokiPagination`     | `JokiPaginationList`, `JokiPaginationItem`, `JokiPaginationLink`, `JokiPaginationPrevious`, `JokiPaginationNext`, `JokiPaginationFirst`, `JokiPaginationLast`, `JokiPaginationEllipsis` | Navigation landmark with page items and ellipsis |
| `JokiPasswordInput`  | `JokiPasswordInputControl`, `JokiPasswordInputToggle`                                                                                           | Password field with visibility toggle button    |
| `JokiSelect`         | `JokiSelectTrigger`, `JokiSelectContent`, `JokiSelectSearch`, `JokiSelectList`, `JokiSelectOption`                                             | WAI-ARIA combobox with a listbox popup          |
| `JokiSeparator`      |                                                                                                                                                | WAI-ARIA separator                              |
| `JokiCombobox`    | `JokiComboboxInput`, `JokiComboboxTrigger`, `JokiComboboxClear`, `JokiComboboxContent`, `JokiComboboxList`, `JokiComboboxOption`, `JokiComboboxGroup`, `JokiComboboxGroupLabel`, `JokiComboboxEmpty`, `JokiComboboxStatus` | WAI-ARIA editable combobox with async listbox popup |
| `JokiCommand`     | `JokiCommandInput`, `JokiCommandList`, `JokiCommandItem`, `JokiCommandGroup`, `JokiCommandGroupLabel`, `JokiCommandPage`, `JokiCommandEmpty`, `JokiCommandStatus` | WAI-ARIA combobox with a listbox always shown   |
| `JokiCollapsible` | `JokiCollapsibleTrigger`, `JokiCollapsiblePanel`                                                                                               | WAI-ARIA disclosure, on `<details>`             |
| `JokiTabs`        | `JokiTabsList`, `JokiTabsTab`, `JokiTabsPanel`                                                                                                 | WAI-ARIA tabs                                   |
| `JokiTextarea`    |                                                                                                                                                | Auto-resizing `<textarea>` with submit shortcuts |
| `JokiTimeInput`   | `JokiTimeInputSegment`                                                                                                                         | Locale-ordered segmented time spinbuttons        |
| `JokiTimeline`    | `JokiTimelineItem`, `JokiTimelineMarker`, `JokiTimelineConnector`, `JokiTimelineTime`, `JokiTimelineTitle`, `JokiTimelineDescription`          | List or WAI-ARIA feed of dated events           |
| `JokiField`       | `JokiFieldLabel`, `JokiFieldControl`, `JokiFieldDescription`, `JokiFieldError`, `JokiFieldSet`, `JokiFieldLegend`                              | Form field labelling, validation and grouping   |
| `JokiFileInput`   | `JokiFileInputTrigger`, `JokiFileInputDropzone`, `JokiFileInputList`, `JokiFileInputItem`, `JokiFileInputItemRemove`                           | File picker, dropzone, validation and file list |
| `JokiInput`       | `JokiInputGroup`, `JokiInputClear`                                                                                                             | Field-wired text input with adornments and clear |
| `JokiLabel`       |                                                                                                                                                | Native `<label>` for native and custom controls |
| `JokiListbox`     | `JokiListboxOption`, `JokiListboxOptionIndicator`, `JokiListboxGroup`, `JokiListboxGroupLabel`                                                 | WAI-ARIA standalone listbox (single or multiple) |
| `JokiNumberInput` | `JokiNumberInputControl`, `JokiNumberInputIncrement`, `JokiNumberInputDecrement`                                                                 | WAI-ARIA spinbutton with steppers, keys, wheel  |
| `JokiProgress`    | `JokiProgressTrack`, `JokiProgressIndicator`, `JokiProgressLabel`, `JokiProgressValue`                                                         | WAI-ARIA progressbar                            |
| `JokiRadioGroup`  | `JokiRadio`, `JokiRadioIndicator`                                                                                                              | WAI-ARIA radio group                            |
| `JokiRating`      | `JokiRatingItem`                                                                                                                               | WAI-ARIA radio group (or `img` when read-only)  |
| `JokiResizable`   | `JokiResizablePanel`, `JokiResizableHandle`                                                                                                    | WAI-ARIA window splitter with collapsible panes |
| `JokiScrollArea`  | `JokiScrollAreaViewport`, `JokiScrollAreaContent`, `JokiScrollAreaScrollbar`, `JokiScrollAreaThumb`, `JokiScrollAreaCorner`, `JokiScrollAreaScrollToEnd` | Native scroller with custom overlay scrollbars |
| `JokiSegmentedControl` | `JokiSegmentedControlItem`, `JokiSegmentedControlIndicator`                                                                               | WAI-ARIA radio group with moving indicator      |
| `JokiCheckbox`    | `JokiCheckboxIndicator`, `JokiCheckboxGroup`                                                                                                   | WAI-ARIA checkbox (with tri-state and parent)   |
| `JokiSlider`      | `JokiSliderControl`, `JokiSliderTrack`, `JokiSliderRange`, `JokiSliderThumb`, `JokiSliderValue`                                                | WAI-ARIA slider and multi-thumb slider          |
| `JokiStepper`     | `JokiStepperList`, `JokiStepperItem`, `JokiStepperTrigger`, `JokiStepperIndicator`, `JokiStepperSeparator`, `JokiStepperTitle`, `JokiStepperDescription`, `JokiStepperPanel`, `JokiStepperPrevious`, `JokiStepperNext` | Ordered multi-step flow with indicators, panels, and prev/next controls |
| `JokiSwitch`      | `JokiSwitchThumb`                                                                                                                              | WAI-ARIA switch                                 |
| `JokiButton`      |                                                                                                                                                | WAI-ARIA button with async pending announcement |
| `JokiToggle` / `JokiToggleGroup` | `JokiToggle`                                                                                                                   | WAI-ARIA toggle button / roving-focus group     |
| `JokiTokenInput`  | `JokiTokenInputEditor`, `JokiTokenInputToken`, `JokiTokenInputTokenRemove`                                                                      | Contenteditable multiline editor with atomic inline tokens |
| `JokiToolbar`     | `JokiToolbarButton`, `JokiToolbarLink`, `JokiToolbarInput`, `JokiToolbarGroup`, `JokiToolbarSeparator`                                         | WAI-ARIA toolbar                                |
| `JokiToastRegion` | `JokiToast`, `JokiToastTitle`, `JokiToastDescription`, `JokiToastAction`, `JokiToastClose`                                                     | Toast notification landmark, live regions, swipe |
| `JokiTooltip`     | `JokiTooltipTrigger`, `JokiTooltipContent`                                                                                                     | WAI-ARIA tooltip                                |
| `JokiTree`        |                                                                                                                                                | WAI-ARIA tree view with roving focus and branches |
| `JokiTriggerMenu` | `JokiTriggerMenuInput`, `JokiTriggerMenuContent`, `JokiTriggerMenuList`, `JokiTriggerMenuItem`, `JokiTriggerMenuEmpty`, `JokiTriggerMenuStatus` | Caret-anchored suggestion listbox in a field    |

A part that requires a root throws `<Part> must be used inside <Root>`.

### Parts render their own elements

Each part renders the element it binds: a trigger is a `<button>` (a collapsible's is a `<summary>`), a content part,
a collapsible's panel, the list, and `role="option"` parts are a `<div>`, the search field is an `<input>`, a menu item
is a `<button>`, and a command's other parts are a `<div>`. Put your classes and attributes on the part and they land on
that element, as your component's scoped styles do; the part's content is its default slot.

```vue
<JokiPopover v-model:open="open" :placement="{ align: 'end', offset: 6, padding: 8 }">
  <JokiPopoverTrigger class="details-button">Details</JokiPopoverTrigger>
  <JokiPopoverContent as="section" class="details-panel" aria-label="Details">…</JokiPopoverContent>
</JokiPopover>
```

- `as` (`PolymorphicAs = string | Component`) names a different element tag or custom Vue component (such as
  `as="section"`, `as="a"`, `as="ul"`, or `:as="RouterLink"`). Non-button action triggers, close, and clear parts receive
  `role="button"`, `tabindex`, `aria-disabled`, and Enter/Space keyboard activation without emitting `type="button"` or
  native `disabled`, except when rendering a link (`as="a"` with `href`, or a custom component with `to`/`href` or a
  resolved `<a href>`), which preserves native link semantics without `role="button"`. Native-only parts restrict `as` to
  supported HTML tags (`"input" | "textarea"` on `JokiToolbarInput` and `JokiTriggerMenuInput`).
- Your attributes win over the part's, and a listener you add runs beside the part's.
- Do not set a part's `id`, `role`, `tabindex` or any `aria-` attribute the family sets, such as `aria-expanded`,
  `aria-controls`, `aria-haspopup` or `aria-activedescendant`: the family finds its elements by the ids it gives them,
  and those attributes carry the widget's ARIA pattern. An open panel the family cannot find throws, naming its id.
- A trigger exposes `focus()`, for an owner that hands focus back to it through a template ref.

Vapor cannot clone the elements a slot renders, so joki-ui has no `asChild`; a part that rendered your element instead
would have to hand you its bindings to place yourself.

### Controlled and uncontrolled state

Every stateful prop across joki-ui follows one strict ownership contract:

- **Controlled (`prop !== undefined`):** The prop is the sole source of truth, regardless of whether an `update:*`
  listener is attached. `false`, `0`, `""`, `[]`, and `null` are all controlled values (`null` represents an explicit
  empty selection on nullable controls). User interaction emits `update:*` as a proposal; if the parent declines to
  update the prop, local state does not change and any browser-mutated DOM (`<dialog>`, `<details>`, `<input>`) or
  derived UI (such as `JokiCombobox`'s resting input label) reconciles back to the prop on the next tick.
- **Uncontrolled (`prop === undefined` or omitted):** The component owns local state, seeded once from its paired
  `default*` prop (`defaultOpen`, `defaultValue`, `defaultExpanded`, `defaultChecked`, `defaultPressed`, etc.).
  Updating a `default*` prop after mount does not overwrite live state (on form controls it updates the form-reset
  baseline).
- **Form reset:** Value form controls reset to `default*` when defined, else their initial `modelValue` (or empty
  fallback if both were omitted), and route the reset proposal through their cancelable `valueChange` event before
  emitting `update:modelValue` (`JokiFileInput` is the exception: when controlled without `defaultValue`, form reset
  preserves the controlled files).
- **Pre-hydration adoption:** When SSR markup or a `joki-ui/early` script opens a `<dialog>`, toggles a `<details>`,
  selects a tab, or accepts user typing before hydration, mount proposes that state once. Uncontrolled controls adopt
  it; controlled controls keep it if the parent accepts the update and reconcile back to the prop otherwise.
- **Cancelable change events:** Value and popup families emit cancelable `valueChange`, `openChange`, `pressedChange`,
  or `expandedChange` events with `(next, details)` before updating local state or emitting `update:*`. Calling
  `details.cancel()` aborts the change in both controlled and uncontrolled modes.
- **Wrapper components:** In Vue, an optional `boolean` prop defaults to `false` unless explicitly defaulted to
  `undefined`. Wrappers forwarding `open` or boolean `modelValue` props must declare `withDefaults(..., { open: undefined })`
  so omitted props stay uncontrolled.

### Reason unions (`*Reason`)

Every exported `*Reason` union (such as `SliderValueChangeReason`, `DatePickerDismissReason`, `ToastDismissReason`, and
`FileRejectionReason`) is widened with `(string & {})`. This preserves IDE autocomplete for all known
reasons while signaling that new interaction reasons may be added in minor `1.x` releases—handle unknown reasons with
a `default` branch instead of exhaustive switches.

### `JokiDialog`

| Prop / event   | Type      | Default | Meaning                                                                                       |
| -------------- | --------- | ------- | --------------------------------------------------------------------------------------------- |
| `v-model:open` | `boolean` |         | Controlled open state                                                                         |
| `defaultOpen`  | `boolean` | `false` | Initial open state when uncontrolled                                                          |
| `dismissible`  | `boolean` | `true`  | Whether Escape and a click on the backdrop close it; the trigger, Close and `open` always can |

| `JokiDialogContent` prop | Type      | Default | Meaning                                                                         |
| ------------------------ | --------- | ------- | ------------------------------------------------------------------------------- |
| `has-title`              | `boolean` | `false` | A `JokiDialogTitle` is inside: the server HTML carries `aria-labelledby`        |
| `has-description`        | `boolean` | `false` | A `JokiDialogDescription` is inside: the server HTML carries `aria-describedby` |

`JokiDialogContent` renders a `<dialog>`, always in the page, and opens it with `showModal()`: the browser puts it in
the top layer, makes the rest of the page inert and draws its `::backdrop`. `JokiDialogTitle` (an `<h2>`) names it and
`JokiDialogDescription` (a `<p>`) describes it, through `aria-labelledby` and `aria-describedby`.
`JokiDialogTrigger` opens it and `JokiDialogClose` closes it; both are `<button>`s and take `as`.

The Title and the Description are set up after the `<dialog>`'s attributes are written, so on their own they add the
references only once the page has hydrated. Set `has-title` and `has-description` on `JokiDialogContent` to say they
are inside: the server HTML then carries their references, and a dialog that a script opens before hydration has its
name. After hydration the parts that are rendered decide, so a Title removed later removes its reference.

```vue
<JokiDialog v-model:open="open">
  <JokiDialogTrigger>Search</JokiDialogTrigger>
  <JokiDialogContent class="search-dialog" has-title>
    <JokiDialogTitle>Search the docs</JokiDialogTitle>
    <input type="search" aria-label="Search" />
    <JokiDialogClose>Close</JokiDialogClose>
  </JokiDialogContent>
</JokiDialog>
```

- Opening focuses the element with `autofocus`, else the first focusable element, else the dialog. Tab and Shift+Tab
  wrap inside it.
- Closing returns focus to the trigger, or for a dialog without one, to the element that had focus before it opened.
- Escape closes it, through the dialog's `cancel` event. A click on the backdrop closes it when the press also started
  there, so a text selection dragged out of a field leaves it open.
- In nested dialogs, Escape and a backdrop click close only the innermost one.
- While it is open the page does not scroll: the root gets `overflow: hidden`, and `scrollbar-gutter: stable` when a
  classic scrollbar takes room, so the page keeps its width and scroll position.
- A `JokiPopover`, `JokiMenu` or `JokiSelect` inside it opens above it and keeps working; Escape there closes only
  that panel.
- A `<form method="dialog">` or a script's `close()` closes it, and `v-model:open` follows.

A page may open the server-rendered `<dialog>` with `showModal()` from an inline script before the app loads, such as
with [`openDialogOnInput`](#before-hydration-joki-uiearly). On hydration the dialog adopts it: `v-model:open` becomes
`true`, and the focus, the caret and the text typed so far stay as they are. A `showModal()` from a script after
hydration opens it too, and `v-model:open` follows; an Escape pressed before `v-model:open` has followed still closes
it.

Chromium stops letting a page cancel Escape when it is pressed again and again with no other input in between, so
with `dismissible` set to `false`, Escape pressed several times in a row still closes the dialog (the third press, in
the Chromium the tests run); `v-model:open` then reports `false`.

### `JokiAlertDialog`

Built on `JokiDialog` for interrupting confirmations that wait for an explicit answer.

| Prop / event   | Type      | Default | Meaning                                                                             |
| -------------- | --------- | ------- | ----------------------------------------------------------------------------------- |
| `v-model:open` | `boolean` | `false` | Whether the alert dialog is open                                                    |
| `dismissible`  | `boolean` | `true`  | Whether Escape closes it; clicking the backdrop never closes an alert dialog        |

`JokiAlertDialogContent` renders a native `<dialog role="alertdialog" aria-modal="true">` and takes the same
`has-title` and `has-description` SSR props as `JokiDialogContent`. Opening focuses `[autofocus]` if present, else the
first tabbable `JokiAlertDialogClose` part (the least destructive action), else the first focusable element, else the
dialog itself. Parts: `JokiAlertDialogTrigger`, `JokiAlertDialogContent`, `JokiAlertDialogTitle`,
`JokiAlertDialogDescription`, and `JokiAlertDialogClose`.

### `JokiAvatar`

Shows a person's image with a fallback (such as initials) until the image loads or when it fails. `JokiAvatarImage`
renders a real `<img>` from the first render (server markup included) so the browser fetches it once with its own
`src`, `srcset`, `sizes`, `crossorigin`, `referrerpolicy`, and `loading` attributes, keeping it out of sight and out of
the accessibility tree (`aria-hidden="true"`) until loaded.

| `JokiAvatar` prop / event | Type                                                                                    | Default  | Meaning                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------- |
| `as`                      | `PolymorphicAs`                                                                                | `"span"` | Element rendered for the avatar container                                           |
| `@loading-status-change`  | `(status: AvatarLoadingStatus, details: AvatarLoadingStatusChangeDetails) => void`      |          | Fires when status changes (`"idle"`, `"loading"`, `"loaded"`, `"error"`)            |

| `JokiAvatarFallback` prop | Type     | Default  | Meaning                                                                                 |
| ------------------------- | -------- | -------- | --------------------------------------------------------------------------------------- |
| `as`                      | `PolymorphicAs` | `"span"` | Element rendered for the fallback                                                       |
| `delay`                   | `number` | `0`      | Milliseconds to wait before showing the fallback so fast images do not flash it         |

```vue
<JokiAvatar class="avatar" @loading-status-change="(status, details) => console.log(status, details.reason)">
  <JokiAvatarImage class="avatar-image" src="/avatars/ada.png" alt="Ada Lovelace" />
  <JokiAvatarFallback class="avatar-fallback" :delay="300">AL</JokiAvatarFallback>
</JokiAvatar>
```

- All parts carry `data-state` (`"idle"`, `"loading"`, `"loaded"`, or `"error"`), and the default slots of `JokiAvatar`
  and `JokiAvatarFallback` receive `{ status }`. Render at most one `JokiAvatarImage` and one `JokiAvatarFallback` per
  `JokiAvatar`.
- Images already in the browser cache resolve synchronously to `"loaded"` on mount before the first paint, so the
  fallback never flashes.
- Changing `src` on an already-loaded image keeps showing the previous image (without flashing the fallback) until the
  new source loads or fails. Removing `JokiAvatarImage` returns the status to `"idle"` and brings the fallback back.

### `JokiCalendar`

Multi-mode WAI-ARIA calendar grid (`role="grid"`, `columnheader`, `gridcell`) using pure ISO 8601 date strings (`YYYY-MM-DD`) and `Intl` formatting with zero date-library dependencies. Supports single, multiple, and range selection, side-by-side multi-month grids, month/year selects, `min`/`max` bounds, focusable `unavailable` matchers, RTL arrow swapping, `<fieldset disabled>`, external `createCalendarController()`, and SSR hydration.

| Prop / event          | Type                                                                       | Default    | Meaning                                                                                        |
| --------------------- | -------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------- |
| `mode`                | `"single" \| "multiple" \| "range"`                                        | `"single"` | Selection mode (`ISODate \| null`, `ISODate[]`, or `[ISODate, ISODate] \| null`)               |
| `v-model`             | `CalendarValue`                                                            |            | Controlled selected date(s)                                                                    |
| `defaultValue`        | `CalendarValue`                                                            |            | Initial selected date(s) when uncontrolled                                                     |
| `v-model:month`       | `ISOMonth`                                                                 |            | Controlled first visible month (`YYYY-MM`)                                                     |
| `defaultMonth`        | `ISOMonth`                                                                 |            | Initial visible month when uncontrolled                                                        |
| `min` / `max`         | `ISODate`                                                                  |            | Earliest and latest pickable/focusable dates                                                   |
| `unavailable`         | `DateMatchers`                                                             |            | Unpickable dates (ISO string, `{ from, to }`, `{ weekday }`, `{ before }`, `{ after }`, or fn) |
| `disabled`            | `boolean`                                                                  | `false`    | Removes tab stops and prevents selection (also inherits `<fieldset disabled>`)                 |
| `readonly`            | `boolean`                                                                  | `false`    | Keeps keyboard navigation active while blocking selection                                      |
| `deselectable`        | `boolean`                                                                  | `false`    | Lets pressing the selected date in `"single"` mode clear it to `null`                          |
| `months` / `pageBy`   | `number` / `"month" \| "page"`                                             | `1` / `"month"` | Number of side-by-side months and step size for Previous/Next/keys                        |
| `locale`              | `string`                                                                   | page `[lang]` | Locale for labels, digits, and default week start                                           |
| `weekStartsOn`        | `number`                                                                   | locale     | First day of the week (`0` Sunday through `6` Saturday)                                        |
| `weekdayFormat`       | `"narrow" \| "short" \| "long"`                                            | `"short"`  | Weekday column header format                                                                   |
| `monthFormat`         | `"narrow" \| "short" \| "long"`                                            | `"long"`   | Heading and month-select format                                                                |
| `fixedWeeks`          | `boolean`                                                                  | `false`    | Always render 6 weeks per grid                                                                 |
| `showOutsideDays`     | `boolean`                                                                  | `true`     | Show leading/trailing adjacent-month days at the outer edges                                   |
| `today` / `timeZone`  | `ISODate` / `string`                                                       | client     | Explicit today date, or time zone used to compute today on mount                               |
| `minDays` / `maxDays` | `number`                                                                   |            | Inclusive minimum and maximum day span in `"range"` mode                                       |
| `allowUnavailable`    | `boolean`                                                                  | `false`    | Allow a picked range to span across `unavailable` dates                                        |
| `controller`          | `CalendarController`                                                       |            | External controller from `createCalendarController()`                                          |
| `as`                  | `PolymorphicAs`                                                                   | `"div"`    | Root element rendered for the calendar                                                         |
| `@value-change`       | `(value: CalendarValue, details: CalendarChangeDetails) => void`           |            | Cancelable selection change (`"item-press" \| "imperative"`)                                   |
| `@month-change`       | `(month: ISOMonth, details: CalendarChangeDetails) => void`                |            | Cancelable month change (`"previous-press" \| "next-press" \| "list-navigation" \| "item-press" \| "select-change" \| "imperative"`) |
| `@focused-change`     | `(date: ISODate, details: CalendarChangeDetails) => void`                  |            | Cancelable focus move (`"list-navigation" \| "item-press" \| "focus-in" \| "imperative"`)      |
| `@anchor-change`      | `(anchor: ISODate \| null, details: CalendarChangeDetails) => void`        |            | Cancelable range start/cancel (`"item-press" \| "escape-key"`)                                 |

```vue
<JokiCalendar v-model="selected" mode="range" :months="2" />
```

- Without slot content, `JokiCalendar` renders Previous/Heading/Next and one `JokiCalendarGrid` per visible month. Compose `JokiCalendarMonthSelect`, `JokiCalendarYearSelect`, `JokiCalendarWeekdays`, `JokiCalendarWeekday`, `JokiCalendarWeeks`, and `JokiCalendarDay` inside the default slot for custom markup.
- Each `JokiCalendarDay` carries `data-state="checked" | "unchecked"`, `data-value`, and optional `data-today`, `data-outside`, `data-disabled`, `data-unavailable`, `data-range-start`, `data-range-end`, `data-range-middle`, and `data-preview`.
- Keyboard navigation maintains one roving tab stop across visible grids: arrow keys move by day/week (Left and Right swap in RTL), `Home`/`End` jump to week boundaries, `PageUp`/`PageDown` move by month (`Shift` by year), `Enter`/`Space` select, and `Escape` cancels an in-progress range start.

### `JokiDatePicker`

Locale-aware text input(s) paired with a top-layer WAI-ARIA `role="dialog"` calendar popover. Provides both the `DATE_PICKER` and `CALENDAR` contexts so every inner `JokiCalendar*` part works directly inside `JokiDatePickerContent`. Supports single and range modes, presets, clear button, format hint, native hidden ISO form submission, form reset, `JokiField` integration, `createDatePickerController()`, and pre-hydration typed text adoption.

| Prop / event          | Type                                                                            | Default    | Meaning                                                                                   |
| --------------------- | ------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------- |
| `mode`                | `"single" \| "range"`                                                           | `"single"` | Single ISO date (`ISODate \| null`) or inclusive date range (`[ISODate, ISODate] \| null`) |
| `v-model`             | `DatePickerValue`                                                               |            | Controlled selected date or range                                                         |
| `defaultValue`        | `DatePickerValue`                                                               |            | Initial selected date or range when uncontrolled                                          |
| `v-model:month`       | `ISOMonth`                                                                      |            | Controlled first visible calendar month (`YYYY-MM`)                                       |
| `defaultMonth`        | `ISOMonth`                                                                      |            | Initial visible calendar month when uncontrolled                                          |
| `v-model:open`        | `boolean`                                                                       |            | Controlled dialog open state                                                              |
| `defaultOpen`         | `boolean`                                                                       | `false`    | Initial dialog open state when uncontrolled                                               |
| `closeOnSelect`       | `boolean`                                                                       | `true`     | Close the dialog after picking a date, completing a range, or clicking a preset           |
| `dismissible`         | `boolean`                                                                       | `true`     | Whether Escape and outside pointerdown close the dialog (else emits `@dismiss-attempt`)   |
| `placement`           | `PlacementOptions`                                                              | `{ side: "bottom", align: "start", offset: 4 }` | Popover anchor placement (overridable on `JokiDatePickerContent`) |
| `min` / `max`         | `ISODate`                                                                       |            | Earliest and latest accepted/pickable dates                                               |
| `unavailable`         | `DateMatchers`                                                                  |            | Unpickable dates (rejects both typing and calendar selection)                             |
| `disabled` / `readonly` | `boolean`                                                                     | `false`    | Disables (also inherits `JokiField` and `<fieldset disabled>`) or makes read-only         |
| `required`            | `boolean`                                                                       | `false`    | Marks the visible input(s) `required` for native form validation                          |
| `name` / `startName` / `endName` / `form` | `string`                                                    |            | Form field name(s) (inherits `JokiField` `name`) and target form id for hidden ISO inputs |
| `months` / `pageBy` / `locale` / `weekStartsOn` / `weekdayFormat` / `monthFormat` / `fixedWeeks` / `showOutsideDays` / `today` / `timeZone` / `minDays` / `maxDays` / `allowUnavailable` | same as `JokiCalendar` | same as `JokiCalendar` | Calendar display, locale, and range rules |
| `controller`          | `DatePickerController`                                                          |            | External controller from `createDatePickerController()`                                   |
| `as`                  | `PolymorphicAs`                                                                        | `"div"`    | Root element rendered for the picker                                                      |
| `@value-change`       | `(value: DatePickerValue, details: CalendarChangeDetails<DatePickerValueChangeReason>) => void` | | Cancelable value change (`"item-press" \| "input-commit" \| "preset-press" \| "clear-press" \| "reset" \| "imperative"`) |
| `@month-change`       | `(month: ISOMonth, details: CalendarChangeDetails<DatePickerMonthChangeReason>) => void` | | Cancelable calendar month change |
| `@open-change`        | `(open: boolean, details: CalendarChangeDetails<DatePickerOpenChangeReason>) => void` | | Cancelable dialog open/close change |
| `@open-change-complete` | `(open: boolean) => void`                                                     |            | Fires after opening or after exit animations finish on close                              |
| `@dismiss-attempt`    | `(details: DatePickerDismissAttemptDetails) => void`                            |            | Fires on Escape or outside pointerdown when `dismissible` is `false`                      |

```vue
<JokiDatePicker v-model="dueDate" name="dueDate">
  <JokiDatePickerInput aria-label="Due date" />
  <JokiDatePickerTrigger />
  <JokiDatePickerHint />
  <JokiDatePickerClear>Clear</JokiDatePickerClear>
  <JokiDatePickerContent />
</JokiDatePicker>
```

- Typing a date in the page's locale (with any separator, month names, or bare digits) commits on `Enter` or blur and submits ISO `YYYY-MM-DD` via hidden `<input type="hidden">` elements. Invalid or out-of-range text stays as typed, sets `aria-invalid="true"` / `data-invalid`, and sets native custom validity (preserving any caller-set custom validity once fixed).
- `Alt+ArrowDown` in an input opens the calendar dialog; `Escape` first cancels an in-progress range anchor before closing the dialog and returning focus to the trigger.
- Root, Trigger, and Content carry `data-state="open" | "closed"`; `JokiDatePickerClear` carries `data-state="empty" | "filled"`; `JokiDatePickerPreset` carries `data-state="checked" | "unchecked"` and `aria-pressed`; `JokiDatePickerContent` carries `data-side`, `data-joki-panel`, and `--joki-*` placement variables (`keepMounted` retains the DOM node when closed).

### `JokiCarousel`

Scrollable WAI-ARIA carousel (`role="region"` with `aria-roledescription="carousel"`) with slides
(`role="group"` with `aria-roledescription="slide"`), previous/next buttons, roving indicator tabs,
horizontal/vertical orientation, RTL support, seamless CSS-order looping, pointer dragging and native
scroll-snap tracking, and optional autoplay that pauses on hover/touch/drag/hidden/offscreen, stops
on keyboard focus or user paging, and respects `prefers-reduced-motion`.

| Prop / event             | Type                                                                       | Default        | Meaning                                                                                               |
| ------------------------ | -------------------------------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------- |
| `v-model:page`           | `number`                                                                   |                | Controlled current page, 1-indexed                                                                    |
| `defaultPage`            | `number`                                                                   | `1`            | Initial page when uncontrolled, 1-indexed                                                             |
| `v-model:playing`        | `boolean`                                                                  |                | Controlled autoplay state                                                                             |
| `defaultPlaying`         | `boolean`                                                                  | `false`        | Initial autoplay state when uncontrolled (suppressed on mount under `prefers-reduced-motion: reduce`) |
| `interval`               | `number`                                                                   | `5000`         | Milliseconds each page stays shown while rotating                                                     |
| `orientation`            | `"horizontal" \| "vertical"`                                               | `"horizontal"` | Scroll and arrow-key axis                                                                             |
| `align`                  | `"start" \| "center" \| "end"`                                             | `"start"`      | How each page lines up in the viewport                                                                |
| `slidesPerPage`          | `number \| "auto"`                                                         | `1`            | Slides advanced per page, or `"auto"` for as many as fit in the viewport                              |
| `loop`                   | `boolean`                                                                  | `false`        | Wraps seamlessly past either end using CSS `order` without moving DOM nodes                           |
| `skipSnaps`              | `boolean`                                                                  | `false`        | Allows a fast drag to pass over intermediate pages                                                    |
| `dragFree`               | `boolean`                                                                  | `false`        | Lets drags coast to rest instead of snapping to a page                                                |
| `drag`                   | `boolean`                                                                  | `true`         | Enables pointer dragging and scrolling on the viewport                                                |
| `disabled`               | `boolean`                                                                  | `false`        | Drops carousel roles, inline styles, and listeners and hides controls (e.g. at a grid breakpoint)     |
| `controller`             | `CarouselController`                                                       |                | External controller from `createCarouselController()`                                                 |
| `as`                     | `PolymorphicAs`                                                                   | `"div"`        | Root element rendered for the carousel region                                                         |
| `@page-change`           | `(page: number, details: CarouselPageChangeDetails) => void`               |                | Fires before a page change with `details.reason` and `details.cancel()`                               |
| `@page-change-complete`  | `(page: number) => void`                                                   |                | Fires once scrolling or spring motion comes to rest on a page                                         |
| `@playing-change`        | `(playing: boolean, details: CarouselPlayingChangeDetails) => void`        |                | Fires before rotation starts or stops with `details.reason` and `details.cancel()`                    |

```vue
<JokiCarousel v-slot="{ playing }" aria-label="Featured products" loop>
  <JokiCarouselPlayToggle :aria-label="playing ? 'Stop slide rotation' : 'Start slide rotation'">
    {{ playing ? "Pause" : "Play" }}
  </JokiCarouselPlayToggle>
  <JokiCarouselViewport class="carousel-viewport">
    <JokiCarouselContent class="carousel-content">
      <JokiCarouselItem v-for="slide in slides" :key="slide.id" class="carousel-slide">
        {{ slide.title }}
      </JokiCarouselItem>
    </JokiCarouselContent>
  </JokiCarouselViewport>
  <JokiCarouselPrevious aria-label="Previous slide">Previous</JokiCarouselPrevious>
  <JokiCarouselNext aria-label="Next slide">Next</JokiCarouselNext>
  <JokiCarouselIndicatorGroup aria-label="Choose a slide">
    <JokiCarouselIndicator v-for="(slide, index) in slides" :key="slide.id" :aria-label="`Slide ${index + 1}`">
      {{ index + 1 }}
    </JokiCarouselIndicator>
  </JokiCarouselIndicatorGroup>
</JokiCarousel>
```

- `JokiCarousel` and `JokiCarouselPlayToggle` carry `data-state="idle" | "playing" | "paused"`.
  `JokiCarouselItem` and `JokiCarouselIndicator` carry `data-state="active" | "inactive"`.
- Slides outside the viewport receive `inert` and `aria-hidden="true"` (except a slide holding focus) so `Tab` reaches
  only visible slides. Each slide gets an automatic `"1 of N"` `aria-label` unless you supply `aria-label` or
  `aria-labelledby`.
- `JokiCarouselContent` sets `aria-live="polite"` while idle and `aria-live="off"` while rotating, and lays out via
  `display: var(--joki-carousel-display, flex)`.
- The root publishes `--joki-carousel-progress` (`0.0000` to `1.0000`) and `--joki-carousel-interval`, and each slide
  publishes `--joki-carousel-item-progress` (`-1.0000` to `1.0000`).
- `JokiCarouselPrevious`, `JokiCarouselNext`, `JokiCarouselIndicatorGroup`, `JokiCarouselIndicator`, and
  `JokiCarouselPlayToggle` can also render outside `JokiCarousel` by passing a shared `controller`.

### `JokiColorPicker`

Unstyled color picker around one CSS color string, with a 2D channel area, gamut-aware canvas painter, 1D channel
sliders, free-form and per-channel inputs, color swatch, EyeDropper button, preset swatches listbox, controller API,
`JokiPopover` composition, and `JokiField` / native form integration.

| Prop / event / expose | Type                                                                            | Default                          | Meaning                                                                             |
| --------------------- | ------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------- |
| `v-model`             | `string`                                                                        |                                  | Controlled CSS color value                                                          |
| `defaultValue`        | `string`                                                                        | black in `space`/`format`        | Initial value when uncontrolled, and the value restored on form reset               |
| `space`               | `"hsv" \| "hsl" \| "srgb" \| "oklch"`                                           | `"hsv"`                          | Color space edited by the parts (preserves hue across achromatic drags)             |
| `format`              | `ColorFormat`                                                                   | `"hex"` for `"hsv"`, else `space`| Output CSS format                                                                   |
| `gamut`               | `"srgb" \| "p3" \| false`                                                       | `"srgb"`                         | Display gamut enforced on output and snapped on commit (`false` allows any color)   |
| `disabled`            | `boolean`                                                                       | `false`                          | Disables every part and omits the hidden input from form submission                 |
| `readonly`            | `boolean`                                                                       | `false`                          | Keeps parts focusable and submitted while blocking changes                          |
| `required`            | `boolean`                                                                       | `false`                          | Marks the root and parts with `data-required`                                       |
| `name` / `form`       | `string`                                                                        |                                  | Name and form id for the internal `<input type="hidden">`                           |
| `controller`          | `ColorPickerController`                                                         |                                  | External controller from `createColorPickerController()` (`getValue`, `setValue`, `focus`) |
| `@value-change`       | `(value: string, details: ColorPickerValueChangeDetails) => void`               |                                  | Fires on each change with `details.reason`, `details.color`, and `details.cancel()` |
| `@value-commit`       | `(value: string, details: ColorPickerValueCommitDetails) => void`               |                                  | Fires once an interaction ends (pointer lift, key press, input/swatch commit, eye-dropper pick, or mid-drag lock) |
| `focus()` / `getValue()` / `setValue()` | exposed methods                                               |                                  | Focuses the area, slider thumb, or input; reads the value; or writes any CSS color  |

```vue
<JokiColorPicker aria-label="Background" default-value="#22c55e">
  <JokiPopover>
    <JokiPopoverTrigger aria-label="Background">
      <JokiColorPickerSwatch />
    </JokiPopoverTrigger>
    <JokiPopoverContent>
      <JokiColorPickerArea>
        <JokiColorPickerAreaThumb />
      </JokiColorPickerArea>
      <JokiColorPickerSlider channel="hue">
        <JokiColorPickerSliderThumb />
      </JokiColorPickerSlider>
      <JokiColorPickerInput aria-label="Color value" />
      <JokiColorPickerChannelInput channel="alpha" />
      <JokiColorPickerEyeDropper>Pick</JokiColorPickerEyeDropper>
      <JokiColorPickerSwatches aria-label="Presets">
        <JokiColorPickerSwatchItem value="#ef4444" />
        <JokiColorPickerSwatchItem value="#22c55e" />
        <JokiColorPickerSwatchItem value="#3b82f6" />
      </JokiColorPickerSwatches>
    </JokiPopoverContent>
  </JokiPopover>
</JokiColorPicker>
```

Parts:

- `JokiColorPickerArea` (`x`, `y`, `as`): 2D drag surface publishing `--joki-color-picker-area-background` for HSV/HSL.
- `JokiColorPickerAreaThumb` (`x`, `y`, `as`): `role="slider"` with `aria-roledescription="2D slider"`, 2D arrow/Shift/Page/Home/End keyboard control, and `--joki-color-picker-area-x`/`--joki-color-picker-area-y`.
- `JokiColorPickerAreaCanvas` (`x`, `y`): `<canvas aria-hidden="true">` painting `srgb` or `display-p3` gamut curves with 3x3 edge supersampling.
- `JokiColorPickerSlider` (`channel`, `orientation`, `as`): 1D channel track publishing `--joki-color-picker-slider-background`, `data-channel`, and `data-orientation`.
- `JokiColorPickerSliderThumb` (`channel`, `orientation`, `as`): `role="slider"` publishing `--joki-color-picker-slider-thumb-position`.
- `JokiColorPickerInput`: `<input type="text">` committing any CSS color on Enter (IME-guarded) or blur, reverting invalid text, consuming Escape only while dirty so clean Escape closes an enclosing `JokiPopover`, and adopting pre-hydration typed text on mount.
- `JokiColorPickerChannelInput` (`channel`): `<input type="number" inputmode="decimal">` editing a single channel in human units (`0..360` deg, `0..100` %, `0..255` RGB, `0..0.4` OKLCH chroma) and syncing back when unfocused.
- `JokiColorPickerSwatch` (`as`): `role="img"` live preview publishing `--joki-color-picker-color` and an accessible color name from `describeColor()`.
- `JokiColorPickerEyeDropper` (`as`): button opening `window.EyeDropper` with `AbortController` cleanup on lock or unmount; stays neutral during SSR and sets `disabled` + `data-unsupported` on unsupported browsers.
- `JokiColorPickerSwatches` (`as`): `role="listbox"` (`aria-orientation="horizontal"`) managing a single roving tab stop, 4-way RTL-aware non-wrapping arrow navigation, `Home`/`End`, and label typeahead.
- `JokiColorPickerSwatchItem` (`value`, `as` default `"div"`): `role="option"` preset matching the current color perceptually, setting `aria-selected` and `data-state="checked" | "unchecked"`, and writing `--joki-color-picker-color` only for valid CSS colors.
- The root publishes `--joki-color-picker-color`, connects to an enclosing `JokiField`, and emits native `input` during drags and `change` on commit.

### `JokiDateInput`

Locale-ordered segmented spinbuttons (`role="group"` containing `<input type="text" role="spinbutton">` segments and
`aria-hidden="true"` literal separators) that submit ISO dates (`YYYY-MM-DD`) or date-times (`YYYY-MM-DDTHH:mm[:ss]`)
through a hidden `<input>`.

| Prop / event      | Type                                                                       | Default      | Meaning                                                                                        |
| ----------------- | -------------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------- |
| `v-model`         | `string \| null`                                                           |              | Controlled ISO date or date-time value (`null` while empty or partly filled)                   |
| `defaultValue`    | `string \| null`                                                           |              | Initial value when uncontrolled, restored on form reset                                        |
| `granularity`     | `"day" \| "hour" \| "minute" \| "second"`                                  | `"day"`      | Smallest unit shown (`"day"` for date alone, or a time unit to include time segments)          |
| `hourCycle`       | `12 \| 24`                                                                 | locale       | Clock format when time segments are shown                                                      |
| `min` / `max`     | `string`                                                                   |              | Earliest and latest valid ISO date or date-time (a date-only bound compares by calendar date)  |
| `unavailable`     | `DateMatchers`                                                             |              | Disallowed dates (ISO string, `{ from, to }`, `{ weekday }`, `{ before }`, `{ after }`, or fn) |
| `locale`          | `string`                                                                   | page `[lang]` | Locale for segment order, separators, localized unit labels, and default clock                |
| `disabled`        | `boolean`                                                                  | `false`      | Disables all segments and the hidden input (also inherits `JokiField` and `<fieldset disabled>`) |
| `readonly`        | `boolean`                                                                  | `false`      | Keeps segments focusable while blocking edits and validation errors                            |
| `required`        | `boolean`                                                                  | `false`      | Blocks form submission when empty                                                              |
| `name` / `form`   | `string`                                                                   | `JokiField`  | Name and form association for the hidden `<input>`                                             |
| `controller`      | `DateInputController`                                                      |              | External controller from `createDateInputController()`                                         |
| `as`              | `PolymorphicAs`                                                                   | `"div"`      | Root element rendered for the group                                                            |
| `@value-change`   | `(value: string \| null, details: DateInputValueChangeDetails) => void`    |              | Cancelable value change (`"input-change" \| "step-key" \| "paste" \| "reset" \| "imperative"`) |

```vue
<JokiDateInput v-model="date" name="start" min="2026-01-01" max="2026-12-31" />
```

- Without slot content, `JokiDateInput` renders every segment in the locale's order with `JokiDateInputSegment`. Pass
  a default slot receiving `{ value, segments, disabled, readonly, required, invalid, empty }` for custom markup.
- The root carries `data-state="empty" | "partial" | "filled"` plus `data-empty`, `data-disabled`, `data-readonly`,
  `data-required`, and `data-invalid`. Each editable `JokiDateInputSegment` carries `data-state="empty" | "filled"`,
  `data-type`, `aria-label`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext` (`"Empty"` when
  empty), and `aria-invalid`.
- Typing digits fills each segment and auto-advances when complete (swallowing a trailing separator such as `/`),
  `ArrowLeft`/`ArrowRight` move between segments (swapped in RTL), `ArrowUp`/`ArrowDown` wrap by 1,
  `PageUp`/`PageDown` step by larger increments, `Home`/`End` jump to bounds, `Backspace` deletes or moves back,
  pasting parses ISO or locale dates, and `Enter` finishes typing and submits the form.
- Inside `JokiField`, clicking `JokiFieldLabel` focuses the first segment, and partial, out-of-range, required, or
  unavailable values report native constraint validation to `JokiFieldError`.

### `JokiDrawer`

A modal sheet built on `JokiDialog` and `usePresence`: opens on the native `<dialog>` in the top layer from any edge
and closes by a pointer swipe toward that edge, Escape, or a press on the backdrop.

| Prop / event   | Type                                       | Default    | Meaning                                                                                         |
| -------------- | ------------------------------------------ | ---------- | ----------------------------------------------------------------------------------------------- |
| `v-model:open` | `boolean`                                  |            | Controlled open state                                                                           |
| `defaultOpen`  | `boolean`                                  | `false`    | Initial open state when uncontrolled                                                            |
| `side`         | `"bottom" \| "top" \| "left" \| "right"`   | `"bottom"` | The edge the drawer slides from and swipes toward                                               |
| `dismissible`  | `boolean`                                  | `true`     | Whether Escape, backdrop click, and swipe close it; the trigger, Close and `open` always can    |

| `JokiDrawerContent` prop | Type      | Default | Meaning                                                                         |
| ------------------------ | --------- | ------- | ------------------------------------------------------------------------------- |
| `has-title`              | `boolean` | `false` | A `JokiDrawerTitle` is inside: the server HTML carries `aria-labelledby`        |
| `has-description`        | `boolean` | `false` | A `JokiDrawerDescription` is inside: the server HTML carries `aria-describedby` |

```vue
<JokiDrawer v-model:open="open" side="left">
  <JokiDrawerTrigger>Menu</JokiDrawerTrigger>
  <JokiDrawerContent class="sidebar-drawer" has-title>
    <JokiDrawerTitle>Navigation</JokiDrawerTitle>
    <nav>…</nav>
    <JokiDrawerClose>Close</JokiDrawerClose>
  </JokiDrawerContent>
</JokiDrawer>
```

- Shares `JokiDialog`'s focus management, scroll lock, nesting, and pre-hydration adoption.
- While dragging along `side`, `JokiDrawerContent` sets `data-dragging`, translates along the edge axis, and updates
  `--joki-drawer-progress` (`1` fully open to `0` closed). Both `JokiDrawerTrigger` and `JokiDrawerContent` carry
  `data-side`.
- Swiping past half the drawer's size or flicking past the velocity threshold closes it; a shorter slow swipe springs
  back. With `dismissible="false"`, swipes resist with rubber-band physics and spring back.
- Mark interactive regions that should not start a swipe with `data-no-drag`; text inputs, textareas, selects,
  contenteditable elements, and scrollable containers not at their start edge yield automatically.
- Exit animations and transitions on `JokiDrawerContent[data-state="closed"]` (and its `::backdrop`) finish before the
  native `<dialog>` closes, and leave immediately under `prefers-reduced-motion: reduce`.

### `JokiPopover`

| Prop / event         | Type                   | Default      | Meaning                                                                                      |
| -------------------- | ---------------------- | ------------ | -------------------------------------------------------------------------------------------- |
| `v-model:open`       | `boolean`              |              | Controlled open state                                                                        |
| `defaultOpen`        | `boolean`              | `false`      | Initial open state when uncontrolled                                                         |
| `placement`          | `PlacementOptions`     | `{}`         | Where the panel sits beside the trigger                                                      |
| `role`               | `"dialog" \| "region"` | `"dialog"`   | `region` for a non-modal part of the page                                                    |
| `focusOnOpen`        | `boolean`              | `true`     | Whether opening moves focus into the panel; `false` leaves focus on the page                 |
| `triggerTogglesOpen` | `boolean`              | `true`       | Whether a trigger press toggles `open`; `false` leaves the press to the owner's own listener |

An outside press or Escape closes the panel, and focus returns to the trigger.

Floating content parts (`JokiPopoverContent`, `JokiMenuContent`, `JokiSelectContent`, `JokiComboboxContent`, `JokiAutocompleteContent`, `JokiDatePickerContent`, `JokiTriggerMenuContent`) wait for CSS exit animations on `[data-state="closed"]` via `usePresence` before unmounting (or closing the native `<dialog>` on `JokiDialogContent`, `JokiAlertDialogContent`, and `JokiDrawerContent`), become `inert` while exiting, and accept `keepMounted` (`false` by default) to keep the closed panel in the DOM with `hidden`.

### `JokiHoverCard`

| Prop / event   | Type                                         | Default  | Meaning                                                                             |
| -------------- | -------------------------------------------- | -------- | ----------------------------------------------------------------------------------- |
| `v-model:open` | `boolean`                                    |          | Controlled open state                                                               |
| `defaultOpen`  | `boolean`                                    | `false`  | Initial open state when uncontrolled                                                |
| `placement`    | `PlacementOptions`                           | `{}`     | Where the card sits beside the trigger (defaults to `bottom`, `center`)             |
| `role`         | `"region" \| "dialog"`                       | `"region"` | Landmark role of the preview card                                                 |
| `openDelay`    | `number`               | `600`      | Milliseconds before resting hover or keyboard focus opens the card  |
| `closeDelay`   | `number`               | `300`      | Milliseconds before leaving the trigger and card closes it          |
| `disabled`     | `boolean`              | `false`    | Stops the card from opening while keeping the trigger working as a link |

`JokiHoverCardTrigger` renders an `<a>` by default (takes `as`) so clicking or pressing Enter follows the link.
Hovering with a pointer (touch is ignored) or moving keyboard focus onto the trigger opens `JokiHoverCardContent`
after its delay without stealing focus; moving across the pointer corridor into the card keeps it open, Tab flows
from the trigger into focusable controls inside the card and on to the next control after the trigger, focus leaving
or window blur closes the card, and Escape always dismisses it (WCAG 1.4.13). `JokiHoverCardContent` keeps itself
mounted with `data-state="closed"` while any CSS exit transition or animation finishes.

### `JokiMenu`

| Prop / event   | Type                  | Default | Meaning                                                                                          |
| -------------- | --------------------- | ------- | ------------------------------------------------------------------------------------------------ |
| `v-model:open` | `boolean`             |         | Controlled open state                                                                            |
| `defaultOpen`  | `boolean`             | `false` | Initial open state when uncontrolled                                                             |
| `placement`    | `PlacementOptions`    | `{}`    | Where the menu sits beside its anchor                                                            |
| `anchor`       | `PlacementAnchor`     | trigger | What the menu opens beside instead, such as an element or the point a context menu was opened at |
| `returnFocus`  | `HTMLElement \| null` | `null`  | Where focus returns on close for a menu without a `JokiMenuTrigger`                              |
| `disabled`     | `boolean`             | `false` | Prevents the trigger from opening the menu while keeping it focusable with `aria-disabled`       |
| `@action`      | `MenuActionHandler`   |         | Runs `(value, { signal }) => void \| PromiseLike<unknown>` for `JokiMenuItem` parts with `value` |

Arrow keys, Home and End move between enabled items, typing jumps to an item, Enter, Space, or a click activates it,
and Escape or Tab closes the menu. `JokiMenuTrigger` accepts `as` (`"button"`), `disabled`, and `focusableWhenDisabled`
(defaults to `false` standalone and `true` inside `JokiToolbar`, where it joins the toolbar's roving focus).
`JokiMenuItem` takes `value`, `disabled`, `closeOnSelect` (default `true`), and `as`, emits `select`, and passes
`{ disabled, pending, error }` to its default slot; choosing an item closes the menu unless `closeOnSelect` is `false`.
A disabled item stays focusable and carries `aria-disabled`.

When `JokiMenu` has an `@action` handler and a `JokiMenuItem` has a `value`, choosing that item calls
`@action(value, { signal })` (per-item `@select` still fires as well). If the handler returns a Promise, the item sets
`data-pending`, `aria-busy="true"`, and `aria-disabled="true"`, keeps the menu open, and ignores repeated presses until
it settles. Resolving closes the menu (when `closeOnSelect` is `true`); rejecting or throwing leaves the menu open and
sets `data-error` plus the slot's `error` on that item until the next press or close. Closing or unmounting the menu
while pending aborts `signal`.

Checkable menu items:

- `JokiMenuCheckboxItem` renders a `role="menuitemcheckbox"` item with `aria-checked` and
  `data-state="checked" | "unchecked"`. Bind `v-model` to control it or pass `defaultChecked` when uncontrolled;
  uncontrolled state persists across menu close and reopen (by position unless you pass a stable `value` key for
  items that are added, removed, or reordered). `closeOnSelect` defaults to `false` so the menu stays open while
  toggling filters, and the default slot receives `{ checked, disabled }`.
- `JokiMenuRadioGroup` renders a `role="group"` container for single-choice `JokiMenuRadioItem` options. Bind
  `v-model` (`string | null`) to control it or pass `defaultValue` when uncontrolled (pass a stable `name` key when
  groups are added, removed, or reordered); `disabled` disables every radio in the group, and the default slot receives
  `{ value, disabled }`.
- `JokiMenuRadioItem` requires `value` and renders a `role="menuitemradio"` item with `aria-checked` and
  `data-state="checked" | "unchecked"`. `closeOnSelect` defaults to `false`, and the default slot receives
  `{ checked, disabled }`.

A context menu has no trigger: open it with `v-model:open`, pass the pointer position as `anchor` (any object with
`getBoundingClientRect()`), and the element focus should return to as `returnFocus`.

### `JokiMenubar`

Groups `JokiMenu` instances into a WAI-ARIA `role="menubar"` with one roving tab stop, typeahead, RTL-aware arrow
navigation, cross-menu switching, and hover switching with a diagonal safe-area corridor.

| Prop / expose  | Type                         | Default        | Meaning                                                                                        |
| -------------- | ---------------------------- | -------------- | ---------------------------------------------------------------------------------------------- |
| `orientation`  | `"horizontal" \| "vertical"` | `"horizontal"` | Arrow-key axis and default side menus open on (`bottom` or inline end)                         |
| `loop`         | `boolean`                    | `true`         | Whether arrow keys wrap from the last trigger or open menu to the first                        |
| `disabled`     | `boolean`                    | `false`        | Disables every menu in the bar while keeping one tab stop and `aria-disabled` on triggers      |
| `as`           | `PolymorphicAs`                     | `"div"`        | Root element rendered for the `role="menubar"` container                                       |
| `focus()`      | `() => void`                 |                | Exposed method: moves focus to the trigger holding the menubar's tab stop                      |

Each `JokiMenuTrigger` inside `JokiMenubar` takes `role="menuitem"`, roving `tabindex`, `aria-haspopup="menu"`, and
`aria-expanded`, and names its `JokiMenuContent` via `aria-labelledby` unless the content supplies its own label.
`ArrowLeft` and `ArrowRight` (swapped right to left, or `ArrowUp`/`ArrowDown` when `vertical`), `Home`, `End`, and
typeahead move between triggers. `Enter`, `Space`, and `ArrowDown` (or the inline-forward arrow when `vertical`) open
the menu at its first item; `ArrowUp` opens at its last item. While a menu is open, moving across opens the next menu
at its first item (or focuses a disabled trigger), resting the pointer on another trigger switches menus without
closing on a subsequent click, `Escape` closes and returns focus to the trigger, and `Tab` / `Shift+Tab` closes the
menu and moves past or before the bar.

```vue
<JokiMenubar aria-label="Application">
  <JokiMenu>
    <JokiMenuTrigger>File</JokiMenuTrigger>
    <JokiMenuContent>
      <JokiMenuItem @select="newTab()">New Tab</JokiMenuItem>
      <JokiMenuItem @select="print()">Print…</JokiMenuItem>
    </JokiMenuContent>
  </JokiMenu>
  <JokiMenu>
    <JokiMenuTrigger>Edit</JokiMenuTrigger>
    <JokiMenuContent>
      <JokiMenuItem @select="undo()">Undo</JokiMenuItem>
      <JokiMenuItem disabled>Redo</JokiMenuItem>
    </JokiMenuContent>
  </JokiMenu>
</JokiMenubar>
```

### `JokiNavigationMenu`

Site navigation with dropdown panels on the WAI-ARIA disclosure navigation pattern (`<nav>` / `<ul>` / `<li>` / `<button aria-expanded>` / `<a>`, not `role="menu"`). Supports hover intent with a diagonal safe-area corridor, press opening, natural Tab flow, non-wrapping RTL-aware arrow keys, a shared animated viewport, an active/hover indicator, `keepMounted` / `hiddenUntilFound`, exit animations via `usePresence`, and nested navigation menus.

| Prop / event            | Type                                                        | Default        | Meaning                                                                             |
| ----------------------- | ----------------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------- |
| `v-model`               | `string \| null`                                            |                | Controlled open item value, or `null` when every panel is closed                    |
| `defaultValue`          | `string \| null`                                            | `null`         | Initial open item value when uncontrolled                                           |
| `openDelay`             | `number`                                                    | `50`           | Milliseconds the pointer rests on a trigger before opening from closed              |
| `closeDelay`            | `number`                                                    | `50`           | Milliseconds before a hover-opened panel closes after leaving trigger and panel     |
| `openOnHover`           | `boolean`                                                   | `true`         | Whether hovering a trigger opens its panel (`false` makes it click-only)            |
| `closeOnSelect`         | `boolean`                                                   | `true`         | Whether clicking a link closes the menu (overridable per `JokiNavigationMenuLink`)  |
| `orientation`           | `"horizontal" \| "vertical"`                                | `"horizontal"` | Arrow-key axis and default side panels open on                                      |
| `placement`             | `PlacementOptions`                                          |                | Default placement for standalone content and viewport panels (overridable per part) |
| `as`                    | `PolymorphicAs`                                                    | `"nav"` / `"div"` | Root element (`"div"` with `data-nested` when nested inside another menu's item) |
| `@value-change`         | `(value: string \| null, details: NavigationMenuValueChangeDetails)` |            | Fires before a value change with `details.reason` and `details.cancel()`            |
| `@open-change-complete` | `(open: boolean)`                                           |                | Fires after the menu finishes opening or closing (including exit animations)        |

Parts:

- `JokiNavigationMenuList` (`<ul>`), `JokiNavigationMenuItem` (`<li>`, optional `value`), `JokiNavigationMenuTrigger` (`<button>`, `disabled`, exposes `focus()`).
- `JokiNavigationMenuContent` (`<div>`, `placement`, `keepMounted`, `hiddenUntilFound`): renders inside `JokiNavigationMenuViewport` when present, or as its own top-layer popup anchored to its trigger otherwise. Carries `data-state="open" | "closed"` and `data-motion="from-start" | "from-end" | "to-start" | "to-end"` when switching items.
- `JokiNavigationMenuLink` (`<a>`, `current`, `closeOnSelect`): `current` sets `aria-current="page"` and `data-current`.
- `JokiNavigationMenuViewport` (`<div>`, `placement`): shared top-layer popup publishing `--joki-navigation-menu-viewport-width` and `--joki-navigation-menu-viewport-height`.
- `JokiNavigationMenuIndicator` (`<div>`, `followHover`): decorative (`aria-hidden="true"`) element publishing `--joki-navigation-menu-active-item-{left,right,top,bottom,width,height}` and `data-state="visible" | "hidden"` over the open trigger, hovered item (`followHover`), or `current` link.

```vue
<JokiNavigationMenu aria-label="Main">
  <JokiNavigationMenuList>
    <JokiNavigationMenuItem value="products">
      <JokiNavigationMenuTrigger>Products</JokiNavigationMenuTrigger>
      <JokiNavigationMenuContent>
        <JokiNavigationMenuLink href="/analytics">Analytics</JokiNavigationMenuLink>
        <JokiNavigationMenuLink href="/storage">Storage</JokiNavigationMenuLink>
      </JokiNavigationMenuContent>
    </JokiNavigationMenuItem>
    <JokiNavigationMenuItem value="pricing">
      <JokiNavigationMenuLink href="/pricing" current>Pricing</JokiNavigationMenuLink>
    </JokiNavigationMenuItem>
  </JokiNavigationMenuList>
  <JokiNavigationMenuIndicator />
  <JokiNavigationMenuViewport />
</JokiNavigationMenu>
```

### `JokiListbox`

An always-visible list of options (`role="listbox"`) for single or multiple selection with roving tabindex, arrow/`Home`/`End`/`PageUp`/`PageDown` navigation, typeahead, option groups, disabled/read-only states, form integration, and SSR hydration.

| Prop / event / expose | Type                                                                            | Default                          | Meaning                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `v-model`             | `string \| string[] \| null`                                                    |                                  | Controlled selected value (`string \| null` in single mode, `string[]` with `multiple`)                   |
| `defaultValue`        | `string \| readonly string[] \| null`                                           |                                  | Initial value when uncontrolled, and the value restored on form reset                                     |
| `multiple`            | `boolean`                                                                       | `false`                          | Enables multi-select (`aria-multiselectable="true"`), Shift ranges, and `Ctrl`/`Cmd`+`A`                  |
| `activation`          | `"automatic" \| "manual"`                                                       | `"automatic"` / `"manual"`       | Whether selection follows focus (`"automatic"`, single default) or waits for Space/Enter (multiple default) |
| `deselectable`        | `boolean`                                                                       | `false`                          | Whether pressing the selected option in single mode clears the selection to `null`                        |
| `orientation`         | `"vertical" \| "horizontal"`                                                    | `"vertical"`                     | Arrow-key axis; horizontal swaps `ArrowLeft` and `ArrowRight` in right-to-left text                       |
| `loop`                | `boolean`                                                                       | `true`                           | Whether arrow keys wrap from the last option to the first (Shift ranges never wrap)                       |
| `disabled`            | `boolean`                                                                       | `false`                          | Disables the listbox (also inherited from `JokiField` and ancestor `<fieldset disabled>`)                 |
| `readonly`            | `boolean`                                                                       | `false`                          | Keeps the listbox browsable and submitted while ignoring selection changes                                |
| `required`            | `boolean`                                                                       | `false`                          | Blocks form submission until at least one value is selected                                               |
| `name` / `form`       | `string`                                                                        |                                  | Form field name (inherited from `JokiField`) and optional external form id for hidden inputs              |
| `controller`          | `ListboxController`                                                             |                                  | External controller from `createListboxController()`                                                      |
| `as`                  | `PolymorphicAs`                                                                        | `"div"`                          | Root element rendered for the `role="listbox"` container                                                  |
| `@value-change`       | `(value, details: ListboxValueChangeDetails) => void`                           |                                  | Fires before a change with `details.reason` and `details.cancel()`                                        |
| `focus()` / `clear()` / `selectAll()` | exposed / controller methods                                    |                                  | Moves focus to the tab stop, clears the selection, or selects all enabled options in multiple mode        |

Parts:

- `JokiListboxOption` (`<div>`, takes `value`, optional `label` for typeahead, `disabled`, `as`): renders `role="option"` with `aria-selected`, `data-state="checked" | "unchecked"`, `data-highlighted`, and `data-disabled`; default slot receives `{ selected, highlighted, disabled }`.
- `JokiListboxOptionIndicator` (`<span>`, takes `keepMounted`, `as`): decorative check (`aria-hidden="true"`, excluded from accessible names and typeahead) mounted only while its option is selected unless `keepMounted` is set.
- `JokiListboxGroup` (`<div role="group">`) and `JokiListboxGroupLabel` (`<div>`): group options under an `aria-labelledby` heading; arrow keys and Shift ranges cross group boundaries seamlessly.

```vue
<JokiListbox v-model="toppings" multiple aria-label="Toppings" name="toppings">
  <JokiListboxGroup>
    <JokiListboxGroupLabel>Herbs</JokiListboxGroupLabel>
    <JokiListboxOption value="basil">
      <JokiListboxOptionIndicator>✓</JokiListboxOptionIndicator>
      Basil
    </JokiListboxOption>
    <JokiListboxOption value="garlic">
      <JokiListboxOptionIndicator>✓</JokiListboxOptionIndicator>
      Garlic
    </JokiListboxOption>
  </JokiListboxGroup>
</JokiListbox>
```

### `JokiSelect`

`JokiSelect` is generic over its items, `Item extends SelectItemData` (`{ value, label, disabled? }`).

| Prop / event   | Type                              | Default | Meaning                                                       |
| -------------- | --------------------------------- | ------- | ------------------------------------------------------------- |
| `v-model`      | `Item["value"] \| null`           |         | The chosen value; choosing the chosen option reports it again |
| `defaultValue` | `Item["value"] \| null`           | `null`  | Initial chosen value when uncontrolled, and form reset target |
| `items`        | `readonly Item[]`                 |         | The items the popup shows, already filtered by any search     |
| `searchable`   | `boolean`                         | `false` | Whether the popup has a `JokiSelectSearch` field              |
| `disabled`     | `boolean`                         | `false` | Prevents opening and excludes the control from form submission |
| `readonly`     | `boolean`                         | `false` | Keeps the trigger focusable and submittable while blocking changes |
| `required`     | `boolean`                         | `false` | Blocks form submission while `null` via native constraint validation |
| `name`         | `string`                          |         | Form field name submitted under the hidden input (inherits `JokiField`) |
| `form`         | `string`                          |         | Associates submission and validation inputs with a form id    |
| `itemToString` | `(value: Item["value"]) => string` | `String` | Serializes non-string values for native form submission       |
| `placement`    | `PlacementOptions`                | `{}`    | Where the popup sits beside the trigger                       |
| `@value-change` | `(value: Item["value"] \| null, details: CancelableChangeDetails)` |  | Fires before the chosen value changes; call `details.cancel()` to reject the change |
| `@open-change` | `(open: boolean, details: CancelableChangeDetails)` |         | Fires before the popup opens or closes; call `details.cancel()` to reject the change |
| `focus()`      | exposed method                    |         | Moves focus to `JokiSelectTrigger`                            |

`JokiSelect` supports both controlled (`v-model`) and uncontrolled (`default-value`) selection. `JokiSelectOption`
takes the `index` of its item in `items`. The select filters nothing itself: a searchable select binds
`JokiSelectSearch`'s `v-model` to its own query and passes the filtered list as `items`.

```vue
<JokiSelect v-model="model" :items="visible" searchable @open-change="query = ''">
  <JokiSelectTrigger aria-label="Ship">{{ chosen?.label }}</JokiSelectTrigger>
  <JokiSelectContent class="select-panel">
    <JokiSelectSearch v-model="query" aria-label="Search ships" />
    <JokiSelectList aria-label="Ship">
      <JokiSelectOption v-for="(option, index) in visible" :key="option.value" :index="index">
        {{ option.label }}
      </JokiSelectOption>
    </JokiSelectList>
  </JokiSelectContent>
</JokiSelect>
```

The default slot of every popup root, and of each trigger, receives `open`; `JokiCommand`'s receives `count`, `page`
and `pages`, and `JokiTabs`'s receives `value`, the selected tab's value.

### `JokiAutocomplete`

A free-text input (`role="combobox"`) whose typed text is the value, paired with a top-layer popup listbox of
suggestions. Unlike `JokiCombobox`, choosing a suggestion only fills its label into the text, and arbitrary typed text
stays in the field and submits directly under the input's `name`. `JokiAutocomplete` is generic over its items,
`Item extends AutocompleteItemData` (`{ value, label, keywords?, disabled? }`).

| Prop / event      | Type                                                             | Default      | Meaning                                                                                                        |
| ----------------- | ---------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------- |
| `v-model`         | `string`                                                         |              | Controlled text value (omit to run uncontrolled from `defaultValue`)                                           |
| `defaultValue`    | `string`                                                         | `""`         | Initial text when uncontrolled, and the value restored on native form reset                                    |
| `items`           | `readonly Item[]`                                                |              | Suggestions to filter and show in the popup                                                                    |
| `emptyItems`      | `readonly Item[]`                                                |              | Suggestions shown while the input is empty (for example, recent searches with `openOnFocus`)                   |
| `filter`          | `"contains" \| "startsWith" \| ((item, query) => boolean) \| false` | `"contains"` | How typing filters `items` (pass `false` for server-filtered results)                                          |
| `inlineComplete`  | `boolean`                                                        | `false`      | Completes the first prefix match after the caret (`aria-autocomplete="both"`) and previews on arrow keys       |
| `autoHighlight`   | `boolean`                                                        | `false`      | Highlights the first enabled match while typing so `Enter` picks it                                            |
| `openOnFocus`     | `boolean`                                                        | `false`      | Opens suggestions when the input receives focus or is clicked while closed                                     |
| `submitOnSelect`  | `boolean`                                                        | `false`      | Emits `submit` and submits the enclosing form when a suggestion is chosen                                      |
| `status`          | `"idle" \| "loading" \| "error"`                                 | `"idle"`     | Sets `aria-busy="true"` on the listbox while `"loading"` and surfaces in `JokiAutocompleteStatus` / `Empty`    |
| `loop`            | `boolean`                                                        | `true`       | Whether `ArrowDown` and `ArrowUp` wrap between the last and first enabled suggestions                          |
| `disabled`        | `boolean`                                                        | `false`      | Disables the input (also inherited from `JokiField` and ancestor `<fieldset disabled>`)                        |
| `readonly`        | `boolean`                                                        | `false`      | Keeps the input focusable and submittable while blocking edits and opening the popup                           |
| `required`        | `boolean`                                                        | `false`      | Blocks form submission while empty using native constraint validation                                          |
| `name`            | `string`                                                         |              | Form submission name placed directly on `JokiAutocompleteInput` (also inherited from `JokiField`)              |
| `placement`       | `PlacementOptions`                                               | `{}`         | Where the popup sits beside the input                                                                          |
| `@value-change`   | `(value: string, details)`                                       |              | Fires before the text changes; call `details.cancel()` to reject the change                                    |
| `@query-change`   | `(query: string, details)`                                       |              | Fires when the filter query changes (separate from inline-completion or arrow-preview text)                    |
| `@open-change`    | `(open: boolean, details: CancelableChangeDetails)`              |              | Fires before the popup opens or closes; call `details.cancel()` to reject the change                           |
| `@submit`         | `(value: string, details)`                                       |              | Fires on `Enter` with no highlight, or on pick with `submitOnSelect`; call `details.event?.preventDefault()`   |
| `@load-more`      | `()`                                                             |              | Fires when the highlight reaches the last enabled item (once per page, retrying after `"error"`)               |

- DOM focus stays on `JokiAutocompleteInput` while `ArrowDown` and `ArrowUp` move the highlight named by
  `aria-activedescendant`. `Home` and `End` remain available for editing the input text.
- With `inlineComplete`, typing at the end of the input selects the completion suffix after the caret, `ArrowDown` and
  `ArrowUp` preview suggestions without narrowing the filtered list, `ArrowRight` or `End` accepts the completion, and
  `Escape` reverts the unaccepted completion or preview and closes the popup.
- `Enter` fills in the highlighted suggestion without submitting the form unless `submitOnSelect` is enabled; with
  nothing highlighted, `Enter` closes the popup and submits the typed text.

```vue
<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiAutocomplete,
  JokiAutocompleteClear,
  JokiAutocompleteContent,
  JokiAutocompleteEmpty,
  JokiAutocompleteInput,
  JokiAutocompleteItem,
  JokiAutocompleteList,
  JokiAutocompleteTrigger,
} from "joki-ui";

const fruit = shallowRef("");
const fruits = [
  { value: "apple", label: "Apple" },
  { value: "lemon", label: "Lemon" },
  { value: "mango", label: "Mango" },
];
</script>

<template>
  <JokiAutocomplete v-model="fruit" :items="fruits" inline-complete name="fruit" v-slot="{ items }">
    <JokiAutocompleteInput aria-label="Fruit" />
    <JokiAutocompleteTrigger aria-label="Show fruits">▾</JokiAutocompleteTrigger>
    <JokiAutocompleteClear aria-label="Clear">×</JokiAutocompleteClear>
    <JokiAutocompleteContent>
      <JokiAutocompleteList aria-label="Fruit">
        <JokiAutocompleteItem v-for="(item, index) in items" :key="item.value" :index="index">
          {{ item.label }}
        </JokiAutocompleteItem>
      </JokiAutocompleteList>
      <JokiAutocompleteEmpty>No fruits found</JokiAutocompleteEmpty>
    </JokiAutocompleteContent>
  </JokiAutocomplete>
</template>
```

### `JokiCombobox`

An editable filter field (`role="combobox"`) with a top-layer popup listbox whose options can come from the server or a
local filter. `JokiCombobox` is generic over its items, `Item extends ComboboxItemData` (`{ value, label, disabled? }`).

| Prop / event      | Type                                         | Default  | Meaning                                                                                                   |
| ----------------- | -------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------- |
| `v-model`         | `Item["value"] \| null`                      | `null`   | The chosen value, or `null` when nothing is selected                                                      |
| `defaultValue`    | `Item["value"] \| null`                      | `null`   | Initial chosen value when uncontrolled                                                                    |
| `items`           | `readonly Item[]`                            |          | The items the popup shows, supplied by the app for the current text                                       |
| `status`          | `"idle" \| "loading" \| "error"`             | `"idle"` | Sets `aria-busy="true"` on the listbox while `"loading"` and surfaces in `JokiComboboxStatus` / `Empty`   |
| `itemToLabel`     | `(value: Item["value"]) => string`           |          | Resolves the label of a chosen value whose option is not rendered                                         |
| `autoHighlight`   | `boolean`                                    | `false`  | Highlights the first enabled match while typing                                                           |
| `loop`            | `boolean`                                    | `true`   | Whether arrow keys wrap between the last and first enabled options                                        |
| `disabled`        | `boolean`                                    | `false`  | Disables the combobox (also inherited from `JokiField` and ancestor `<fieldset disabled>`)                |
| `required`        | `boolean`                                    | `false`  | Blocks form submission until a value is chosen                                                            |
| `name`            | `string`                                     |          | Form field name (also inherited from `JokiField`) for hidden input submission                             |
| `placement`       | `PlacementOptions`                           | `{}`     | Where the popup sits beside the input                                                                     |
| `@query-change`   | `(query: string, details)`                   |          | Fires when text changes, with `details.reason` (`"input-change"`, `"item-press"`, `"escape-key"`, etc.)   |
| `@value-change`   | `(value: Item["value"] \| null, details: CancelableChangeDetails)` |        | Fires before the chosen value changes; call `details.cancel()` to reject the change                       |
| `@open-change`    | `(open: boolean, details: CancelableChangeDetails)` |          | Fires before the popup opens or closes; call `details.cancel()` to reject the change                      |
| `@load-more`      | `()`                                         |          | Fires when the highlight reaches the last enabled option (once per page, retrying after `"error"`)        |

- DOM focus stays on `JokiComboboxInput` while `ArrowDown`, `ArrowUp`, `Home`, and `End` move the highlight named by
  `aria-activedescendant`. Disabled options are skipped by keyboard and hover.
- Choosing an option remembers its label even if later server results omit it; `Escape` closes the popup, keeps focus
  in the input, reverts uncommitted text, and restores a value cleared by emptying the input during that open session.
  `Tab` or clicking outside closes without restoring a cleared value. When closed, `Escape` passes through to the page.
- Dynamic `items` changes preserve the highlight on the same item across reorders and clear it safely if removed so
  `aria-activedescendant` never dangles.
- `JokiComboboxStatus` is a polite live region carrying `data-status` and scoped slot props `{ status, count, loading, failed }`; `JokiComboboxEmpty` renders when `items` is empty with `data-status` and `{ status, loading, failed, query }`.
- `useAsyncOptions(load, { debounce, minLength, immediate })` provides a debounced, `AbortSignal`-canceling, paginated
  loader (`items`, `status`, `error`, `hasMore`, `setQuery`, `loadMore`, `reload`, `cancel`) ready to bind directly to
  `JokiCombobox`.

```vue
<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiCombobox,
  JokiComboboxContent,
  JokiComboboxEmpty,
  JokiComboboxInput,
  JokiComboboxList,
  JokiComboboxOption,
  JokiComboboxStatus,
  useAsyncOptions,
} from "joki-ui";

const parentId = shallowRef<string | null>("JOKI-9");
const issues = useAsyncOptions(async (query, { signal, page }) => {
  const res = await fetch(`/api/issues?q=${encodeURIComponent(query)}&page=${page}`, { signal });
  return res.json();
});
</script>

<template>
  <JokiCombobox
    v-model="parentId"
    :items="issues.items"
    :status="issues.status"
    :item-to-label="(id) => (id === 'JOKI-9' ? 'JOKI-9: Components' : id)"
    @query-change="(q, { reason }) => reason === 'input-change' && issues.setQuery(q)"
    @load-more="issues.loadMore()"
  >
    <JokiComboboxInput aria-label="Parent issue" />
    <JokiComboboxContent>
      <JokiComboboxStatus />
      <JokiComboboxList aria-label="Parent issue">
        <JokiComboboxOption v-for="(issue, index) in issues.items" :key="issue.value" :index="index">
          {{ issue.label }}
        </JokiComboboxOption>
      </JokiComboboxList>
      <JokiComboboxEmpty />
    </JokiComboboxContent>
  </JokiCombobox>
</template>
```

### `JokiCommand`

A filter field over a list of results that is always shown, with no popup: a command palette, or the results of a
site search inside a dialog. `JokiCommand` is generic over its items, `Item extends CommandItemData`
(`{ label, disabled?, page? }`).

| Prop / event    | Type                                                                 | Default | Meaning                                                                           |
| --------------- | -------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------- |
| `items`         | `readonly Item[]`                                                    |         | The results the list shows for the active page, already filtered by the app       |
| `loop`          | `boolean`                                                            | `true`  | Whether the arrow keys wrap from the last result to the first                     |
| `v-model:pages` | `readonly string[]`                                                  |         | Controlled stack of open pages, from the first opened page to the current one     |
| `defaultPages`  | `readonly string[]`                                                  | `[]`    | Initial stack of open pages when uncontrolled                                     |
| `@select`       | `(item: Item)`                                                       |         | A leaf result (one without a `page`) was chosen, with Enter or a click            |
| `@pages-change` | `(pages: string[], details: CommandPagesChangeDetails)`              |         | Fires before the page stack changes, with `details.reason` and `details.cancel()` |
| `focus()`       | exposed method                                                       |         | Moves focus to `JokiCommandInput`                                                 |

The command filters nothing itself: bind `JokiCommandInput`'s `v-model` to your own query, and pass the results for the
current page as `items`. `JokiCommandItem` takes the `index` of its item in `items`, also inside a group. Setting
`page` on an item in `items` opens that page instead of emitting `select`.

DOM focus stays in the field, a `combobox` whose `aria-activedescendant` names the highlighted result. ArrowDown and
ArrowUp move the highlight, Home and End jump to the first and the last result, and disabled results are skipped.
Enter chooses the highlighted result; an Enter, Escape or Backspace that ends an input method composition does nothing.
Choosing a command with a `page` opens that page on the stack, saves the current query, empties the field and
highlights the best match. `Backspace` in an empty field pops the page and restores that page's text. `Escape` empties
the field first; pressed again with an empty field on a nested page, it pops the page and restores that page's text;
pressed at the root with an empty field, Escape is left to the page, such as to close the dialog the command sits in.
`@pages-change` reports `details.reason` (`"item-press"`, `"back"`, or `"escape-key"`), and calling `details.cancel()`
keeps the stack and query unchanged. Each new `items` array or page change highlights its first enabled result, so Enter
chooses the best match. The pointer highlights the result it moves onto, but not when the list changes or scrolls under
a pointer that rests on it, and a finger never highlights.

- `JokiCommandList` is the `listbox`; give it an `aria-label`. Each `JokiCommandItem` is an `option`, with
  `aria-selected` and `data-highlighted` on the highlighted one.
- `JokiCommandGroup` is a `group` named by the `JokiCommandGroupLabel` inside it.
- `JokiCommandPage` renders its slot only while its `value` is the active page (omit `value` for the root page), with
  no wrapper element.
- `JokiCommandEmpty` renders only while `items` is empty. Place it outside the list.
- `JokiCommandStatus` is a polite live region with the count (`5 results` at root, `theme: 3 results` on a nested page)
  unless its slot, which receives `{ count, page, pages }`, says otherwise. Keep it in the page, hidden visually if you
  like but not with `display: none`, so screen readers say each new count and page.

```vue
<JokiCommand v-model:pages="pages" :items="results" @select="(result) => go(result.path)">
  <JokiCommandInput v-model="query" aria-label="Search" />
  <JokiCommandStatus class="sr-only" v-slot="{ count, page }">
    {{ page ? `${page}: ${count} commands` : `${count} results` }}
  </JokiCommandStatus>
  <JokiCommandList aria-label="Results">
    <JokiCommandItem v-for="(result, index) in results" :key="result.id" :index="index">
      {{ result.label }}
    </JokiCommandItem>
  </JokiCommandList>
  <JokiCommandEmpty>No results</JokiCommandEmpty>
</JokiCommand>
```

### `JokiCollapsible`

| Prop / event   | Type      | Default | Meaning                                                                |
| -------------- | --------- | ------- | ---------------------------------------------------------------------- |
| `v-model:open` | `boolean` |         | Controlled open state                                                  |
| `defaultOpen`  | `boolean` | `false` | Initial open state when uncontrolled                                   |
| `disabled`     | `boolean` | `false` | Whether a press on the trigger is ignored; the trigger stays focusable |

`JokiCollapsible` renders the browser's own `<details>`, `JokiCollapsibleTrigger` its `<summary>`, and
`JokiCollapsiblePanel` a `<div>` (or the element `as` names) for the content. The browser opens and closes it, so a
server-rendered page works before hydration, and the browser opens a closed one when a link's fragment, or find in page
in a browser that searches closed `<details>`, reaches text inside; `v-model:open` reports each change. The summary
needs no `aria-expanded`: the browser exposes the `<details>`'s state as its own. A `<details>` that the page opens or
closes before hydration stays as it is, and `open` takes its state on mount.

A disabled trigger carries `aria-disabled` and `data-disabled`. `disabled` stops only the trigger: `v-model:open`, find
in page and a fragment still open the panel.

The `<details>` carries `--joki-collapsible-panel-height`, the panel's height in pixels, for an open and close animation of the
`<details>`'s content box. The closed panel is measured just before a click on the summary or `v-model:open` opens
it; while open, a `ResizeObserver` follows its size. Mounting reads no layout, so a page with many collapsibles
hydrates without a forced style and layout pass for each:

```css
.shipping::details-content {
  height: 0;
  overflow: clip;
  transition: height 0.2s, content-visibility 0.2s allow-discrete;
}
.shipping[open]::details-content {
  height: var(--joki-collapsible-panel-height, auto);
}
```

Keep the panel at its own height: the variable measures it. Before hydration the variable is unset, so the `auto`
fallback opens the panel without a transition. A panel that the browser opens itself, for find in page or a link's
fragment, is not measured first: it opens towards the height last measured, which the `ResizeObserver` then corrects,
or without a transition when it was never measured.

### `JokiTabs`

| Prop / event       | Type                         | Default        | Meaning                                                                             |
| ------------------ | ---------------------------- | -------------- | ----------------------------------------------------------------------------------- |
| `v-model`          | `string`                     |                | Controlled selected tab value                                                       |
| `defaultValue`     | `string`                     |                | Initial selected tab when uncontrolled; falls back to the first enabled tab         |
| `orientation`      | `"horizontal" \| "vertical"` | `"horizontal"` | Which arrow keys move between tabs: Left and Right, or Up and Down                  |
| `activation`       | `"automatic" \| "manual"`    | `"automatic"`  | `manual` moves focus with the arrows and selects on Enter, Space or click |
| `loop`             | `boolean`                    | `true`         | Whether the arrows wrap from the last tab to the first                    |
| `hiddenUntilFound` | `boolean`                    | `false`        | Hides the other panels with `hidden="until-found"`                        |
| `focus()`          | exposed method               |                | Moves focus to the active tab stop                                        |

`JokiTabsTab` takes the `value` that pairs it with the `JokiTabsPanel` of the same `value`, `disabled`, and `as`.
Arrow keys, Home and End move between the enabled tabs, swapped right to left, and skip disabled ones; a disabled tab
never selects. Tab lands on the selected tab, and Tab again moves into its panel, which is a tab stop. With `as="a"`,
a tab is a link to its panel, so it works before hydration; once hydrated, a click selects the tab without following
the link. A `value` is fixed for the life of its tab and its panel: give them a `:key` to change it.

```vue
<JokiTabs v-model="manager">
  <JokiTabsList aria-label="Package manager">
    <JokiTabsTab v-for="item in managers" :key="item.value" :value="item.value">{{ item.label }}</JokiTabsTab>
  </JokiTabsList>
  <JokiTabsPanel v-for="item in managers" :key="item.value" :value="item.value">
    <pre><code>{{ item.command }}</code></pre>
  </JokiTabsPanel>
</JokiTabs>
```

Every panel stays rendered, the server's HTML included: the panels of the tabs that aren't selected carry `hidden`,
so find in page, search engines and copies of the page read them all. With `hiddenUntilFound`, a find-in-page match in
a hidden panel shows it and selects its tab. `JokiTabsPanel` takes `hiddenUntilFound` too, which overrides the
tabs'.

Hydration adopts the tab the page's HTML shows selected: the server's choice, or one a script in the page changed
before hydration, such as [`selectTabsOnInput`](#before-hydration-joki-uiearly). Such a script sets, on each tab, `aria-selected`, `tabindex` (`0` on the selected tab, `-1` on the
others) and `data-state`, and on each panel `hidden` and `data-state`, as the tabs render them; each tab carries its
value in `data-value`. Once mounted, the tabs report the adopted value through `v-model`.

A bound value that none of the group's tabs has leaves the selection as it is.

#### A choice shared by tab groups

`useSyncedChoice(key, { storage })` returns a ref that every caller with the same `key` shares on the page. Bind it to
the `v-model` of each tab group that shows the same choice, such as the package manager in each code group of a docs
page: choosing a tab in one group selects it in the others, and a group without that tab keeps its own. `storage` is
`localStorage` by default, which remembers the choice across pages and visits, or `null` to share it on the page only.
A choice another tab of the browser stores arrives in the open page too.

```vue
<script setup lang="ts">
import { JokiTabs, JokiTabsList, JokiTabsPanel, JokiTabsTab, useSyncedChoice } from "joki-ui";

const manager = useSyncedChoice("docs-tabs:package-manager");
</script>

<template>
  <JokiTabs v-model="manager">
    <JokiTabsList aria-label="Package manager">
      <JokiTabsTab v-for="item in managers" :key="item.value" :value="item.value">{{ item.label }}</JokiTabsTab>
    </JokiTabsList>
    <JokiTabsPanel v-for="item in managers" :key="item.value" :value="item.value">
      <pre><code>{{ item.command }}</code></pre>
    </JokiTabsPanel>
  </JokiTabs>
</template>
```

The server cannot read the browser's storage, so the choice is `undefined` while the page renders and hydrates, and
the tabs show the server's tab, or the one a script selected before hydration, without a mismatch. Once the page has
mounted, the ref reads the stored value and every bound group switches to it. From then on, each new choice is stored
under `key`; the tab a group adopts at hydration is never stored, so it does not overwrite the reader's choice.

### `JokiNumberInput`

Locale-formatted numeric input with `role="spinbutton"`, keyboard modifiers, press-and-hold stepper buttons, optional
mouse wheel stepping, `JokiField` integration, and a hidden native input that submits the unformatted number.

| Prop / event     | Type                         | Default   | Meaning                                                                                                   |
| ---------------- | ---------------------------- | --------- | --------------------------------------------------------------------------------------------------------- |
| `v-model`        | `number \| null`             |           | Controlled numeric value, or `null` when empty                                                            |
| `defaultValue`   | `number \| null`             | `null`    | Initial value when uncontrolled; restored on form reset                                                   |
| `min` / `max`    | `number`                     | `±∞`      | Bounds clamped on commit and reached with `Home` / `End` when finite                                      |
| `step`           | `number`                     | `1`       | Step interval (percent formats default to the smallest shown percent unit)                                |
| `largeStep`      | `number`                     | `step*10` | Step for `Shift+Arrow`, `Shift+Button`, `Shift+Wheel`, `PageUp`, and `PageDown`                           |
| `smallStep`      | `number`                     | `step/10` | Fine step for `Alt+Arrow`, `Alt+Button`, and `Alt+Wheel`                                                  |
| `format`         | `Intl.NumberFormatOptions`   |           | Display and parse format (e.g. currency, percent, units)                                                  |
| `locale`         | `string`                     | page lang | BCP 47 locale tag; server HTML uses `en-US` until mount adopts `[lang]` or browser locale                 |
| `wheel`          | `boolean`                    | `false`   | Steps with the mouse wheel while the input has focus                                                      |
| `disabled`       | `boolean`                    | `false`   | Disables the field and excludes it from form submission (also inherited from `JokiField` / `<fieldset>`)  |
| `readonly`       | `boolean`                    | `false`   | Keeps the field focusable and submitted while ignoring user edits and steps                               |
| `required`       | `boolean`                    | `false`   | Blocks form submission while empty                                                                        |
| `name` / `form`  | `string`                     |           | Submitted on the hidden `<input type="hidden">` as raw numeric text; `name` inherits from `JokiField`     |
| `as`             | `PolymorphicAs`                     | `"div"`   | Element rendered for the root (`JokiNumberInputIncrement` and `JokiNumberInputDecrement` default to `"button"`) |
| `@value-change`  | `(value, details) => void`   |           | Fires on valid edits and steps; call `details.cancel()` to reject the change                              |
| `@value-commit`  | `(value, details) => void`   |           | Fires once when an interaction settles (blur, `Enter`, key release, button release, or wheel pause)       |

- `JokiNumberInput` exposes `focus()`.
- Parts set `data-disabled`, `data-readonly`, and `data-required`; stepper buttons omit themselves from the tab order (`tabindex="-1"`) and set `data-at-bound` at `min` / `max`.

### `JokiField`

Ties a form control to its label, description and error messages, and groups related fields under a legend with
`JokiFieldSet`.

| `JokiField` prop | Type      | Default     | Meaning                                                                                        |
| ---------------- | --------- | ----------- | ---------------------------------------------------------------------------------------------- |
| `as`             | `PolymorphicAs`  | `"div"`     | Element rendered for the field wrapper                                                         |
| `name`           | `string`  |             | Name forwarded to `JokiFieldControl` or a discovered native control that has no `name`         |
| `disabled`       | `boolean` | `false`     | Disables the field and its control; also inherited from any ancestor `JokiFieldSet` or `<fieldset disabled>` |
| `invalid`        | `boolean` | `undefined` | `true` shows errors immediately, `false` hides browser errors, omitted uses Constraint Validation |

| Part                   | Element      | Props / meaning                                                                                                     |
| ---------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------- |
| `JokiFieldLabel`       | `<label>`    | Names the control (`for` and `aria-labelledby`). Outside a `JokiField`, renders a plain `<label>` that can wrap one |
| `JokiFieldControl`     | `<input>`    | Native control (`as="textarea"`, `as="select"`, etc.) wired with `id`, `name`, `disabled`, `aria-describedby`, `aria-invalid` |
| `JokiFieldDescription` | `<p>`        | Describes its `JokiField` (`aria-describedby`), or its enclosing `JokiFieldSet` when placed outside any `JokiField` |
| `JokiFieldError`       | `<div>`      | Shown when the field is invalid; `match` takes `boolean` or a `ValidityState` key (`"valueMissing"`, `"typeMismatch"`, …). Without slot content, renders the browser's `validationMessage` |
| `JokiFieldSet`         | `<fieldset>` | `disabled` disables controls inside and excludes them from form submission; marks nested field parts `data-disabled` |
| `JokiFieldLegend`      | `<legend>`   | Names its `JokiFieldSet`; throws outside `JokiFieldSet`                                                             |

```vue
<JokiFieldSet :disabled="locked">
  <JokiFieldLegend>Account</JokiFieldLegend>
  <JokiFieldDescription>Used for notifications.</JokiFieldDescription>
  <JokiField name="email">
    <JokiFieldLabel>Email</JokiFieldLabel>
    <JokiFieldControl type="email" required />
    <JokiFieldDescription>We never share it.</JokiFieldDescription>
    <JokiFieldError match="valueMissing">Email is required.</JokiFieldError>
    <JokiFieldError match="typeMismatch">Enter a valid email address.</JokiFieldError>
  </JokiField>
</JokiFieldSet>
```

- With native Constraint Validation (`invalid` omitted), errors stay hidden until the form attempts to submit; when an
  error is rendered in the page, `JokiField` prevents the browser's tooltip, focuses the first invalid control, updates
  validity as the value changes (by typing or script), and hides errors again on form `reset`.
- Works with `JokiFieldControl`, plain native `<input>` / `<textarea>` / `<select>` elements (wired automatically or via
  `JokiField`'s default slot props `{ disabled, invalid, valid, required, focused, controlId, describedBy }`), and
  `JokiSelect` (which consumes `useFieldControl()` automatically for its `id`, `disabled`, `aria-labelledby`,
  `aria-describedby` and `aria-invalid`). Plain `<button>` controls without a `role` (such as `JokiFileInputTrigger`)
  combine the field's label and their own text in `aria-labelledby` and activate when `JokiFieldLabel` is clicked.
  Custom form controls can call `useFieldControl()` to wire into `JokiField`.
- Field parts carry `data-disabled`, `data-required`, `data-focused`, `data-invalid` and `data-valid` as state selectors.

### `JokiFileInput`

File picker, drag-and-drop dropzone, clipboard paste handler, file validation with rejection reporting, roving-focus
attachments list, and a hidden native `<input type="file">` for form submission, constraint validation, and reset.

| Prop / event    | Type                                                                       | Default | Meaning                                                                                               |
| --------------- | -------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------- |
| `v-model`       | `readonly File[]`                                                          |         | Controlled list of selected files                                                                     |
| `defaultValue`  | `readonly File[]`                                                          | `[]`    | Initial files when uncontrolled, and the value restored on form reset                                 |
| `accept`        | `string \| readonly string[]`                                              |         | Accepted MIME types, wildcards (`"image/*"`), or extensions (`".pdf"`)                                |
| `multiple`      | `boolean`                                                                  | `false` | Appends accepted files up to `maxFiles`; when `false`, a new accepted file replaces the current one   |
| `directory`     | `boolean`                                                                  | `false` | Picks whole folders (`webkitdirectory`); implies `multiple`                                           |
| `maxFiles`      | `number`                                                                   |         | Maximum total accepted files (counts existing files when `multiple` is `true`)                        |
| `maxSize` / `minSize` | `number`                                                             |         | Maximum / minimum file size in bytes                                                                  |
| `validate`      | `(file: File, batch: { accepted: readonly File[] }) => string \| null \| undefined \| void` | | Custom validator returning a rejection reason string                                    |
| `capture`       | `boolean \| "user" \| "environment"`                                       |         | Mobile camera capture attribute on the hidden native file input                                       |
| `name` / `form` | `string`                                                                   |         | Form field name (falls back to `JokiField`'s `name`) and external `<form>` id                         |
| `required` / `disabled` | `boolean`                                                          | `false` | Constraint validation and disabling (also inherited from `JokiField` and `<fieldset disabled>`)       |
| `announcement`  | `(change: FileInputChange) => string \| null \| undefined`                 |         | Overrides the polite live-region announcement; return `null` to silence                               |
| `controller`    | `FileInputController`                                                      |         | External controller from `createFileInputController()`                                                |
| `@value-change` | `(value: File[], details: FileInputValueChangeDetails)`                    |         | Fires before changes with `reason`, `added`, `removed`, `rejected`, and `details.cancel()`            |
| `@reject`       | `(rejected: FileRejection[], details: FileInputRejectDetails)`             |         | Fires after `@value-change` whenever any file fails validation, even when none are accepted           |

| Part                      | Element    | Props / behavior                                                                                                     |
| ------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------- |
| `JokiFileInputTrigger`    | `<button>` | Opens the native picker; wires into `JokiField` (label + button text name it, description and error describe it)     |
| `JokiFileInputDropzone`   | `<div>`    | Handles drops (`target="element" \| "document"`) and pastes (`pasteTarget`); sets `data-dragging`, `data-drag-accept`, `data-drag-reject`, `data-disabled` |
| `JokiFileInputList`       | `<div>`    | `role="list"` container exposing `{ value, disabled, required, dragging }`                                           |
| `JokiFileInputItem`       | `<div>`    | `role="listitem"` (`file` prop) with one roving tab stop, arrow/`Home`/`End` navigation, and `Backspace`/`Delete` removal |
| `JokiFileInputItemRemove` | `<button>` | Out-of-tab-order (`tabindex="-1"`) remove button named `Remove <file.name>`; transfers focus on removal              |

```vue
<JokiField name="attachments">
  <JokiFieldLabel>Attachments</JokiFieldLabel>
  <JokiFileInput v-model="files" accept="image/*,.pdf" multiple :max-files="3" :max-size="1_000_000" required>
    <JokiFileInputDropzone v-slot="{ dragging }" role="group" aria-label="Drop files">
      <span>{{ dragging ? "Release to add" : "Drop files here" }}</span>
      <JokiFileInputTrigger>Browse files</JokiFileInputTrigger>
    </JokiFileInputDropzone>
    <JokiFileInputList aria-label="Attached files">
      <JokiFileInputItem v-for="file in files" :key="file.name" :file="file">
        <span>{{ file.name }}</span>
        <JokiFileInputItemRemove>×</JokiFileInputItemRemove>
      </JokiFileInputItem>
    </JokiFileInputList>
  </JokiFileInput>
  <JokiFieldDescription>Images or PDFs, up to 1 MB.</JokiFieldDescription>
  <JokiFieldError>Add at least one file.</JokiFieldError>
</JokiField>
```

- Exposes `getValue()`, `setValue(files)`, `addFiles(files)`, `removeFile(file)`, `clear()`, `open()`, `focus()`, and `isDragging()` on `JokiFileInput` and on controllers from `createFileInputController()`, and `focus()` on `JokiFileInputTrigger`.
- Helper export: `fileRelativePath(file)`.

### `JokiInput`

A native `<input>` wired to an enclosing `JokiField` through `useFieldControl()`, paired with `JokiInputGroup` and `JokiInputClear`.

| Prop / event    | Type                                                              | Default | Meaning                                                                            |
| --------------- | ----------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------- |
| `v-model`       | `string`                                                          |         | Controlled value (supports `v-model.trim`)                                         |
| `defaultValue`  | `string`                                                          |         | Initial value when uncontrolled, and the value restored on form reset              |
| `disabled`      | `boolean`                                                         | `false` | Disables the input (also inherited from `JokiField` and `<fieldset disabled>`)     |
| `readonly`      | `boolean`                                                         | `false` | Keeps the input focusable and submitted while preventing edits                     |
| `required`      | `boolean`                                                         | `false` | Marks the input and its `JokiFieldLabel` required                                  |
| `name` / `id`   | `string`                                                          |         | Overrides the `name` or `id` inherited from `JokiField`                            |
| `@value-change` | `(value: string, details: InputValueChangeDetails)`               |         | Fires before changes with `details.reason` (`"input-change"`, `"clear-press"`, `"reset"`, `"imperative"`) and `details.cancel()` |

```vue
<JokiField name="website">
  <JokiFieldLabel>Website</JokiFieldLabel>
  <JokiInputGroup>
    <span>https://</span>
    <JokiInput v-model="website" />
    <JokiInputClear aria-label="Clear website">×</JokiInputClear>
  </JokiInputGroup>
</JokiField>
```

- `JokiInput` automatically receives `id`, `name`, `aria-labelledby`, `aria-describedby`, `aria-invalid`, `disabled`, and `data-*` attributes (`data-filled`, `data-disabled`, `data-readonly`, `data-required`, `data-focused`, `data-invalid`, `data-valid`) from `JokiField`, adopts pre-hydration user input, and exposes `focus()`, `clear()`, `setValue(value)`, and `getValue()`.
- `JokiInputGroup` (`<div>` by default, takes `as`) forwards clicks on non-interactive adornments to focus the inner `<input>` or `<textarea>` and sets `data-filled`, `data-disabled`, and `data-readonly`. When a `JokiInputClear` is composed inside it, pressing Escape clears a filled input first and marks the event default-prevented so enclosing dialogs hear the next Escape.
- `JokiInputClear` (`<button type="button">` by default, takes `as`) renders only while the input has text and is neither disabled nor readonly. Clicking it empties the input, dispatches native `input` and `change` events, reports `"clear-press"`, and restores focus to the input. Throws `<JokiInputClear> must be used inside <JokiInputGroup>` outside a group.

### `JokiLabel`

A native `<label>` that names and activates both native form controls (by `for` or wrapping) and custom non-native
controls such as `JokiRadioGroup`, `JokiSlider`, `JokiCheckboxGroup`, `JokiSwitch`, `JokiSelect`, and
`JokiNumberInput`.

| Prop  | Type     | Default   | Meaning                                                                  |
| ----- | -------- | --------- | ------------------------------------------------------------------------ |
| `for` | `string` |           | Id of the native or custom control to name and activate                  |
| `as`  | `PolymorphicAs` | `"label"` | Element rendered for the label (`as="span"` still names and activates)   |

```vue
<JokiLabel for="plan">Plan</JokiLabel>
<JokiRadioGroup id="plan" default-value="pro">
  <JokiRadio value="free">Free</JokiRadio>
  <JokiRadio value="pro">Pro</JokiRadio>
</JokiRadioGroup>
```

- When pointing at or wrapping a native labelable element, `JokiLabel` defers to the browser's built-in `<label>`
  association.
- For custom controls a native `<label>` cannot reach (or when rendered with a non-`<label>` `as` tag), `JokiLabel`
  wires `aria-labelledby` in document order, preserves any author-supplied `aria-label` or `aria-labelledby`, picks up
  controls rendered after it, and focuses or activates the control on click unless it is disabled or the click lands
  inside the control or an interactive descendant such as a link.
- Prevents double-clicking the label text from selecting it while keeping text selection inside wrapped inputs.

### `JokiOtpInput`

One-time code input built on a single invisible native `<input type="text">` overlaid across decorative
`aria-hidden="true"` slots (`JokiOtpInputGroup`, `JokiOtpInputSlot`, `JokiOtpInputSeparator`). Keeps a single Tab
stop, one screen-reader textbox announcement, native SMS `autocomplete="one-time-code"` autofill, browser undo/redo,
formatted paste, RTL arrow navigation, HTML5 constraint validation, and `JokiField` wiring.

| Prop / event     | Type                                                                 | Default                    | Meaning                                                                                     |
| ---------------- | -------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------- |
| `v-model`        | `string`                                                             |                            | Controlled code value                                                                       |
| `defaultValue`   | `string`                                                             | `""`                       | Initial uncontrolled value and form reset target                                            |
| `length`         | `number`                                                             | `6`                        | Number of slots (sets both `minlength` and `maxlength`)                                     |
| `pattern`        | `"digits" \| "letters" \| "alphanumeric" \| RegExp`                  | `"digits"`                 | Allowed character pattern; anything else typed or pasted is ignored                         |
| `inputmode`      | `"numeric" \| "text" \| "decimal" \| "tel" \| "none"`                | `"numeric"` / `"text"`     | Virtual keyboard hint (`"numeric"` for `"digits"`, `"text"` otherwise)                      |
| `textAlign`      | `"start" \| "center" \| "end"`                                       | `"start"`                  | Anchor alignment for browser popups such as mobile paste menus                              |
| `mask`           | `boolean \| string`                                                  | `false`                    | Visually masks filled slots (`"•"` when `true`, or custom string) while keeping `type="text"` |
| `autocomplete`   | `string`                                                             | `"one-time-code"`          | Input `autocomplete` attribute                                                              |
| `disabled`       | `boolean`                                                            | `false`                    | Disables the control                                                                        |
| `readonly`       | `boolean`                                                            | `false`                    | Focusable and submitted, but cannot be edited                                               |
| `required`       | `boolean`                                                            | `false`                    | Requires a complete code before form submission                                             |
| `name` / `form`  | `string`                                                             |                            | Native form submission name and external form id                                            |
| `controller`     | `OtpInputController`                                                 |                            | External controller from `createOtpInputController()`                                       |
| `as`             | `PolymorphicAs`                                                             | `"div"`                    | Element rendered for the root (`Group`, `Slot`, `Separator` also take `as`)                 |
| `@value-change`  | `(value: string, details: OtpInputValueChangeDetails) => void`       |                            | Cancelable change event (`details.reason`, `details.cancel()`)                              |
| `@complete`      | `(value: string, details: OtpInputCompleteDetails) => void`          |                            | Fires when a non-canceled change fills every slot (excluding `"reset"` and `"restore"`)     |

```vue
<JokiField name="code">
  <JokiFieldLabel>Verification code</JokiFieldLabel>
  <JokiOtpInput v-model="code" :length="6" required @complete="verify">
    <JokiOtpInputGroup>
      <JokiOtpInputSlot :index="0" />
      <JokiOtpInputSlot :index="1" />
      <JokiOtpInputSlot :index="2" />
    </JokiOtpInputGroup>
    <JokiOtpInputSeparator>-</JokiOtpInputSeparator>
    <JokiOtpInputGroup>
      <JokiOtpInputSlot :index="3" />
      <JokiOtpInputSlot :index="4" />
      <JokiOtpInputSlot :index="5" />
    </JokiOtpInputGroup>
  </JokiOtpInput>
</JokiField>
```

- `id`, `autofocus`, `aria-label`, `aria-labelledby`, `aria-describedby`, and `aria-invalid` route to the inner
  `<input>` (merged with `JokiField`); remaining attributes stay on the root.
- Root, inner `<input>`, and `JokiOtpInputGroup` carry `data-state="empty" | "partial" | "complete"`, `data-focused`,
  `data-filled`, `data-disabled`, `data-readonly`, `data-required`, plus `data-invalid` / `data-valid` inside
  `JokiField`. `JokiOtpInputSlot` carries `data-state="active" | "idle"`, `data-filled`, `data-fake-caret`,
  `data-masked`, `data-disabled`, and `data-readonly`.
- Publishes `--joki-otp-input-length` on the root, `--joki-otp-input-index` on each slot, and honors `--joki-otp-input-badge-space`
  (default `40px`) when pushing password-manager badges past the last slot.
- Exposes `getValue()`, `setValue(value, options?)`, `clear(options?)`, and `focus()` on `JokiOtpInput` and on
  controllers returned by `createOtpInputController()`.

### `JokiPagination`

A named navigation landmark (`<nav>`) with a constant-length page range, ellipsis gaps, previous/next/first/last step
controls, button or link (`getHref`) rendering, controlled/uncontrolled page state, and `total` + `pageSize` page-count
calculation.

| Prop / event    | Type                                                              | Default | Meaning                                                                                       |
| --------------- | ----------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------- |
| `v-model:page`  | `number`                                                          |         | Controlled current page (1-indexed)                                                           |
| `defaultPage`   | `number`                                                          | `1`     | Initial page when uncontrolled                                                                |
| `pageCount`     | `number`                                                          |         | Total number of pages (at least `1`); takes precedence over `total` / `pageSize`              |
| `total`         | `number`                                                          |         | Total item count used with `pageSize` to compute `pageCount`                                  |
| `pageSize`      | `number`                                                          | `10`    | Items per page when `total` is provided                                                       |
| `siblingCount`  | `number`                                                          | `1`     | Number of page links shown on each side of the current page                                   |
| `boundaryCount` | `number`                                                          | `1`     | Number of page links always shown at the start and end                                        |
| `getHref`       | `(page: number) => string`                                        |         | Renders links (`<a>`) with `href` instead of `<button>`s; disabled bounds omit `href`         |
| `disabled`      | `boolean`                                                         | `false` | Marks every control `aria-disabled="true"` and ignores clicks/keys (exposed methods still run) |
| `controller`    | `PaginationController`                                            |         | External controller from `createPaginationController()` (`getPage`, `getPageCount`, `setPage`, `next`, `previous`, `first`, `last`) |
| `as`            | `PolymorphicAs`                                                          | `"nav"` | Root element (`role="navigation"` is added when `as` is not `"nav"`)                          |
| `@page-change`  | `(page: number, details: PaginationPageChangeDetails) => void`    |         | Fires before a page change with `details.reason` and `details.cancel()`                       |

Parts:

- `JokiPaginationList` (`<ul role="list">`): default slot receives `{ page, pageCount, pageSize, items, disabled }`.
- `JokiPaginationItem` (`<li>`): wraps a page link, step control, or ellipsis.
- `JokiPaginationLink` (`page`, `as`): renders `<a>` when `getHref` is set else `<button type="button">`, sets `aria-current="page"` and `data-current` on the active page, and defaults its content to `page`.
- `JokiPaginationPrevious`, `JokiPaginationNext`, `JokiPaginationFirst`, `JokiPaginationLast` (`as`): step controls that set `aria-disabled="true"` and `data-disabled` at bounds (and `role="link"` + `tabindex="-1"` without `href` in link mode).
- `JokiPaginationEllipsis` (`<span>`, `aria-hidden="true"`): renders `"…"` unless slot content is given.
- Also exports `paginationRange({ page, pageCount, siblingCount, boundaryCount })` for standalone range calculation.

```vue
<JokiPagination v-model:page="page" :total="95" :page-size="10" aria-label="Results pages">
  <JokiPaginationList v-slot="{ items }">
    <JokiPaginationItem>
      <JokiPaginationPrevious aria-label="Previous page">Previous</JokiPaginationPrevious>
    </JokiPaginationItem>
    <JokiPaginationItem v-for="item in items" :key="item">
      <JokiPaginationLink v-if="typeof item === 'number'" :page="item" />
      <JokiPaginationEllipsis v-else />
    </JokiPaginationItem>
    <JokiPaginationItem>
      <JokiPaginationNext aria-label="Next page">Next</JokiPaginationNext>
    </JokiPaginationItem>
  </JokiPaginationList>
</JokiPagination>
```

### `JokiPasswordInput`

Password field (`JokiPasswordInputControl`) paired with a visibility toggle (`JokiPasswordInputToggle`) inside a
`JokiPasswordInput` container. Toggles between `type="password"` and `type="text"` without blurring the field or losing
the caret/selection, hides shown passwords on form submit, form reset, and `pagehide`, detects Caps Lock, forwards
non-interactive container clicks to focus the input, and wires automatically into `JokiField` via `useFieldControl()`.

| Prop / event      | Type                                                                       | Default              | Meaning                                                                                                    |
| ----------------- | -------------------------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------- |
| `v-model`         | `string`                                                                   |                      | Controlled password value (supports `v-model.trim`)                                                        |
| `defaultValue`    | `string`                                                                   |                      | Initial value when uncontrolled, and the value restored on form reset                                      |
| `v-model:visible` | `boolean`                                                                  |                      | Controlled visibility state                                                                                |
| `defaultVisible`  | `boolean`                                                                  | `false`              | Whether the password starts shown when uncontrolled                                                        |
| `autocomplete`    | `"current-password" \| "new-password" \| "off" \| string`                  | `"current-password"` | Hint for browsers and password managers                                                                    |
| `name` / `form`   | `string`                                                                   |                      | Submitted field name (falls back to `JokiField`'s `name`) and external `<form>` id                         |
| `required`        | `boolean`                                                                  | `false`              | Marks the input and its `JokiFieldLabel` required for constraint validation                                |
| `disabled`        | `boolean`                                                                  | `false`              | Disables both the input and toggle (also inherited from `JokiField` and `<fieldset disabled>`)             |
| `readonly`        | `boolean`                                                                  | `false`              | Makes the input read-only while still allowing the toggle to show and hide it                              |
| `controller`      | `PasswordInputController`                                                  |                      | External controller from `createPasswordInputController()`                                                 |
| `as`              | `PolymorphicAs`                                                                   | `"div"`              | Element rendered for the root (`JokiPasswordInputToggle` defaults to `"button"`)                           |
| `@value-change`   | `(value: string, details: InputValueChangeDetails) => void`                |                      | Fires before value changes with `details.reason` and `details.cancel()`                                    |
| `@visible-change` | `(visible: boolean, details: PasswordInputVisibleChangeDetails) => void`   |                      | Fires before visibility changes (`"toggle-press"`, `"form-submit"`, `"reset"`, `"page-hide"`, `"imperative"`) |

```vue
<JokiField name="password">
  <JokiFieldLabel>Password</JokiFieldLabel>
  <JokiPasswordInput v-slot="{ visible, capsLock }" v-model="password" required>
    <JokiPasswordInputControl />
    <JokiPasswordInputToggle aria-label="Show password">
      {{ visible ? "Hide" : "Show" }}
    </JokiPasswordInputToggle>
    <span v-if="capsLock">Caps Lock is on</span>
  </JokiPasswordInput>
  <JokiFieldDescription>At least 8 characters.</JokiFieldDescription>
  <JokiFieldError>Password is required.</JokiFieldError>
</JokiField>
```

- All parts carry `data-state="visible" | "hidden"`, `data-caps-lock`, `data-filled`, `data-disabled`, `data-readonly`,
  and `data-required`. Default slots of `JokiPasswordInput` and `JokiPasswordInputToggle` receive
  `{ visible, capsLock, filled, disabled, readonly, required }`.
- `JokiPasswordInputControl` sets `spellcheck="false"`, `autocorrect="off"`, and `autocapitalize="off"`, shares a
  deterministic `id` with `JokiFieldLabel` and `JokiPasswordInputToggle`'s `aria-controls` from SSR on, and adopts
  pre-hydration input on mount.
- `JokiPasswordInputToggle` sets `type="button"` (or `role="button"`, `tabindex="0"`, and Space/Enter activation when
  rendered with a non-button `as` tag) and `aria-pressed`. Pointer clicks keep focus and selection in the input (or
  restore them if blurred), while Space, Enter, and synthetic clicks keep focus on the toggle.
- Exposes `getValue()`, `setValue()`, `clear()`, `isVisible()`, `setVisible()`, `toggleVisible()`, and `focus()` on
  `JokiPasswordInput` and on controllers from `createPasswordInputController()`, and `focus()` on
  `JokiPasswordInputControl` and `JokiPasswordInputToggle`.

### `JokiProgress`

Renders a `role="progressbar"` with clamped `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, locale-aware `aria-valuetext`, and `--joki-progress-percent`.

| Prop            | Type                                                    | Default     | Meaning                                                                             |
| --------------- | ------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------- |
| `value`         | `number \| null`                                        | `null`      | Current value between `min` and `max`; `null` renders an indeterminate progress bar |
| `min` / `max`   | `number`                                                | `0` / `100` | Bounds for clamping and percentage calculation                                      |
| `format`        | `Intl.NumberFormatOptions \| ((value: number) => string)` | `{ style: "percent" }` | Formats the value for `aria-valuetext` and `JokiProgressValue`          |
| `locale`        | `string`                                                |             | Explicit BCP 47 locale; otherwise SSR uses `en-US` and mount adopts `[lang]`        |
| `getValueLabel` | `(value, details) => string`                            |             | Overrides `aria-valuetext` without changing `JokiProgressValue`                     |

Parts: `JokiProgressTrack`, `JokiProgressIndicator`, `JokiProgressLabel`, and `JokiProgressValue` (`aria-hidden="true"`). Every part carries `data-state` (`"indeterminate"`, `"progressing"`, or `"complete"`).

### `JokiMeter`

Renders a `role="meter"` scalar gauge with clamped `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, locale-aware `aria-valuetext`, and `--joki-meter-percent`.

| Prop            | Type                                                     | Default                | Meaning                                                                      |
| --------------- | -------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------- |
| `value`         | `number`                                                 |                        | Current reading between `min` and `max` (non-finite values fall back to `min`) |
| `min` / `max`   | `number`                                                 | `0` / `100`            | Bounds for clamping and percentage calculation                               |
| `format`        | `Intl.NumberFormatOptions \| ((value: number) => string)` | `{ style: "percent" }` | Formats the value for `aria-valuetext` and `JokiMeterValue`                  |
| `locale`        | `string`                                                 |                        | Explicit BCP 47 locale; otherwise SSR uses `en-US` and mount adopts `[lang]` |
| `getValueLabel` | `(value, details) => string`                             |                        | Overrides `aria-valuetext` without changing `JokiMeterValue`                 |

Parts: `JokiMeterTrack`, `JokiMeterIndicator`, `JokiMeterLabel`, and `JokiMeterValue` (`aria-hidden="true"`). Every part exposes `{ value, percent }` (and `JokiMeterValue` also exposes `{ text }`) on its default slot.

### `JokiRadioGroup`

Mutually exclusive radio options with roving focus on both arrow axes (RTL-aware), disabled skipping, and hidden native `<input type="radio">` elements for form submission, constraint validation, and reset.

| Prop / event   | Type             | Default | Meaning                                                               |
| -------------- | ---------------- | ------- | --------------------------------------------------------------------- |
| `v-model`      | `string \| null` |         | Controlled selected value, or `null` when nothing is checked          |
| `defaultValue` | `string \| null` |         | Initial value when uncontrolled, and the value restored on form reset |
| `disabled`     | `boolean`        | `false` | Disables the group and excludes it from form submission               |
| `readonly`     | `boolean`        | `false` | Moves focus with arrows while preventing selection changes            |
| `required`     | `boolean`        | `false` | Blocks form submission until a radio is checked                       |
| `name` / `form`| `string`         |         | Form field name and external form association                         |
| `loop`         | `boolean`        | `true`  | Wraps arrow navigation from the last radio to the first               |

Parts: `JokiRadio` (`value`, `disabled`, `as`) and `JokiRadioIndicator` (`keepMounted`). Enter submits the owning form and never selects a radio; Space selects the focused radio.

### `JokiRating`

Star rating built on a WAI-ARIA `radiogroup` with whole or fractional steps (`step="0.5"` for half stars), pointer hover preview without committing until click, RTL-aware arrow/`Home`/`End` navigation, optional `deselectable` clearing, read-only `role="img"` display for arbitrary fractional scores, `JokiField` integration, and hidden native radio inputs for form submission, validation, and reset.

| Prop / event    | Type                                                       | Default                                          | Meaning                                                                             |
| --------------- | ---------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `v-model`       | `number \| null`                                           |                                                  | Controlled score, or `null` when no rating is selected                              |
| `defaultValue`  | `number \| null`                                           |                                                  | Initial score when uncontrolled, and the value restored on form reset               |
| `max`           | `number`                                                   | `5`                                              | Total number of stars                                                               |
| `step`          | `number`                                                   | `1`                                              | Smallest increment as a fraction of a star (`0.5` renders two radios per star)      |
| `deselectable`  | `boolean`                                                  | `false`                                          | Clicking or pressing Space on the checked star clears the score to `null`           |
| `disabled`      | `boolean`                                                  | `false`                                          | Disables the rating (also inherited from `JokiField` and `<fieldset disabled>`)     |
| `readonly`      | `boolean`                                                  | `false`                                          | Renders as `role="img"` named by `getValueLabel`, displaying any fractional score   |
| `required`      | `boolean`                                                  | `false`                                          | Blocks form submission until a score is selected (also inherited from `JokiField`)  |
| `name` / `form` | `string`                                                   |                                                  | Form field name (falls back to `JokiField`'s `name`) and external `<form>` id       |
| `loop`          | `boolean`                                                  | `false`                                          | Wraps arrow keys past either end instead of stopping                                |
| `getValueLabel` | `(value: number, details: RatingValueLabelDetails) => string` | `(v) => (v === 1 ? "1 star" : "${v} stars")`     | Accessible label for each radio step and for read-only `role="img"` ratings         |
| `as`            | `PolymorphicAs`                                                   | `"div"`                                          | Root element rendered for the rating                                                |
| `@value-change` | `(value: number \| null, details: RatingValueChangeDetails)` |                                                | Fires before a score change with `details.reason` and `details.cancel()`            |

```vue
<JokiRating v-model="score" :step="0.5" deselectable aria-label="Quality" v-slot="{ items }">
  <JokiRatingItem v-for="value in items" :key="value" :value="value" v-slot="{ fill, state }">
    <span class="star" :data-fill="state">{{ fill }}</span>
  </JokiRatingItem>
</JokiRating>
```

- `JokiRating` sets `data-state="idle" | "previewing"` (plus `data-disabled`, `data-readonly`, `data-required`) and exposes `focus()`.
- `JokiRatingItem` (`value`, `as`) sets `--joki-rating-fill` (`0` to `1`), `data-state="empty" | "partial" | "filled"`, `data-highlighted` while hovered, and renders positioned `role="radio"` hit areas (`inset-inline-start`) and hidden native inputs for each star step.

### `JokiScrollArea`

Native scrolling viewport with custom overlay scrollbars, draggable thumbs, track paging (`Alt`+click jumps and drags), wheel forwarding over scrollbars, `ResizeObserver` tracking, RTL support, optional `stickToEnd` following, and a `JokiScrollAreaScrollToEnd` jump button.

| Prop / method     | Type                                       | Default   | Meaning                                                                                              |
| ----------------- | ------------------------------------------ | --------- | ---------------------------------------------------------------------------------------------------- |
| `type`            | `"auto" \| "always" \| "scroll" \| "hover"` | `"hover"` | When scrollbars enter `data-state="visible"`                                                         |
| `scrollHideDelay` | `number`                                   | `600`     | Milliseconds before scrollbars return to `data-state="hidden"` in `"hover"` and `"scroll"` modes     |
| `stickToEnd`      | `boolean`                                  | `false`   | Keeps the end in view as content grows; scrolling toward the start releases it, and reaching the end sticks again |
| `controller`      | `ScrollAreaController`                     |           | External controller from `createScrollAreaController()`                                              |
| `as`              | `PolymorphicAs`                                   | `"div"`   | Root element rendered for the scroll area                                                            |

Exposes `scrollToEnd(options?)`, `scrollToStart(options?)`, `isAtEnd()`, `isAtStart()`, and `isSticking()` on `JokiScrollArea` via template ref and on controllers from `createScrollAreaController()`.

Parts: `JokiScrollAreaViewport` (native scroller; gets `tabindex="0"` when overflowing with no focusable descendants and hides native scrollbars when custom scrollbars are mounted), `JokiScrollAreaContent`, `JokiScrollAreaScrollbar` (`orientation?: "vertical" | "horizontal"`, `aria-hidden="true"`, `data-state="visible" | "hidden"`), `JokiScrollAreaThumb` (inherits `orientation` from its scrollbar, `data-dragging`), `JokiScrollAreaCorner` (`aria-hidden="true"`), and `JokiScrollAreaScrollToEnd` (`behavior?: "smooth" | "instant"`, `inert` while hidden).

```vue
<JokiScrollArea type="hover" class="scroll-area">
  <JokiScrollAreaViewport class="viewport" role="region" aria-label="Messages">
    <JokiScrollAreaContent class="content">
      <p v-for="item in items" :key="item.id">{{ item.text }}</p>
    </JokiScrollAreaContent>
  </JokiScrollAreaViewport>
  <JokiScrollAreaScrollbar orientation="vertical" class="scrollbar">
    <JokiScrollAreaThumb class="thumb" />
  </JokiScrollAreaScrollbar>
  <JokiScrollAreaScrollbar orientation="horizontal" class="scrollbar">
    <JokiScrollAreaThumb class="thumb" />
  </JokiScrollAreaScrollbar>
  <JokiScrollAreaCorner class="corner" />
</JokiScrollArea>
```

- Root, viewport, and content expose `data-overflow-x`, `data-overflow-y`, `data-at-start`, `data-at-end`, `data-at-x-start`, `data-at-x-end`, `data-at-y-start`, `data-at-y-end`, `data-scrolling`, `data-hovering`, and `data-sticking`.
- Root publishes uninherited per-frame CSS custom properties (`--joki-scroll-area-overflow-{x,y}-{start,end}`, `--joki-scroll-area-progress-{x,y}`) along with `--joki-scroll-area-corner-{width,height}` for scrollbars and the corner, and each scrollbar publishes `--joki-scroll-area-thumb-{width,height}` and `--joki-scroll-area-thumb-offset`.

### `JokiSegmentedControl`

Radio-group buttons with a moving `JokiSegmentedControlIndicator` that tracks the checked item (or hovered item when `followHover` is set) via `--joki-segmented-control-indicator-{left,right,top,bottom,width,height}`, `data-activation-direction` (`"none" | "left" | "right" | "up" | "down"`), `data-orientation`, and `data-state` (`"visible" | "hidden"`).

| Prop / event   | Type                         | Default        | Meaning                                                               |
| -------------- | ---------------------------- | -------------- | --------------------------------------------------------------------- |
| `v-model`      | `string \| null`             |                | Controlled selected value, or `null` when nothing is checked          |
| `defaultValue` | `string \| null`             |                | Initial value when uncontrolled, and the value restored on form reset |
| `orientation`  | `"horizontal" \| "vertical"` | `"horizontal"` | Layout orientation reported via `aria-orientation` and `data-orientation` |
| `disabled` / `readonly` / `required` | `boolean` | `false`   | Form control state; respects enclosing disabled `<fieldset>`          |
| `name` / `form`| `string`                     |                | Form field name and external `<form>` association                     |
| `loop`         | `boolean`                    | `true`         | Wraps arrow navigation from the last item to the first                |

Parts: `JokiSegmentedControlItem` (`value`, `disabled`, `as`) and `JokiSegmentedControlIndicator` (`followHover`, `as`). Indicator measurement runs after mount so server rendering performs no forced layout reads.

### `JokiResizable`

WAI-ARIA window-splitter split-pane group with keyboard stepping, RTL support, pointer and touch hit areas (`10px` fine / `24px` coarse), nested crossing handle drags, Escape cancellation, collapsible panes with `inert`, cascade barriers on disabled handles, `autoSaveId` layout persistence, pixel/rem `ResizeObserver` bounds, an external controller, and SSR hydration.

| Prop / event / expose | Type                                                                            | Default        | Meaning                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `v-model:layout`      | `number[]`                                                                      |                | Controlled panel sizes in percent (e.g. `[25, 75]`)                                                              |
| `defaultLayout`       | `number[]`                                                                      |                | Initial uncontrolled layout percentages (prefer per-panel `defaultSize` for SSR)                                 |
| `orientation`         | `"horizontal" \| "vertical"`                                                    | `"horizontal"` | Flex layout axis; handles get the perpendicular `aria-orientation`                                               |
| `disabled`            | `boolean`                                                                       | `false`        | Disables every handle and removes them from the tab order (also follows `<fieldset disabled>`)                   |
| `step` / `largeStep`  | `number`                                                                        | `1` / `10`     | Percent moved by arrow keys and `Shift+Arrow` keys                                                               |
| `autoSaveId`          | `string`                                                                        |                | Saves committed layouts per panel-id tuple under `joki-resizable:<autoSaveId>` and restores on mount             |
| `storage`             | `ResizableStorage`                                                              | `localStorage` | Custom `{ getItem, setItem }` adapter used with `autoSaveId`                                                     |
| `controller`          | `ResizableController`                                                           |                | External controller from `createResizableController()`                                                           |
| `as`                  | `PolymorphicAs`                                                                        | `"div"`        | Root flex container element                                                                                      |
| `@layout-change`      | `(layout: number[], details: ResizableLayoutChangeDetails) => void`             |                | Fires on each drag frame, step, collapse, resize, or imperative change; call `details.cancel()` to keep layout   |
| `@layout-commit`      | `(layout: number[], details: ResizableLayoutCommitDetails) => void`             |                | Fires once when an interaction completes and the layout changed                                                  |
| `@dragging-change`    | `(dragging: boolean) => void`                                                   |                | Fires when a pointer drag starts or ends                                                                         |
| Exposed / controller  | `getLayout`, `setLayout`, `collapse`, `expand`, `resize`, `isCollapsed`         |                | Imperative API exposed on the root ref and via `createResizableController()`                                     |

Parts:

- `JokiResizablePanel` (`id`, `defaultSize`, `minSize`, `maxSize`, `collapsible`, `collapsedSize`, `as`; emits `collapse`, `expand`): sets `data-orientation`, `data-state="expanded" | "collapsed"`, `--joki-resizable-panel-size`, and `inert` when collapsed to `0`. Sizes accept percentages (`25`, `"25%"`) or absolute CSS units (`"240px"`, `"16rem"`). Default slot receives `{ orientation, size, collapsed, collapsible }`; panels that do not read `size` skip per-frame re-renders during drags.
- `JokiResizableHandle` (`disabled`, `as`; emits `draggingChange`): renders a `role="separator"` with perpendicular `aria-orientation`, `aria-controls`, `aria-valuenow/min/max`, `aria-disabled`, client-only `tabindex="0"` once initialized, `data-state="idle" | "hovering" | "dragging"`, `data-disabled`, `data-hovering`, and `data-dragging`. Supports Arrow / `Shift+Arrow` / `Home` / `End` / `Enter`, double-click collapse toggle, and Escape drag cancellation.

```vue
<JokiResizable auto-save-id="editor">
  <JokiResizablePanel id="sidebar" :default-size="25" :min-size="15" :max-size="40" collapsible>
    Sidebar
  </JokiResizablePanel>
  <JokiResizableHandle aria-label="Resize sidebar" />
  <JokiResizablePanel id="main" :min-size="30">Main</JokiResizablePanel>
</JokiResizable>
```

### `JokiSlider`

Single-thumb or multi-thumb range slider with native `<input type="range">` thumbs (`role="slider"`), pointer drag with off-center grab offset and stacked-thumb resolution, horizontal/vertical orientation, RTL support, locale formatting, `JokiField` integration, and a hidden native `<input type="hidden">` for form submission and reset.

| Prop / event            | Type                                                      | Default        | Meaning                                                                             |
| ----------------------- | --------------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------- |
| `v-model`               | `number \| number[]`                                      |                | Controlled value: a number for one thumb, or an array with one number per thumb     |
| `defaultValue`          | `number \| number[]`                                      | `min`          | Initial uncontrolled value and the value restored on form reset                     |
| `min` / `max`           | `number`                                                  | `0` / `100`    | Bounds; steps from `min` define the highest value on the grid                       |
| `step` / `largeStep`    | `number`                                                  | `1` / `10 * step` | Arrow step and Shift+arrow / PageUp / PageDown step                              |
| `minStepsBetweenThumbs` | `number`                                                  | `0`            | Minimum step separation between neighbouring thumbs (thumbs never cross)            |
| `orientation`           | `"horizontal" \| "vertical"`                              | `"horizontal"` | Axis; vertical sliders grow upward                                                  |
| `disabled` / `readonly` / `required` | `boolean`                                    | `false`        | Native form semantics; disabled excludes from submission, readonly keeps focus      |
| `name` / `form`         | `string`                                                  |                | Form field name (`"50"` or `"20/80"` for ranges) and external `<form>` id           |
| `format` / `locale`     | `GaugeFormat` / `string`                                  | `en-US` on SSR | Formats `aria-valuetext` and `JokiSliderValue`; mount adopts nearest `[lang]`       |
| `getValueLabel`         | `(value, details) => string`                              |                | Custom `aria-valuetext` per thumb                                                   |
| `@value-change`         | `(value, details: SliderValueChangeDetails)`              |                | Fires on each step or drag change; call `details.cancel()` to keep the prior value  |
| `@value-commit`         | `(value, details: SliderValueCommitDetails)`              |                | Fires once when a drag or key hold finishes and the value changed                   |

Parts: `JokiSliderControl` (optional larger hit target), `JokiSliderTrack`, `JokiSliderRange` (`--joki-slider-range-start`, `--joki-slider-range-size`), `JokiSliderThumb` (`index`, `--joki-slider-thumb-position`), and `JokiSliderValue` (`<output>` showing the formatted value or `"min – max"`). Parts carry `data-orientation`, `data-disabled`, `data-readonly`, `data-required`, and `data-dragging`.

### `JokiStepper`

Ordered multi-step flow (`role="group"` with an `<ol role="list">` of step items) featuring step triggers with `aria-current="step"`, linear and non-linear progression, `complete`/`current`/`upcoming` status states, RTL-aware roving arrow-key navigation across all steps, step panels with optional `keepMounted`, previous/next controls, exposed imperative API, and SSR hydration.

| `JokiStepper` prop / event / expose | Type                                                                    | Default        | Meaning                                                                                                          |
| ----------------------------------- | ----------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `v-model`                           | `string \| null`                                                        |                | Controlled current step value (`null` defaults to the first step)                                                |
| `defaultValue`                      | `string \| null`                                                        | `null`         | Initial step value when uncontrolled (`null` picks the first step)                                               |
| `orientation`                       | `"horizontal" \| "vertical"`                                            | `"horizontal"` | Arrow-key axis (`ArrowLeft`/`ArrowRight` swapped in RTL, or `ArrowUp`/`ArrowDown`)                               |
| `linear`                            | `boolean`                                                               | `true`         | Allows moving back to any enabled step and forward only to the next step or past `completed` / `disabled` steps  |
| `loop`                              | `boolean`                                                               | `true`         | Wraps arrow-key navigation from the last step to the first and back                                              |
| `controller`                        | `StepperController`                                                     |                | External controller from `createStepperController()`                                                             |
| `as`                                | `PolymorphicAs`                                                                | `"div"`        | Root element rendered for the `role="group"` container                                                           |
| `@value-change`                     | `(value: string \| null, details: StepperValueChangeDetails) => void`        |                | Fires before a step change with `details.reason` (`item-press`, `next-press`, `previous-press`, `item-removed`, `imperative`) and `details.cancel()` |
| `getValue` / `setValue` / `next` / `previous` / `focus` | `StepperPublicApi`                                |                | Exposed imperative methods on the root ref and on controllers from `createStepperController()`                   |

Parts:

- `JokiStepperList` (`as="ol"`, `role="list"`): ordered list of steps
- `JokiStepperItem` (`as="li"`, `value`, `disabled`, `completed`): step container; carries `data-state="complete" | "current" | "upcoming"`, `data-disabled`, and `data-orientation`
- `JokiStepperTrigger` (`as="button"`): step trigger with `aria-current="step"`, `aria-disabled` when disabled or out of reach, `aria-labelledby` (title), `aria-describedby` (description), single roving tab stop, and exposed `focus()`
- `JokiStepperIndicator` (`as="span"`), `JokiStepperSeparator` (`as="div"`, `aria-hidden="true"`), `JokiStepperTitle` (`as="div"`), and `JokiStepperDescription` (`as="div"`): step subparts carrying `data-state`, `data-disabled`, and `data-orientation`
- `JokiStepperPanel` (`as="div"`, `role="group"`, `value`, `keepMounted`): mounts only while current unless `keepMounted` keeps it in the DOM with `hidden`; named by its step's `JokiStepperTitle`
- `JokiStepperPrevious` / `JokiStepperNext` (`as="button"`): move to the previous or next enabled step (skipping disabled steps) and set `aria-disabled="true"` and `data-disabled` at the ends

```vue
<JokiStepper aria-label="Checkout" default-value="address">
  <JokiStepperList>
    <JokiStepperItem value="address">
      <JokiStepperTrigger>
        <JokiStepperIndicator>1</JokiStepperIndicator>
      </JokiStepperTrigger>
      <JokiStepperTitle>Address</JokiStepperTitle>
      <JokiStepperDescription>Where it ships</JokiStepperDescription>
      <JokiStepperSeparator />
    </JokiStepperItem>
    <JokiStepperItem value="shipping">
      <JokiStepperTrigger>
        <JokiStepperIndicator>2</JokiStepperIndicator>
      </JokiStepperTrigger>
      <JokiStepperTitle>Shipping</JokiStepperTitle>
      <JokiStepperDescription>How fast it comes</JokiStepperDescription>
    </JokiStepperItem>
  </JokiStepperList>
  <JokiStepperPanel value="address">Address form</JokiStepperPanel>
  <JokiStepperPanel value="shipping">Shipping form</JokiStepperPanel>
  <JokiStepperPrevious>Back</JokiStepperPrevious>
  <JokiStepperNext>Next</JokiStepperNext>
</JokiStepper>
```

- Arrow keys, `Home`, and `End` move focus across every step trigger—including disabled or unreachable ones (`aria-disabled="true"`)—so keyboard users can read upcoming steps; pressing Enter, Space, or clicking an unreachable step does nothing.
- Leaving the list returns the single roving tab stop to the current step; changing steps via `JokiStepperNext`, `JokiStepperPrevious`, `v-model`, or the exposed ref methods moves the tab stop with it.
- Removing the active step falls back to the nearest preceding enabled step (or first enabled step): uncontrolled steppers emit `@value-change` with `reason: "item-removed"`, while controlled steppers (or a canceled `item-removed` change) display that fallback as a stand-in until the value changes or the removed step returns.
- Server HTML renders each step's status, one tab stop on the active step, title `aria-labelledby` references, and only the active panel, and hydrates without mismatches; `aria-describedby` and root slot `hasNext`/`hasPrevious` reconcile on mount.

### `JokiButton`

Button primitive supporting `focusableWhenDisabled`, non-button `as` elements, async pending action tracking with delayed polite screen-reader announcements, and direct `JokiTooltip` hosting.

| Prop                  | Type                               | Default     | Meaning                                                                                                   |
| --------------------- | ---------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------- |
| `type`                | `"button" \| "submit" \| "reset"`  | `"button"`  | Native button type; omitted when rendered as a non-button element                                         |
| `disabled`            | `boolean`                          | `false`     | Disables the button (also follows an enclosing `<fieldset disabled>`)                                     |
| `focusableWhenDisabled` | `boolean`                        | `false`     | Uses `aria-disabled="true"` instead of native `disabled` so the button stays in the tab order and can host a `JokiTooltip` |
| `pendingAnnouncement` | `string`                           | `"Loading"` | Polite live-region text announced once a returned Promise stays pending for 1 s; `""` announces nothing   |
| `as`                  | `PolymorphicAs`                           | `"button"`  | Rendered element; `as="a"` with `href` and link components (with `to`/`href` or a resolved `<a href>`) stay links without `role="button"`, and other non-button elements get `role="button"`, `tabindex`, and Enter/Space activation |

Default slot props: `{ disabled, pending, error }`. Exposes `focus()`.

```vue
<JokiTooltip>
  <JokiButton disabled focusable-when-disabled>Archive</JokiButton>
  <JokiTooltipContent>Only admins can archive</JokiTooltipContent>
</JokiTooltip>
```

- When `@click` returns a Promise, the button sets `aria-busy="true"`, `aria-disabled="true"`, and `data-pending=""`, keeps focus, refuses re-entry (and form double-submit), and clears on settle or rejection (exposing the error via the slot `error` prop until the next press).
- When placed directly inside `JokiTooltip` (outside `JokiTooltipContent`), `JokiButton` wires up as the tooltip's trigger automatically.

### `JokiToggle` and `JokiToggleGroup`

Standalone toggle buttons (`aria-pressed`, `data-state="on" | "off"`) and roving-focus toggle groups (`role="group"`).

| `JokiToggle` prop / event | Type      | Default    | Meaning                                                                       |
| ------------------------- | --------- | ---------- | ----------------------------------------------------------------------------- |
| `v-model:pressed`         | `boolean` |            | Controlled pressed state when standalone                                      |
| `defaultPressed`          | `boolean` | `false`    | Initial pressed state when uncontrolled and standalone                        |
| `value`                   | `string`  |            | Item key when used inside `JokiToggleGroup`                                   |
| `disabled`                | `boolean` | `false`    | Prevents toggling; respects enclosing disabled `<fieldset>`                   |
| `focusableWhenDisabled`   | `boolean` | `false` (`true` in group/toolbar) | Keeps a disabled toggle focusable with `aria-disabled="true"` instead of native `disabled` |
| `as`                      | `PolymorphicAs`  | `"button"` | Rendered element; non-buttons receive `role="button"` and Space/Enter support |

| `JokiToggleGroup` prop / event | Type                         | Default        | Meaning                                                                    |
| ------------------------------ | ---------------------------- | -------------- | -------------------------------------------------------------------------- |
| `v-model`                      | `string[]`                   |                | Controlled set-valued pressed toggle values in document order (empty `[]` when none pressed, at most one entry in single mode) |
| `defaultValue`                 | `string[]`                   | `[]`           | Initial set of pressed toggle values when uncontrolled                     |
| `multiple`                     | `boolean`                    | `false`        | Allows multiple toggles pressed at once                                    |
| `deselectable`                 | `boolean`                    | `true`         | Allows unpressing the active toggle in single mode (ignored when multiple) |
| `disabled`                     | `boolean`                    | `false`        | Disables all toggles while keeping them focusable with `aria-disabled`     |
| `orientation`                  | `"horizontal" \| "vertical"` | `"horizontal"` | Arrow-key axis (`ArrowLeft`/`ArrowRight` RTL-aware, or `ArrowUp`/`ArrowDown`) |
| `loop`                         | `boolean`                    | `true`         | Wraps arrow navigation at both ends                                        |

Inside `JokiToggleGroup`, one toggle holds `tabindex="0"`, arrows and `Home`/`End` move focus without pressing, `Space`/`Enter` toggle the focused button, and `Tab` returns to the last focused toggle. When placed inside `JokiToolbar` (or `JokiToolbarGroup`), `JokiToggleGroup` delegates roving navigation, `orientation`, and `loop` to the enclosing toolbar and inherits its disabled state.

### `JokiCheckbox` and `JokiCheckboxGroup`

Tri-state `role="checkbox"` control (`true`, `false`, or `"indeterminate"`) and a `role="group"` container with an
optional `parent` checkbox that reflects and toggles its children. Hidden native `<input type="checkbox">` elements
render in server HTML so form submission, constraint validation, and reset work before hydration.

| `JokiCheckbox` prop / event | Type                         | Default      | Meaning                                                                             |
| --------------------------- | ---------------------------- | ------------ | ----------------------------------------------------------------------------------- |
| `v-model`                   | `boolean \| "indeterminate"` |              | Controlled checked state (ignored inside `JokiCheckboxGroup`)                       |
| `defaultChecked`            | `boolean \| "indeterminate"` |              | Initial state when uncontrolled, restored on form reset (ignored inside a group)    |
| `disabled`                  | `boolean`                    | `false`      | Prevents focus and toggles, and excludes the checkbox from submission               |
| `readonly`                  | `boolean`                    | `false`      | Keeps focus and form submission while ignoring user toggles                         |
| `required`                  | `boolean`                    | `false`      | Blocks form submission until checked                                                |
| `name` / `value`            | `string`                     | `value="on"` | Field name and submitted value; `parent` checkboxes omit `name` and submit nothing  |
| `form`                      | `string`                     |              | External `<form>` id association (ignored inside `JokiCheckboxGroup`; use the group's `form`) |
| `parent`                    | `boolean`                    | `false`      | Reflects and toggles all enabled children in the enclosing `JokiCheckboxGroup`      |

| `JokiCheckboxGroup` prop / event | Type                | Default | Meaning                                                                             |
| -------------------------------- | ------------------- | ------- | ----------------------------------------------------------------------------------- |
| `v-model`                        | `readonly string[]` |         | Controlled checked values in document order                                         |
| `defaultValue`                   | `readonly string[]` |         | Initial checked values when uncontrolled, restored on form reset                    |
| `allValues`                      | `readonly string[]` |         | Full list of values for `parent` state before children mount (for SSR)              |
| `disabled` / `readonly`          | `boolean`           | `false` | Cascades disabled or read-only behavior to every checkbox in the group              |
| `required`                       | `boolean`           | `false` | Blocks form submission until at least one enabled child is checked                  |
| `name` / `form`                  | `string`            |         | Shared field name and external `<form>` id for grouped checkboxes                   |

Parts: `JokiCheckboxIndicator` (`keepMounted`, `aria-hidden="true"`, waits for CSS exit animations keyed on
`[data-state="unchecked"]` before unmounting). Space toggles a checkbox; Enter submits the owning form and never
toggles. Both `JokiCheckbox` and `JokiCheckboxGroup` integrate automatically with `JokiField` via `useFieldControl()`.

### `JokiSeparator`

A non-focusable visual or semantic divider between groups of content.

| Prop          | Type                         | Default        | Meaning                                                                                |
| ------------- | ---------------------------- | -------------- | -------------------------------------------------------------------------------------- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Direction the divider runs; reflected in `aria-orientation` and `data-orientation`     |
| `decorative`  | `boolean`                    | `false`        | Sets `role="none"` and omits `aria-orientation` for dividers hidden from screen readers |
| `as`          | `PolymorphicAs`                     | `"div"`        | Element rendered for the separator (such as `"div"` or `"hr"`)                         |

```vue
<JokiSeparator orientation="vertical" class="divider" />
<JokiSeparator decorative class="hairline" />
```

Non-void elements expose `{ orientation }` on the default slot; `as="hr"` renders a void `<hr>` with no children.

### `JokiSwitch`

Binary `role="switch"` control with a hidden native `<input type="checkbox">` rendered in server HTML so forms submit, validate, and reset before hydration.

| Prop / event     | Type      | Default  | Meaning                                                                |
| ---------------- | --------- | -------- | ---------------------------------------------------------------------- |
| `v-model`        | `boolean` |          | Controlled checked state                                               |
| `defaultChecked` | `boolean` |          | Initial state when uncontrolled, and the state restored on form reset  |
| `disabled`       | `boolean` | `false`  | Prevents focus and toggles, and excludes the switch from submission    |
| `readonly`       | `boolean` | `false`  | Keeps focus and form submission while ignoring user toggles            |
| `required`       | `boolean` | `false`  | Blocks form submission until checked                                   |
| `name` / `value` | `string`  | `value="on"` | Field name and submitted value when checked                        |
| `form`           | `string`  |          | External `<form>` id association                                       |

Part: `JokiSwitchThumb`. Space toggles the switch; Enter submits the owning form and never toggles. Both parts carry `data-state` (`"checked"` or `"unchecked"`), `data-disabled`, `data-readonly`, and `data-required`.

### `JokiTextarea`

A native `<textarea>` that wires into `JokiField` via `useFieldControl()`, optionally grows and shrinks with its text up to a CSS `max-height`, and supports submit shortcuts while ignoring IME composition.

| Prop / event   | Type                                  | Default  | Meaning                                                                                               |
| -------------- | ------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------- |
| `v-model`      | `string`                              |          | Controlled text value                                                                                 |
| `defaultValue` | `string`                              |          | Initial text when uncontrolled, and the value restored on form reset                                  |
| `autoResize`   | `boolean`                             | `false`  | Grows and shrinks with its text up to CSS `max-height`, then scrolls                                  |
| `submitOn`     | `"none" \| "enter" \| "mod+enter"`    | `"none"` | Submit shortcut: `"enter"` submits on Enter (`Shift+Enter` adds a newline); `"mod+enter"` on Cmd/Ctrl+Enter |
| `disabled`     | `boolean`                             | `false`  | Disables the textarea (also inherited from `JokiField` or `<fieldset disabled>`)                      |
| `readonly`     | `boolean`                             | `false`  | Makes the textarea read-only                                                                          |
| `required`     | `boolean`                             | `false`  | Marks the textarea required for constraint validation                                                 |
| `name` / `form`| `string`                              |          | Field name (falls back to `JokiField`'s `name`) and external `<form>` id                              |
| `@submit`      | `(value: string, details: TextareaSubmitDetails) => void` | | Runs on the submit shortcut instead of calling `form.requestSubmit()` |

```vue
<JokiField name="notes">
  <JokiFieldLabel>Notes</JokiFieldLabel>
  <JokiTextarea
    v-model="notes"
    auto-resize
    submit-on="mod+enter"
    class="notes-input"
    style="max-height: 160px"
  />
  <JokiFieldDescription>Press Cmd or Ctrl+Enter to save.</JokiFieldDescription>
</JokiField>
```

- With `autoResize`, browsers supporting CSS `field-sizing: content` size the textarea purely in CSS from server HTML on without forced layout reads; browsers without it fall back to `ResizeObserver` and value tracking on input, programmatic updates, and form resets.
- When `submitOn` is `"enter"` or `"mod+enter"`, pressing the shortcut calls `@submit` if bound, else submits the owning `<form>` with `requestSubmit()`. With neither `@submit` nor a form, the key is left alone so Enter adds a new line. Enter while an input method is composing (`isInputMethodKeydown`) never submits.
- Carries `data-filled`, `data-disabled`, `data-readonly`, `data-required`, and when inside `JokiField`, `data-focused`, `data-invalid`, and `data-valid`. Exposes `focus()`.

### `JokiToastRegion`

Imperative toast notifications queued through `toast()` (or an isolated `createToaster({ duration })` instance) and rendered in a top-layer `popover="manual"` container.

| `JokiToastRegion` prop | Type                           | Default     | Meaning                                                                             |
| ---------------------- | ------------------------------ | ----------- | ----------------------------------------------------------------------------------- |
| `toaster`              | `Toaster`                      | `toast`     | Opaque queue instance created by `createToaster()` (or default `toast`)             |
| `side`                 | `"top" \| "bottom"`            | `"bottom"`  | Edge of the viewport; swiping toward it dismisses a toast                           |
| `align`                | `"start" \| "center" \| "end"` | `"end"`     | Alignment along `side`; `"start"` and `"end"` follow writing direction for swipes   |
| `maxVisible`           | `number`                       | `3`         | Maximum toasts shown at once; older toasts wait paused until room opens             |
| `expanded`             | `boolean`                      | `false`     | Keeps the stack expanded; otherwise it expands on hover or focus                    |
| `shortcut`             | `string \| null`               | `"F6"`      | Keyboard shortcut to jump focus into the region and back; `null` disables it        |
| `as`                   | `PolymorphicAs`                       | `"section"` | Element rendered for the region container                                           |

Imperative API: `toast(title | options, extra?)`, `toast.success(...)`, `toast.error(...)`, `toast.info(...)`, `toast.warning(...)`, `toast.loading(...)`, `toast.promise(promise, { loading, success?, error? })`, `toast.update(id, options)`, and `toast.dismiss(id?)`. Options include `id`, `title`, `description`, `type`, `duration` (`5000` ms default, `Infinity` for `"loading"`), `priority` (`"polite"` default, `"assertive"` for `"error"`), `action` (`{ label, onAction?, href?, dismiss? }`), `cancel`, `dismissible`, `data`, and `onDismiss(details)` (call `details.cancel()` to keep the toast open).

```vue
<script setup lang="ts">
import {
  JokiToast,
  JokiToastAction,
  JokiToastClose,
  JokiToastDescription,
  JokiToastRegion,
  JokiToastTitle,
  toast,
} from "joki-ui";
</script>

<template>
  <button type="button" @click="toast('Saved', { description: 'Your draft is stored.' })">
    Save
  </button>
  <JokiToastRegion v-slot="{ toast: item }">
    <JokiToast class="toast">
      <JokiToastTitle />
      <JokiToastDescription />
      <JokiToastAction v-if="item.action" />
      <JokiToastClose>Dismiss</JokiToastClose>
    </JokiToast>
  </JokiToastRegion>
</template>
```

- Carries `role="region"`, `aria-label` (`"Notifications"` unless overridden), and `aria-keyshortcuts` only while holding active toasts.
- `F6` (or `shortcut`) moves focus to the newest toast and toggles back to the previous element; while empty, `F6` is left to the browser.
- Timers pause independently on pointer hover, focus inside the region, window blur, `visibilitychange` (hidden document), active swipe, and pending async actions, preserving remaining time until every pause reason clears.
- Escape closes the focused dismissible toast without cancelling an enclosing dialog, moving focus to the next toast or back to the element focused before entering the region.
- Swiping toward `side` or the aligned edge (past 40 px or a fast flick) dismisses; short or opposite-direction swipes snap back.
- Publishes `--joki-toast-count` on the region, `--joki-toast-index` on each toast, and `--joki-toast-swipe-x` / `--joki-toast-swipe-y` while swiping. Closing toasts keep `data-state="closed"` until exit animations finish via `usePresence`.
- Announces new and updated toasts through visually-hidden polite (`role="status"`) and assertive (`role="alert"`) live regions.
- During SSR (`typeof document === "undefined"`), mutating calls and subscriptions on the module-global `toast` singleton are no-ops so state cannot leak between concurrent requests; create a per-request instance with `createToaster()` if you need server-rendered toasts.

### `JokiTooltip`

A short label or description that appears in the browser's top layer when the pointer rests on its trigger or keyboard focus reaches it, sharing a warm group across tooltips on the page.

| Prop / event   | Type                       | Default                 | Meaning                                                                                               |
| -------------- | -------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------- |
| `v-model:open` | `boolean`                  |                         | Controlled open state; opening on demand politely announces the tooltip text to screen readers        |
| `defaultOpen`  | `boolean`                  | `false`                 | Initial open state when uncontrolled                                                                  |
| `type`         | `"label" \| "description"` | auto-detected           | `"label"` wires `aria-labelledby`, `"description"` wires `aria-describedby`; unnamed triggers infer `"label"` on mount |
| `placement`    | `PlacementOptions`         | `{ side: "top", offset: 4 }` | Where the tooltip opens beside its trigger                                                       |
| `openDelay`    | `number`                   | `600`                   | Milliseconds the pointer rests on the trigger before opening while the warm group is cold             |
| `closeDelay`   | `number`                   | `0`                     | Milliseconds before closing once the pointer leaves the trigger and tooltip                           |
| `focusDelay`   | `number`                   | `0`                     | Milliseconds before opening on keyboard focus                                                         |
| `disabled`     | `boolean`                  | `false`                 | Stops the tooltip from opening while the trigger keeps working                                        |
| `closeOnPress` | `boolean`                  | `true`                  | Closes the tooltip on trigger press; set `false` for controls such as a copy button showing `"Copied"` |
| `warmGroup`    | `HoverWarmGroup \| null`   | `defaultHoverWarmGroup` | Warm group coordinating one open tooltip at a time and instant switching within 400 ms (`null` opts out) |

Parts: `JokiTooltipTrigger` (`as="button"` by default, exposes `focus()`) and `JokiTooltipContent` (`as="div"` by default, `role="tooltip"`, `popover="manual"`, `data-state`, `data-instant`).

```vue
<JokiTooltip type="label">
  <JokiTooltipTrigger class="icon-button">
    <svg aria-hidden="true" />
  </JokiTooltipTrigger>
  <JokiTooltipContent class="tooltip">Bold</JokiTooltipContent>
</JokiTooltip>
```

- `JokiTooltipContent` stays in the DOM while closed (hidden) so `aria-labelledby` and `aria-describedby` always resolve, including in server-rendered HTML.
- Opening and closing never move focus. Pressing Escape closes an open tooltip without closing an enclosing popover or dialog.
- Touch hover and taps are ignored so touch users press the trigger directly.
- Avoid native `disabled` on `JokiTooltipTrigger`: keyboard users cannot focus a disabled button, so a dev warning is logged. Use `aria-disabled="true"` and ignore clicks instead.

### `JokiTimeInput`

Locale-ordered segmented spinbuttons (`role="group"` containing `<input type="text" role="spinbutton">` segments and
`aria-hidden="true"` literal separators) for hour, minute, optional second, and locale AM/PM day period that submit ISO
times (`HH:mm` or `HH:mm:ss`) through a hidden `<input>`.

| Prop / event    | Type                                                                    | Default       | Meaning                                                                                        |
| --------------- | ----------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------- |
| `v-model`       | `string \| null`                                                        |               | Controlled ISO time value (`null` while empty or partly filled)                                |
| `defaultValue`  | `string \| null`                                                        |               | Initial value when uncontrolled, restored on form reset                                        |
| `granularity`   | `"hour" \| "minute" \| "second"`                                        | `"minute"`    | Smallest unit shown (`"hour"`, `"minute"`, or `"second"`)                                      |
| `hourCycle`     | `12 \| 24`                                                              | locale        | Clock format (`12` shows the AM/PM `dayPeriod` segment; `24` omits it)                         |
| `min` / `max`   | `string`                                                                |               | Earliest and latest valid ISO time (`"09:00"`, `"17:30:00"`); values outside are invalid       |
| `locale`        | `string`                                                                | page `[lang]` | Locale for segment order, separators, localized unit labels, AM/PM names, and default clock    |
| `disabled`      | `boolean`                                                               | `false`       | Disables all segments and the hidden input (also inherits `JokiField` and `<fieldset disabled>`) |
| `readonly`      | `boolean`                                                               | `false`       | Keeps segments focusable while blocking edits and validation errors                            |
| `required`      | `boolean`                                                               | `false`       | Blocks form submission when empty                                                              |
| `name` / `form` | `string`                                                                | `JokiField`   | Name and form association for the hidden `<input>`                                             |
| `controller`    | `TimeInputController`                                                   |               | External controller from `createTimeInputController()`                                         |
| `as`            | `PolymorphicAs`                                                                | `"div"`       | Root element rendered for the group                                                            |
| `@value-change` | `(value: string \| null, details: TimeInputValueChangeDetails) => void` |               | Cancelable value change (`"input-change" \| "step-key" \| "paste" \| "reset" \| "imperative"`) |

```vue
<JokiTimeInput v-model="time" name="startTime" min="09:00" max="17:30" />
```

- Without slot content, `JokiTimeInput` renders every segment in the locale's order with `JokiTimeInputSegment`. Pass a
  default slot receiving `{ value, segments, disabled, readonly, required, invalid, empty }` for custom markup.
- The root carries `data-state="empty" | "partial" | "filled"` plus `data-empty`, `data-disabled`, `data-readonly`,
  `data-required`, and `data-invalid`. Each editable `JokiTimeInputSegment` carries `data-state="empty" | "filled"`,
  `data-type`, `aria-label`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext` (`"Empty"` when
  empty), and `aria-invalid`.
- Typing digits fills each segment and auto-advances when complete (swallowing trailing separators like `:` or space),
  typing `a`/`p` or the locale's day-period prefix toggles AM/PM in 12-hour mode, `ArrowLeft`/`ArrowRight` move between
  segments (swapped in RTL), `ArrowUp`/`ArrowDown` wrap by 1, `PageUp`/`PageDown` step by 3 hours / 15 minutes / 15
  seconds, `Home`/`End` jump to bounds, `Backspace` deletes or moves back, pasting parses ISO times, and `Enter`
  finishes typing and submits the form.
- Inside `JokiField`, clicking `JokiFieldLabel` focuses the first segment, and partial, out-of-range, or required
  values report native constraint validation to `JokiFieldError`.

### `JokiTimeline`

A list or WAI-ARIA feed of dated events with one roving tab stop, arrow-key and `Home`/`End` movement, `PageDown`/`PageUp` feed navigation, status markers, and server-rendered HTML that works before hydration.

| `JokiTimeline` prop / expose | Type                           | Default      | Meaning                                                                                        |
| ---------------------------- | ------------------------------ | ------------ | ---------------------------------------------------------------------------------------------- |
| `orientation`                | `"vertical" \| "horizontal"`   | `"vertical"` | Arrow-key axis (`ArrowDown`/`ArrowUp` or RTL-aware `ArrowLeft`/`ArrowRight`)                   |
| `loop`                       | `boolean`                      | `true`       | Wraps arrow navigation from the last event to the first and back                               |
| `feed`                       | `boolean`                      | `false`      | Switches to `role="feed"` / `role="article"` with `aria-posinset`, `aria-setsize`, and `PageDown`/`PageUp` |
| `busy`                       | `boolean`                      | `false`      | Sets `aria-busy="true"` and `data-busy` while loading or updating a feed (ignored in list mode) |
| `as`                         | `PolymorphicAs`                       | `"div"`      | Root element rendered for the timeline container                                               |
| `focus(value?)`              | `(value?: string) => void`     |              | Exposed method: focuses the event matching `value`, or the event holding the current tab stop  |

| `JokiTimelineItem` prop / expose | Type                                     | Default | Meaning                                                                                        |
| -------------------------------- | ---------------------------------------- | ------- | ---------------------------------------------------------------------------------------------- |
| `value`                          | `string`                                 |         | Identifies the event for `JokiTimeline`'s `focus(value)`                                       |
| `status`                         | `"complete" \| "current" \| "upcoming"`  |         | Process step status; `"current"` sets `aria-current="step"` and claims the initial tab stop    |
| `as`                             | `PolymorphicAs`                                 | `"div"` | Element rendered for the event                                                                 |
| `focus()`                        | `() => void`                             |         | Exposed method: moves focus to this event                                                      |

Parts inside `JokiTimelineItem`:

- `JokiTimelineMarker` (`as="div"`, `aria-hidden="true"`): decorative dot or icon on the line
- `JokiTimelineConnector` (`as="div"`, `aria-hidden="true"`): decorative line between events
- `JokiTimelineTitle` (`as="div"`): names its event through `aria-labelledby`
- `JokiTimelineTime` (`as="time"`): timestamp (`datetime` passes through) that describes its event through `aria-describedby`
- `JokiTimelineDescription` (`as="div"`): extra event copy that describes its event through `aria-describedby`

```vue
<JokiTimeline aria-label="Order history">
  <JokiTimelineItem value="placed" status="complete">
    <JokiTimelineMarker />
    <JokiTimelineConnector />
    <JokiTimelineTitle>Order placed</JokiTimelineTitle>
    <JokiTimelineTime datetime="2026-11-01">Nov 1</JokiTimelineTime>
    <JokiTimelineDescription>We received your order.</JokiTimelineDescription>
  </JokiTimelineItem>
  <JokiTimelineItem value="shipped" status="current">
    <JokiTimelineMarker />
    <JokiTimelineConnector />
    <JokiTimelineTitle>Shipped</JokiTimelineTitle>
    <JokiTimelineTime datetime="2026-11-03">Nov 3</JokiTimelineTime>
    <JokiTimelineDescription>On its way with the carrier.</JokiTimelineDescription>
    <a href="#track">Track package</a>
  </JokiTimelineItem>
</JokiTimeline>
```

- Every item and its parts carry `data-state` (`"complete"`, `"current"`, or `"upcoming"` when `status` is set) and `data-orientation`. The first and last items carry `data-first` and `data-last`.
- Root publishes `--joki-timeline-count` and each item publishes `--joki-timeline-index` in document order, updating automatically when events are added, removed, or reordered.
- Arrow keys move only when focus is on the event itself so links, buttons, or inputs inside an event keep their own keys and tab order. In `feed` mode, `PageDown` and `PageUp` move between articles from anywhere inside an article and stop at either end.
- Server HTML renders `role="list"` (or `role="feed"`), `aria-current="step"`, `<time>`, `aria-labelledby`, and one `tabindex="0"` on the first item so it works before hydration and hydrates without mismatches; on mount, `status="current"` claims the initial tab stop and `aria-describedby`, `data-first`/`data-last`, feed positions, and CSS variables reconcile.

### `JokiToolbar`

A composite bar (`role="toolbar"`) of buttons, links, text inputs, toggles, toggle groups, and menu triggers that shares one tab stop and moves focus with arrow keys, Home, and End.

| Prop          | Type                         | Default        | Meaning                                                                             |
| ------------- | ---------------------------- | -------------- | ----------------------------------------------------------------------------------- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Arrow axis; swaps `ArrowLeft` and `ArrowRight` right to left                        |
| `loop`        | `boolean`                    | `true`         | Wraps arrow navigation from the last item to the first and back                     |
| `disabled`    | `boolean`                    | `false`        | Disables every item in the toolbar while keeping one tab stop (`aria-disabled`)     |
| `as`          | `PolymorphicAs`                     | `"div"`        | Element rendered for the toolbar container                                          |

Parts:

- `JokiToolbarButton` (`as="button"`, `disabled`, `focusableWhenDisabled` default `true`, exposes `focus()`)
- `JokiToolbarLink` (`as="a"`, `disabled`, `focusableWhenDisabled` default `true`, exposes `focus()`)
- `JokiToolbarInput` (`as?: "input" | "textarea"` default `"input"`, `v-model`, `disabled`, `focusableWhenDisabled` default `true`, exposes `focus()`)
- `JokiToolbarGroup` (`as="div"`, `role="group"`, `disabled` propagates to controls inside)
- `JokiToolbarSeparator` (`as="div"`, `role="separator"`, `aria-orientation` perpendicular to the toolbar)

`JokiToggle`, `JokiToggleGroup`, and `JokiMenuTrigger` placed inside `JokiToolbar` (or `JokiToolbarGroup`) automatically join the toolbar's single tab stop and roving navigation.

```vue
<JokiToolbar aria-label="Formatting">
  <JokiToggleGroup v-model="styles" multiple aria-label="Text style">
    <JokiToggle value="bold">Bold</JokiToggle>
    <JokiToggle value="italic">Italic</JokiToggle>
  </JokiToggleGroup>
  <JokiToolbarSeparator />
  <JokiToolbarButton @click="undo">Undo</JokiToolbarButton>
  <JokiMenu>
    <JokiMenuTrigger>Font</JokiMenuTrigger>
    <JokiMenuContent aria-label="Font">
      <JokiMenuItem @select="setFont('sans')">Sans</JokiMenuItem>
      <JokiMenuItem @select="setFont('serif')">Serif</JokiMenuItem>
    </JokiMenuContent>
  </JokiMenu>
  <JokiToolbarInput v-model="comment" aria-label="Comment" />
  <JokiToolbarLink href="#help">Help</JokiToolbarLink>
</JokiToolbar>
```

- Keeps a single tab stop on the last focused control (or the first enabled control before focus enters); call `focus()` on the toolbar ref to move focus to it.
- Text inputs keep `Home`, `End`, `Shift`-selection, and internal arrow keys for caret movement, releasing roving focus only at the text edge and placing the caret at the entry edge when roving into the input.
- Follows ancestor `<fieldset disabled>` state automatically.

### `JokiTriggerMenu`

Typing a trigger character (such as `@`, `#`, or `/`) inside a `<textarea>` or `<input>` opens a top-layer suggestion listbox anchored at the trigger's caret position. Text after the trigger filters the suggestions (synchronously or through an abortable async loader), `Enter` or `Tab` inserts the chosen item in place of the trigger and query with native undo support, and `Escape` or a space closes the menu while keeping focus in the field.

`JokiTriggerMenu` is generic over its items, `Item extends TriggerMenuItemData` (`{ value, label, keywords?, disabled? }`).

| Prop / event    | Type                                                      | Default                                                     | Meaning                                                                                        |
| --------------- | --------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `triggers`      | `readonly TriggerDefinition<Item>[]`                      |                                                             | Trigger characters (`char`), boundaries (`"word"` \| `"start"` \| `"line"` \| `"anywhere"`), `spaces`, `pattern`, `maxLength`, static or async `items`, `filter`, and `insert` |
| `v-model:open`  | `boolean`                                                 |                                                             | Controlled open state                                                                          |
| `loop`          | `boolean`                                                 | `true`                                                      | Wraps `ArrowDown` and `ArrowUp` from the last option to the first                              |
| `placement`     | `PlacementOptions`                                        | `{ side: "bottom", align: "start", offset: 4, padding: 8 }` | Where the listbox sits relative to the trigger character                                       |
| `@open-change`  | `(open: boolean, details: TriggerMenuOpenChangeDetails)`  |                                                             | Fires before the menu opens or closes, with `details.reason`, `details.trigger`, and `details.cancel()` |
| `@query-change` | `(query: string, details: TriggerMenuQueryChangeDetails)` |                                                             | Fires as the text after the trigger changes                                                    |
| `@select`       | `(item: Item, details: TriggerMenuSelectDetails<Item>)`   |                                                             | Fires when an item is chosen; call `details.insert(...)` or `details.cancel()` to customize insertion |

Parts:

- `JokiTriggerMenuInput`: renders `<textarea>` by default, or `<input role="combobox">` with `as="input"`. Supports `v-model`, `defaultValue`, `JokiField` wiring via `useFieldControl`, and exposes `focus()`.
- `JokiTriggerMenuContent`: top-layer manual popover (`popover="manual"`) anchored to the trigger's caret rectangle, staying steady as the query grows. Acts as `role="listbox"` directly unless `JokiTriggerMenuList` is rendered inside it.
- `JokiTriggerMenuList`: optional `role="listbox"` wrapper inside `JokiTriggerMenuContent` when rendering headers, footers, or an empty state alongside options.
- `JokiTriggerMenuItem`: takes `index` into the scoped slot's `items`. Sets `role="option"`, `aria-selected`, `data-highlighted`, and `data-disabled`; pressing keeps focus and the caret in the field.
- `JokiTriggerMenuEmpty`: polite status shown when open with zero matches; rendering it keeps the menu open when a query matches nothing.
- `JokiTriggerMenuStatus`: polite `role="status"` live region announcing loading, match counts, or empty state.

```vue
<JokiTriggerMenu :triggers="[{ char: '#', items: loadIssues }]">
  <template #default="{ items }">
    <JokiTriggerMenuInput v-model="note" aria-label="Note" />
    <JokiTriggerMenuContent class="panel">
      <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
        {{ item.label }}
      </JokiTriggerMenuItem>
      <JokiTriggerMenuEmpty>No matching issues</JokiTriggerMenuEmpty>
    </JokiTriggerMenuContent>
    <JokiTriggerMenuStatus class="sr-only" />
  </template>
</JokiTriggerMenu>
```

- Opening requires a user edit touching the trigger; focusing a field or moving the caret into an existing match does not open it.
- Pressing `Escape` dismisses the match so it stays closed through edits inside it until its trigger is deleted and retyped, a new trigger is typed, or `Ctrl+Space` reopens it.
- Async loaders receive `{ signal: AbortSignal }`; typing a newer query or closing the menu aborts the in-flight request and ignores late results.

### `JokiTokenInput`

Multiline `contenteditable` text editor with inline atomic tokens (such as mentions, files, and skills), pluggable codec serialization (`defaultCodec`: `[@label](type:value)`), undo/redo history, clipboard and drag-and-drop round-tripping, SSR pre-hydration adoption, `JokiField` wiring, and automatic `JokiTriggerMenu` integration.

| Prop / event          | Type                                                            | Default        | Meaning                                                                                                  |
| --------------------- | --------------------------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------- |
| `v-model`             | `TokenInputValue` (`(string \| Token)[]`)                       |                | Controlled value                                                                                         |
| `default-value`       | `TokenInputValue`                                               | `[]`           | Initial uncontrolled value and form reset target                                                         |
| `submit-on`           | `"enter" \| "mod+enter" \| "none"`                              | `"enter"`      | Shortcut that calls `@submit` or submits the owning form (`Shift+Enter` always inserts a newline)        |
| `token-deletion`      | `"whole" \| "select" \| "revert"`                               | `"whole"`      | How `Backspace`/`Delete` handles an adjacent token: remove at once, arm/select first, or revert to text  |
| `copy`                | `"codec" \| "label"`                                            | `"codec"`      | What copying writes to `text/plain` (`text/html` always carries `data-joki-tokens` for rich paste-back)  |
| `codec`               | `TokenCodec`                                                    | `defaultCodec` | Serializer/parser used by clipboard, forms, `toText`, and `fromText`                                     |
| `get-token-description` | `(token: Token) => string`                                    | type + status  | Visually hidden screen-reader description appended to each token's label                                 |
| `history`             | `UndoStackOptions`                                              | `{ limit: 100, groupDelay: 500 }` | Undo history depth and typing-group delay                                                   |
| `disabled`            | `boolean`                                                       | `false`        | Disables editing, focus, and form submission; follows `JokiField` and ancestor `<fieldset disabled>`     |
| `readonly`            | `boolean`                                                       | `false`        | Keeps focus and form submission while preventing edits                                                   |
| `required`            | `boolean`                                                       | `false`        | Blocks form submission while empty                                                                       |
| `name` / `form`       | `string`                                                        |                | Form field name (falls back to `JokiField`'s `name`) and external `<form id>` association                |
| `controller`          | `TokenInputController`                                          |                | Imperative controller from `createTokenInputController()`, including `controller.editor` for an outside `JokiTriggerMenu` |
| `@submit`             | `(value: TokenInputValue, details: TokenInputSubmitDetails)`    |                | Runs on the submit shortcut instead of calling `form.requestSubmit()`                                    |
| `@value-change`       | `(value: TokenInputValue, details: TokenInputValueChangeDetails)` |              | Fires before each edit commits; call `details.cancel()` to reject the edit                               |

Parts and helpers:

- `JokiTokenInput`: renderless root providing family context and `TEXT_EDITOR` for nested `JokiTriggerMenu`, teleporting `#token="{ token, selected, pending, unresolved, disabled, readonly }"` into each token host, rendering a visually hidden `<textarea>` for forms, and exposing `getValue`, `setValue`, `getText`, `getLabel`, `insert`, `updateToken`, `removeToken`, `undo`, `redo`, `canUndo`, `canRedo`, `clear`, `focus`, and `editor`.
- `JokiTokenInputEditor`: renders a `role="textbox"` `aria-multiline="true"` `contenteditable` element (`as` defaults to `"div"`) with `placeholder` (`aria-placeholder`), `data-joki-token-editor`, `data-state="empty" | "filled"`, `data-disabled`, `data-readonly`, and `data-required`.
- `JokiTokenInputToken`: chip wrapper inside `#token` (`as` defaults to `"span"`) with `data-state="selected" | "unselected"`, `data-token-type`, `data-pending`, `data-unresolved`, `data-disabled`, and `data-readonly`.
- `JokiTokenInputTokenRemove`: pointer-only remove control inside `#token` (`as` defaults to `"span"`, `aria-hidden="true"`) that removes its token while keeping focus and the caret in the editor.
- Helpers: `createTokenInputController()` from `"joki-ui"`, and `defaultCodec`, `toText(value, codec?)`, `fromText(text, codec?)`, and `toLabel(value)` from `"joki-ui/token"`. `defaultCodec` escapes special characters in `label`, `type`, and `value` so any non-empty `token.type` round-trips losslessly (empty `token.type` throws a `RangeError`); only `type`, `value`, and `label` survive serialization (`id`, `status`, and `data` are omitted, and `fromText` assigns fresh ids).

```vue
<JokiTokenInput v-model="prompt" name="prompt" @submit="send">
  <JokiTriggerMenu :triggers="[{ char: '@', type: 'file', items: files }]">
    <template #default="{ items }">
      <JokiTokenInputEditor aria-label="Prompt" placeholder="Ask anything" />
      <JokiTriggerMenuContent class="panel">
        <JokiTriggerMenuItem v-for="(item, index) in items" :key="item.value" :index="index">
          {{ item.label }}
        </JokiTriggerMenuItem>
      </JokiTriggerMenuContent>
    </template>
  </JokiTriggerMenu>
  <template #token="{ token }">
    <JokiTokenInputToken class="chip">
      {{ token.label }}
      <JokiTokenInputTokenRemove>×</JokiTokenInputTokenRemove>
    </JokiTokenInputToken>
  </template>
</JokiTokenInput>
```

### `JokiAccordion`

Single- or multi-item expandable sections built on native `<details>` grouping (sharing a generated `name` attribute in single mode so server-rendered panels stay mutually exclusive before hydration). `JokiAccordionTrigger` and `JokiAccordionPanel` require an enclosing `JokiAccordionItem`.

| Prop           | Part                | Type                | Default | Meaning                                                               |
| -------------- | ------------------- | ------------------- | ------- | --------------------------------------------------------------------- |
| `v-model`      | `JokiAccordion`     | `readonly string[]` |         | Controlled set-valued open item values (`string[]` in both single and multiple modes) |
| `defaultValue` | `JokiAccordion`     | `readonly string[]` | `[]`    | Initial set of open item values when uncontrolled                     |
| `multiple`     | `JokiAccordion`     | `boolean`           | `false` | Allows more than one item to stay open at once                        |
| `collapsible`  | `JokiAccordion`     | `boolean`           | `true`  | Allows closing the sole open item in single mode                      |
| `disabled`     | `JokiAccordion`     | `boolean`           | `false` | Disables every item and sets `data-disabled` on the root element      |
| `as`           | `JokiAccordion`     | `PolymorphicAs`            | `"div"` | Rendered root element tag                                             |
| `value`        | `JokiAccordionItem` | `string`            |         | Unique item value tracked in `v-model`                                |
| `disabled`     | `JokiAccordionItem` | `boolean`           | `false` | Disables this item's collapsible `<details>`                          |
| `focus()`      | `JokiAccordion`     | exposed method      |         | Moves focus to the first enabled item trigger                         |

`JokiAccordionItem` passes `{ open }` to its default slot and sets `data-state="open" | "closed"`, `data-disabled`, and `--joki-collapsible-panel-height` via `JokiCollapsible`.

```vue
<JokiAccordion v-model="open">
  <JokiAccordionItem value="vapor">
    <JokiAccordionTrigger>Why Vue Vapor?</JokiAccordionTrigger>
    <JokiAccordionPanel>Compiles directly to DOM operations without a virtual DOM.</JokiAccordionPanel>
  </JokiAccordionItem>
</JokiAccordion>
```

### `JokiTree`

Hierarchical WAI-ARIA tree view (`role="tree"` / `role="treeitem"` / `role="group"`) driven by an XState machine with single roving tab stop, RTL-aware branch expansion, typeahead, single or multiple selection, `*` sibling expansion, and ancestor focus fallback when an external expansion change hides the focused node.

| Prop               | Type                                  | Default | Meaning                                                              |
| ------------------ | ------------------------------------- | ------- | -------------------------------------------------------------------- |
| `items`            | `readonly TreeItemData[]`             |         | Nested nodes (`{ value, label, disabled?, children? }`)              |
| `v-model`          | `string \| readonly string[] \| null` |         | Controlled selected node value (or array when `multiple` is true)    |
| `defaultValue`     | `string \| readonly string[] \| null` | `null`  | Initial selected value when uncontrolled                             |
| `v-model:expanded` | `readonly string[]`                   |         | Controlled expanded branch node values                               |
| `defaultExpanded`  | `readonly string[]`                   | `[]`    | Initial expanded branch values when uncontrolled                     |
| `multiple`         | `boolean`                             | `false` | Sets `aria-multiselectable="true"` and enables `Ctrl`/`Cmd+A`        |
| `current`          | `string \| null`           |         | Sets `aria-current="page"` and `data-current` on the matching item   |
| `as`               | `PolymorphicAs`                   | `"div"` | Rendered root element tag                                            |
| `focus()`          | exposed method                    |         | Moves focus to the active roving treeitem                            |

Default slot receives `{ item, level, selected, expanded }`. Each item sets `aria-label`, `aria-level`, `aria-posinset`, `aria-setsize`, `aria-selected`, `aria-expanded` (on branches), `aria-disabled` (when disabled), `aria-current="page"` (when matching `current`), `data-state="checked" | "unchecked"`, `data-disabled`, and `data-current`. Keyboard: `ArrowUp`/`ArrowDown` move across visible items, `ArrowRight`/`ArrowLeft` expand/enter or collapse/move to parent (mirrored in RTL), `Home`/`End` jump to ends, `*` expands sibling branches, `Enter` selects/toggles, `Space` selects, printable characters run typeahead, and `Ctrl`/`Cmd+A` toggles all non-disabled visible items when `multiple` is true.

```vue
<JokiTree v-model="selected" v-model:expanded="expanded" :items="nodes" aria-label="Files">
  <template #default="{ item, level }">
    <span>{{ item.label }}</span>
  </template>
</JokiTree>
```

## Before hydration: `joki-ui/early`

Until the app's JavaScript has loaded and hydrated the page, the server's HTML does not answer a click. `joki-ui/early`
exports functions for a small inline script in the page's `<head>` that answer the first input, and leave the page as
the components adopt it on hydration. They use the DOM only: the entry imports nothing from Vue or XState, and nothing
runs until a function is called. Each function adds one listener per event to the document, so elements rendered after
it ran need nothing more, and it installs once per document: a second call with the same selector does nothing (the
selectors installed are listed in `data-joki-dialog-input` and `data-joki-tabs-input` on `<html>`). A listener leaves
alone an event that another listener already handled with `preventDefault()`.

```ts
// head-script.ts, bundled into an inline <script> in the page's <head>
import { openDialogOnInput, selectTab, selectTabsOnInput } from "joki-ui/early";

openDialogOnInput({
  control: ".search-button",
  dialog: "#search-dialog",
  shortcut: (event) => (event.ctrlKey || event.metaKey) && event.key === "k",
  onOpen: (dialog) => dialog.querySelector("input")?.focus(),
});
selectTabsOnInput({ onSelect: (list, value) => localStorage.setItem("package-manager", value) });
```

- `openDialogOnInput({ control, dialog, shortcut?, onOpen? })` opens the `<dialog>` that `dialog` selects, the one a
  `JokiDialogContent` renders, with `showModal()` when a click lands on an element that `control` selects or a key
  makes `shortcut` return `true`, and calls `onOpen` with it. It calls `preventDefault()` on that click or key, so a
  control may be a link to a search page for a browser without scripts. Text typed into the dialog stays through
  hydration. Returns a cleanup function that removes its document listeners.
- `selectTabsOnInput({ list?, loop?, activation?, onSelect? })` answers the `JokiTabs` lists that `list` selects
  (`[role="tablist"][data-joki-tabs]` by default, leaving `JokiCarouselIndicatorGroup` and non-Joki tablists alone) as
  `JokiTabs` does: a click selects a tab, and the arrows, Home and End move focus between the enabled tabs, read from
  the list's `aria-orientation` and swapped right to left, and select the tab they reach unless `activation` is
  `"manual"`. Give `loop` and `activation` the values of the tabs' own props. `onSelect` receives the list and the
  value of each tab it selects, to remember the choice. Returns a cleanup function that removes its document listeners.
- `selectTab(list, value)` selects a tab of a `JokiTabs` list by its value, as the tabs render it, and returns whether
  the list has such an enabled tab: for a script that restores a remembered choice before the page paints. Each panel
  keeps its own `hiddenUntilFound` policy (`hidden` or `hidden="until-found"`).

The listeners stay after hydration. A hydrated trigger opens its dialog before the click reaches the document, and the
script then leaves it alone; the hydrated tabs handle their keys first. A dialog the shortcut opens after hydration
reports `v-model:open` as `true`.

Bundle the script into one file and inline it, for example with `vite build` and `rolldownOptions: { input:
"head-script.ts", output: { format: "iife" } }`. The package check bundles `consumer/early.ts` that way from the packed
package: 3073 bytes minified, 1326 bytes with gzip, and no module of Vue or XState in it.

## Placement

`PlacementOptions` is `{ side?, align?, offset?, padding?, strategy? }`. The panel opens on `side` (default `bottom`)
when it fits there and on the opposite side when only that one fits, lines up with its anchor by `align` (default
`center`), sits `offset` pixels from it, and stays `padding` pixels inside the viewport. A panel too tall for either
side stays on `side`, shortened to the room there.

`strategy` picks who places the panel:

- `script`, the default: joki-ui measures the anchor and the panel when it opens and again on scroll or resize, not
  when the panel's own content changes size.
- `css`: the browser places it with CSS anchor positioning, with nothing measured and no scroll or resize listener.
  While the panel is open, its anchor's inline `anchor-name` holds a name unique to that panel, and the panel gets
  `position-anchor`, a `position-area` from `side` and `align`, the `offset` as its margin on the anchor's side, the
  `padding` as its margins on the far edges, and `position-try-fallbacks` that flip it as script placement does. A
  point-like anchor such as a context menu's pointer, and a browser without anchor positioning, fall back to `script`.

A panel on its requested side or flipped to the other one, and a `center` panel above or below its anchor, land
where script placement puts them. Otherwise the two differ where script placement slides a panel along its anchor to
keep it inside the viewport, because the browser counts such a slide as not fitting:

- A `start` or `end` panel that overruns the viewport past the anchor's edge centres on the anchor and slides inside
  the padding. That lands where the script clamps it once the overrun is at least half the panel's width; a smaller
  overrun leaves it centred on the anchor, short of the padding.
- A `left` or `right` panel that would have to slide up or down drops below or above the anchor, aligned to its end.
- `data-side` always names the requested side and `data-align` names the requested alignment (`start`, `center`, or
  `end`). Under `script`, `data-resolved-side` names the actual side after any flip; under `css`, `data-resolved-side`
  is omitted and `--joki-transform-origin` keeps the requested side because the browser does not report which fallback
  it chose.
- `side` is physical (`left` and `right` stay physical in RTL) while `align` is logical (`start` and `end` mirror
  horizontally in RTL) identically in both `script` and `css`.
- A panel whose anchor scrolls out of the viewport goes with it, where script placement holds it inside the padding.

`tests/shared/anchored-placement.test.ts` places a panel at each of these positions.

Either way, the panel publishes three custom properties for its stylesheet:

- `--joki-anchor-width`: the anchor's width, to make a select popup as wide as its trigger.
- `--joki-available-height`: the room on the side it opened on, for `max-height`; under `css`, the padded viewport
  height (`100dvh`), with a panel too tall for either side shortened by a fallback instead. Script placement measures
  the viewport as the document's client height. The two measurements can differ; no test shows a case where they do.
- `--joki-transform-origin`: the edge facing the anchor, for an opening animation.

## Styling

Style the elements you render. The library sets these attributes for state selectors:

- every popup and disclosure trigger and panel, the dialog included: `data-state`, `open` or `closed`, beside the trigger's `aria-expanded`;
  a collapsible's `<details>` too, whose own `open` attribute says the same (other triggers use their own states, such as `JokiStepperTrigger`'s `complete`, `current`, or `upcoming`);
- a menu item, select option or command item: `data-highlighted` on the active one, and `data-disabled` with `aria-disabled` when
  disabled;
- a select option: `aria-selected`, and `data-state`, `checked` or `unchecked`;
- a tab and a tab panel: `data-state`, `active` or `inactive`, and `data-orientation`, which the tab list carries
  too; a disabled tab has `data-disabled` with `aria-disabled`.

Every popup opens in the browser's native top layer (`<dialog>` or `popover="manual"`), so ancestor `overflow`,
`z-index`, and `transform` rules cannot clip it.

## Tests

`moon run joki-ui:test` runs the library's tests in Chromium through
[`@joki-ui/vapor-testing`](../vapor-testing/README.md); `moon run joki-ui:typecheck` checks its types;
`moon run joki-ui:package` packs and tests the library in a standalone Vite consumer; and `moon run joki-ui:nuxt`
packs and tests `joki-ui/nuxt` SSR and Chromium hydration in a standalone Nuxt app.

## Size against ui-sdk

`moon run joki-ui:size` builds the same docs page twice, with Vite in production mode: `size/joki-ui` with a
`JokiPopover` and a `JokiSelect`, and `size/ui-sdk` with ui-sdk's `Popover` and `Select` (`@ui-sdk/vue`, pinned in the
workspace catalog). It fails unless joki-ui's JavaScript is smaller than ui-sdk's for the whole page and for the library
with Vue left external, in raw bytes, gzip and Brotli. The reference is ui-sdk itself, so the check has no budget to
keep up to date. `moon run verify` runs it, and in CI it writes the table to the job summary.

With ui-sdk 0.1.0-beta.20, each compressed at its tool's highest level:

| Build                                       |   gzip | Brotli |
| ------------------------------------------- | -----: | -----: |
| joki-ui, Vapor app: the whole page          |  59816 |  53618 |
| ui-sdk, virtual-DOM app: the whole page     |  99823 |  88312 |
| joki-ui with XState, Vue left external      |  33523 |  29886 |
| ui-sdk, Vue left external                   |  74137 |  65410 |
| joki-ui alone, Vue and XState left external |   6908 |   6176 |

ui-sdk's components do more than joki-ui's (pages, async options, presentation modes), so the table compares what a
docs page ships, not equal features. In an app that already ships XState, joki-ui adds only its own 6 kB.
