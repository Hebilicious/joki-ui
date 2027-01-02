# Changelog

## [1.0.0-beta.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.16.0...joki-ui@1.0.0-beta.0) (2027-01-02)

### ⚠ BREAKING CHANGES

- fix JokiTextarea undefined v-model and unify form reset across all 21 form controls ([#201](https://github.com/Hebilicious/joki-ui/pull/201), [`213803a`](https://github.com/Hebilicious/joki-ui/commit/213803aa88b2ac6e388697dfe7336a764828a9d0))
- normalize autocomplete/inputmode casing, align JokiRating API, fix ToolbarInput SSR textarea ([#200](https://github.com/Hebilicious/joki-ui/pull/200), [`01c6457`](https://github.com/Hebilicious/joki-ui/commit/01c645742a769dcbc6a643ea73765c9549a906c1))
- nominally brand all 15 controller types with phantom unique symbols ([#199](https://github.com/Hebilicious/joki-ui/pull/199), [`fe7f33d`](https://github.com/Hebilicious/joki-ui/commit/fe7f33dc0f28634ad689c9fb4b47ccaa56388dcd))
- fix boolean shorthand, readonly emit, select nullish items, and add AST convention checks ([#198](https://github.com/Hebilicious/joki-ui/pull/198), [`589bb08`](https://github.com/Hebilicious/joki-ui/commit/589bb085d381990e2e472eed0a594381987da850))
- align effect option overloads, fix JokiResolver acronym lookup, and set inert on closing JokiDrawerContent ([#196](https://github.com/Hebilicious/joki-ui/pull/196), [`3923f47`](https://github.com/Hebilicious/joki-ui/commit/3923f47b0ebd1128e5b533e7e521a243c41a644e))
- make openChange cancelable pre-update and adopt pre-hydration input edits ([#194](https://github.com/Hebilicious/joki-ui/pull/194), [`4cdd5eb`](https://github.com/Hebilicious/joki-ui/commit/4cdd5eb0a4d323a1d43ff80dfd77720358b2482e))
- replace leading Joki prefix and ship joki-ui/resolver ([#189](https://github.com/Hebilicious/joki-ui/pull/189), [`4acb91d`](https://github.com/Hebilicious/joki-ui/commit/4acb91d3dc2bef9c821217ad53048d771ba812d9))
- fix polymorphic as semantics, widen to Component, and restrict native-only parts ([#184](https://github.com/Hebilicious/joki-ui/pull/184), [`6f2b4ab`](https://github.com/Hebilicious/joki-ui/commit/6f2b4aba7f2117c56a40cdef17fda6826196b546))
- fix Accordion wrappers, Field wiring, Tree hooks, and state vocabularies ([#175](https://github.com/Hebilicious/joki-ui/pull/175), [`7c51d7e`](https://github.com/Hebilicious/joki-ui/commit/7c51d7e6bc1c5ddf14eed2fd04c77cf706669a84))
- narrow generic v-model and event types on five families ([#174](https://github.com/Hebilicious/joki-ui/pull/174), [`7417e9e`](https://github.com/Hebilicious/joki-ui/commit/7417e9ee56e13c284069fd26dd9f19a57e4b04af))
- preserve typed value identity and decouple form validity ([#171](https://github.com/Hebilicious/joki-ui/pull/171), [`18b6ad9`](https://github.com/Hebilicious/joki-ui/commit/18b6ad91627d6de2833365d9cc66e1f92732f91a))
- omit data-state on highlight-only items ([#170](https://github.com/Hebilicious/joki-ui/pull/170), [`8e6f0b7`](https://github.com/Hebilicious/joki-ui/commit/8e6f0b7164970eeb22a893cae279a9b2b193fda8))
- hide internal symbols in WeakMaps, brand DateInput/TimeInput controllers, and return null when detached ([#181](https://github.com/Hebilicious/joki-ui/pull/181), [`00291ca`](https://github.com/Hebilicious/joki-ui/commit/00291ca989f99c33e2d9e9cf39206ad8315859f7))
- align RTL strategies and standardize data-side, data-resolved-side, and data-align ([#180](https://github.com/Hebilicious/joki-ui/pull/180), [`a8bda20`](https://github.com/Hebilicious/joki-ui/commit/a8bda201e538eec7e268d6d7bec339cad2433423))
- wire usePresence exit animations into remaining overlays ([#179](https://github.com/Hebilicious/joki-ui/pull/179), [`4e77599`](https://github.com/Hebilicious/joki-ui/commit/4e775993a1ae402a03a91a85f1f9726a1806142b))
- change focusOnOpen prop from getter function to boolean ([#177](https://github.com/Hebilicious/joki-ui/pull/177), [`f97e0a0`](https://github.com/Hebilicious/joki-ui/commit/f97e0a0a554937407806d3554977adaf0199be29))
- widen exported *ChangeReason unions with (string & {}) ([#168](https://github.com/Hebilicious/joki-ui/pull/168), [`c25ff2b`](https://github.com/Hebilicious/joki-ui/commit/c25ff2b35422a43eac8913200890cc71052a3d2c))
- prefix component-scoped --joki-* properties by family and unify units ([#167](https://github.com/Hebilicious/joki-ui/pull/167), [`fac3f1b`](https://github.com/Hebilicious/joki-ui/commit/fac3f1b1e264a6c7fe64196456fe7f0421b5668e))
- clean root exports, add color/token subpaths, make HoverWarmGroup opaque ([#166](https://github.com/Hebilicious/joki-ui/pull/166), [`ac3ab7c`](https://github.com/Hebilicious/joki-ui/commit/ac3ab7c54352c0ffed4e5eeb903e5653580a4068))
- unify cross-family prop, part, event, and type naming ([#165](https://github.com/Hebilicious/joki-ui/pull/165), [`c1fd3c9`](https://github.com/Hebilicious/joki-ui/commit/c1fd3c90111ee777c9ef625ba81951dfcf6ef428))
- unify controlled and uncontrolled ownership across families ([#164](https://github.com/Hebilicious/joki-ui/pull/164), [`9cbb997`](https://github.com/Hebilicious/joki-ui/commit/9cbb997f136c10bacb3aa4ee62733a11a9638d5f))
- brand Toaster as an opaque nominal type ([#158](https://github.com/Hebilicious/joki-ui/pull/158), [`70e88a3`](https://github.com/Hebilicious/joki-ui/commit/70e88a367d76bc5918fea05224f10024fb7f0c3c))
- require typed runtime context for services and align async error to null ([#156](https://github.com/Hebilicious/joki-ui/pull/156), [`5138334`](https://github.com/Hebilicious/joki-ui/commit/51383347b51bb0bd4f7d11ba62c17c28ade71579))

### Features

- nominally brand all 15 controller types with phantom unique symbols ([#199](https://github.com/Hebilicious/joki-ui/pull/199), [`fe7f33d`](https://github.com/Hebilicious/joki-ui/commit/fe7f33dc0f28634ad689c9fb4b47ccaa56388dcd))
- make openChange cancelable pre-update and adopt pre-hydration input edits ([#194](https://github.com/Hebilicious/joki-ui/pull/194), [`4cdd5eb`](https://github.com/Hebilicious/joki-ui/commit/4cdd5eb0a4d323a1d43ff80dfd77720358b2482e))
- replace leading Joki prefix and ship joki-ui/resolver ([#189](https://github.com/Hebilicious/joki-ui/pull/189), [`4acb91d`](https://github.com/Hebilicious/joki-ui/commit/4acb91d3dc2bef9c821217ad53048d771ba812d9))
- add create*Controller factories and root focus() exposes ([#188](https://github.com/Hebilicious/joki-ui/pull/188), [`9b33fb8`](https://github.com/Hebilicious/joki-ui/commit/9b33fb84716837b192e663d3dffb3264abafa0bf))
- add cancelable change events on Wave-1/2 families and trigger focus() exposes ([#186](https://github.com/Hebilicious/joki-ui/pull/186), [`2706cf1`](https://github.com/Hebilicious/joki-ui/commit/2706cf1bd4b90dc85f5b2be8638ae6031bd8877a))
- add form submission, readonly/required, and nullable v-model ([#173](https://github.com/Hebilicious/joki-ui/pull/173), [`b2049b0`](https://github.com/Hebilicious/joki-ui/commit/b2049b0772c03144d0f0848868a9bdf54ca023de))
- wire usePresence exit animations into remaining overlays ([#179](https://github.com/Hebilicious/joki-ui/pull/179), [`4e77599`](https://github.com/Hebilicious/joki-ui/commit/4e775993a1ae402a03a91a85f1f9726a1806142b))

### Improvements

- narrow generic v-model and event types on five families ([#174](https://github.com/Hebilicious/joki-ui/pull/174), [`7417e9e`](https://github.com/Hebilicious/joki-ui/commit/7417e9ee56e13c284069fd26dd9f19a57e4b04af))
- hide internal symbols in WeakMaps, brand DateInput/TimeInput controllers, and return null when detached ([#181](https://github.com/Hebilicious/joki-ui/pull/181), [`00291ca`](https://github.com/Hebilicious/joki-ui/commit/00291ca989f99c33e2d9e9cf39206ad8315859f7))
- align RTL strategies and standardize data-side, data-resolved-side, and data-align ([#180](https://github.com/Hebilicious/joki-ui/pull/180), [`a8bda20`](https://github.com/Hebilicious/joki-ui/commit/a8bda201e538eec7e268d6d7bec339cad2433423))
- widen exported *ChangeReason unions with (string & {}) ([#168](https://github.com/Hebilicious/joki-ui/pull/168), [`c25ff2b`](https://github.com/Hebilicious/joki-ui/commit/c25ff2b35422a43eac8913200890cc71052a3d2c))
- prefix component-scoped --joki-* properties by family and unify units ([#167](https://github.com/Hebilicious/joki-ui/pull/167), [`fac3f1b`](https://github.com/Hebilicious/joki-ui/commit/fac3f1b1e264a6c7fe64196456fe7f0421b5668e))
- clean root exports, add color/token subpaths, make HoverWarmGroup opaque ([#166](https://github.com/Hebilicious/joki-ui/pull/166), [`ac3ab7c`](https://github.com/Hebilicious/joki-ui/commit/ac3ab7c54352c0ffed4e5eeb903e5653580a4068))
- unify cross-family prop, part, event, and type naming ([#165](https://github.com/Hebilicious/joki-ui/pull/165), [`c1fd3c9`](https://github.com/Hebilicious/joki-ui/commit/c1fd3c90111ee777c9ef625ba81951dfcf6ef428))
- unify controlled and uncontrolled ownership across families ([#164](https://github.com/Hebilicious/joki-ui/pull/164), [`9cbb997`](https://github.com/Hebilicious/joki-ui/commit/9cbb997f136c10bacb3aa4ee62733a11a9638d5f))

### Fixes

- resolve DOM elements for custom-component :as across all polymorphic parts ([#203](https://github.com/Hebilicious/joki-ui/pull/203), [`0af32c5`](https://github.com/Hebilicious/joki-ui/commit/0af32c5aa65832f14008aa6d161b66416570e175))
- fix JokiTextarea undefined v-model and unify form reset across all 21 form controls ([#201](https://github.com/Hebilicious/joki-ui/pull/201), [`213803a`](https://github.com/Hebilicious/joki-ui/commit/213803aa88b2ac6e388697dfe7336a764828a9d0))
- normalize autocomplete/inputmode casing, align JokiRating API, fix ToolbarInput SSR textarea ([#200](https://github.com/Hebilicious/joki-ui/pull/200), [`01c6457`](https://github.com/Hebilicious/joki-ui/commit/01c645742a769dcbc6a643ea73765c9549a906c1))
- fix boolean shorthand, readonly emit, select nullish items, and add AST convention checks ([#198](https://github.com/Hebilicious/joki-ui/pull/198), [`589bb08`](https://github.com/Hebilicious/joki-ui/commit/589bb085d381990e2e472eed0a594381987da850))
- align effect option overloads, fix JokiResolver acronym lookup, and set inert on closing JokiDrawerContent ([#196](https://github.com/Hebilicious/joki-ui/pull/196), [`3923f47`](https://github.com/Hebilicious/joki-ui/commit/3923f47b0ebd1128e5b533e7e521a243c41a644e))
- align tabs/early parity and toggle ownership consistency ([#195](https://github.com/Hebilicious/joki-ui/pull/195), [`40dced6`](https://github.com/Hebilicious/joki-ui/commit/40dced6f863b5d5afd6c5e37a84c3af4e692a2c8))
- fix polymorphic as semantics, widen to Component, and restrict native-only parts ([#184](https://github.com/Hebilicious/joki-ui/pull/184), [`6f2b4ab`](https://github.com/Hebilicious/joki-ui/commit/6f2b4aba7f2117c56a40cdef17fda6826196b546))
- fix Accordion wrappers, Field wiring, Tree hooks, and state vocabularies ([#175](https://github.com/Hebilicious/joki-ui/pull/175), [`7c51d7e`](https://github.com/Hebilicious/joki-ui/commit/7c51d7e6bc1c5ddf14eed2fd04c77cf706669a84))
- close popup and block option commits when disabled ([#172](https://github.com/Hebilicious/joki-ui/pull/172), [`294ae8b`](https://github.com/Hebilicious/joki-ui/commit/294ae8b888cce5dfbab207484ede56253c363ec3))
- preserve typed value identity and decouple form validity ([#171](https://github.com/Hebilicious/joki-ui/pull/171), [`18b6ad9`](https://github.com/Hebilicious/joki-ui/commit/18b6ad91627d6de2833365d9cc66e1f92732f91a))
- omit data-state on highlight-only items ([#170](https://github.com/Hebilicious/joki-ui/pull/170), [`8e6f0b7`](https://github.com/Hebilicious/joki-ui/commit/8e6f0b7164970eeb22a893cae279a9b2b193fda8))
- synchronize controller subscriptions across attach and detach ([#182](https://github.com/Hebilicious/joki-ui/pull/182), [`34025eb`](https://github.com/Hebilicious/joki-ui/commit/34025ebad750866685c6ddcd02cb9d28034c995d))
- track panels via template refs and adopt call-site ids ([#178](https://github.com/Hebilicious/joki-ui/pull/178), [`c5699e4`](https://github.com/Hebilicious/joki-ui/commit/c5699e4baa8aa5220ca504cf4df5bfbd69ad54fc))
- change focusOnOpen prop from getter function to boolean ([#177](https://github.com/Hebilicious/joki-ui/pull/177), [`f97e0a0`](https://github.com/Hebilicious/joki-ui/commit/f97e0a0a554937407806d3554977adaf0199be29))
- scope selectTabsOnInput to JokiTabs and return cleanup ([#161](https://github.com/Hebilicious/joki-ui/pull/161), [`3995141`](https://github.com/Hebilicious/joki-ui/commit/399514165a6c114e44e75751609219dff87d7236))
- use injective shared idPart encoding across Tabs, Stepper, and Carousel ([#160](https://github.com/Hebilicious/joki-ui/pull/160), [`69f1592`](https://github.com/Hebilicious/joki-ui/commit/69f1592008fb79667ced9b70c8dd77070b0d8eaa))
- handle sync throws in promise() and guard SSR global toast ([#159](https://github.com/Hebilicious/joki-ui/pull/159), [`f8e4e37`](https://github.com/Hebilicious/joki-ui/commit/f8e4e374fc6e6350dcc5306c01a42388451e6e0d))
- brand Toaster as an opaque nominal type ([#158](https://github.com/Hebilicious/joki-ui/pull/158), [`70e88a3`](https://github.com/Hebilicious/joki-ui/commit/70e88a367d76bc5918fea05224f10024fb7f0c3c))
- escape token.type symmetrically in defaultCodec ([#157](https://github.com/Hebilicious/joki-ui/pull/157), [`cf5814e`](https://github.com/Hebilicious/joki-ui/commit/cf5814ecc7bc9f0a17c5e2c37a6fff5ba29651f8))
- require typed runtime context for services and align async error to null ([#156](https://github.com/Hebilicious/joki-ui/pull/156), [`5138334`](https://github.com/Hebilicious/joki-ui/commit/51383347b51bb0bd4f7d11ba62c17c28ade71579))
- align install docs, add browser export condition, and verify peer ranges ([#193](https://github.com/Hebilicious/joki-ui/pull/193), [`97a005d`](https://github.com/Hebilicious/joki-ui/commit/97a005da88b7a1806c17fc17e6b85551bc462cda))

## [0.16.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.15.1...joki-ui@0.16.0) (2027-01-02)

### ⚠ BREAKING CHANGES

- upgrade Vue to 3.6.0-rc.21, drop patches, and emit rc.21 Vapor ABI ([#153](https://github.com/Hebilicious/joki-ui/pull/153), [`170af82`](https://github.com/Hebilicious/joki-ui/commit/170af82bc2df76e4935d96a940c8ef4659c4f262))

### Features

- upgrade Vue to 3.6.0-rc.21, drop patches, and emit rc.21 Vapor ABI ([#153](https://github.com/Hebilicious/joki-ui/pull/153), [`170af82`](https://github.com/Hebilicious/joki-ui/commit/170af82bc2df76e4935d96a940c8ef4659c4f262))

## [0.15.1](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.15.0...joki-ui@0.15.1) (2027-01-01)

### Fixes

- keep menu open when switching controlled value from panel focus ([#143](https://github.com/Hebilicious/joki-ui/pull/143), [`8eda294`](https://github.com/Hebilicious/joki-ui/commit/8eda2948f94f552ea012d9328f3a40963e8db3e8))

## [0.15.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.14.0...joki-ui@0.15.0) (2026-12-31)

### Features

- add joki-ui/effect subpath for Effect v4 integration ([#142](https://github.com/Hebilicious/joki-ui/pull/142), [`b5b9cda`](https://github.com/Hebilicious/joki-ui/commit/b5b9cda1f83da0a291584f30df2251140cb582ba))

### Fixes

- clear trigger pointer press state on cancellation ([#140](https://github.com/Hebilicious/joki-ui/pull/140), [`db2578b`](https://github.com/Hebilicious/joki-ui/commit/db2578b74ac1a9e0a58506e0a89c4e4037f27f99))

## [0.14.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.13.1...joki-ui@0.14.0) (2026-12-29)

### Features

- add joki-ui/nuxt module for component auto-imports and Vapor SSR ([#137](https://github.com/Hebilicious/joki-ui/pull/137), [`36afee6`](https://github.com/Hebilicious/joki-ui/commit/36afee610f0910d841c3ae4db908cdf8ac64cd31))
- add async @action handler and pending/error item state ([#135](https://github.com/Hebilicious/joki-ui/pull/135), [`8a9a696`](https://github.com/Hebilicious/joki-ui/commit/8a9a6962eda7ac907ec953ac3073e7c697cdd8d1))

## [0.13.1](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.13.0...joki-ui@0.13.1) (2026-12-28)

### Fixes

- bind Vapor component event listeners via v-bind ([#131](https://github.com/Hebilicious/joki-ui/pull/131), [`93317ca`](https://github.com/Hebilicious/joki-ui/commit/93317ca32749d35aa342c25ddb13196a5db5c9eb))

## [0.13.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.12.0...joki-ui@0.13.0) (2026-12-26)

### Features

- add JokiTimeInput segmented time input family ([#128](https://github.com/Hebilicious/joki-ui/pull/128), [`c37564e`](https://github.com/Hebilicious/joki-ui/commit/c37564e5a76cc26589f113536463e6a0c8cc5d6a))
- add input, swatch, swatches, eye-dropper, popover composition, and MBT suite ([#126](https://github.com/Hebilicious/joki-ui/pull/126), [`da7a080`](https://github.com/Hebilicious/joki-ui/commit/da7a080e59e9b5a5c3e32466e494220dd9d2a8aa))

## [0.12.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.11.0...joki-ui@0.12.0) (2026-12-26)

### Features

- add JokiDatePicker family, draft machine, Field integration, and MBT ([#125](https://github.com/Hebilicious/joki-ui/pull/125), [`b514056`](https://github.com/Hebilicious/joki-ui/commit/b5140564e41d469b7ca8e11839567b6083ce171b))
- add shared segmented date/time engine and JokiDateInput family ([#124](https://github.com/Hebilicious/joki-ui/pull/124), [`470b5b9`](https://github.com/Hebilicious/joki-ui/commit/470b5b9aea3f65a1d9c0e02ea83c77662ccb2b9c))
- add JokiTokenInput inline token editor family ([#123](https://github.com/Hebilicious/joki-ui/pull/123), [`aa31633`](https://github.com/Hebilicious/joki-ui/commit/aa3163388afb81b0bcd3c2b6f78189cc3ae0ea4a))
- add JokiResizable split-pane group, panel and handle ([#121](https://github.com/Hebilicious/joki-ui/pull/121), [`a5eb4c6`](https://github.com/Hebilicious/joki-ui/commit/a5eb4c6e2189c79bdb139eb7dd0a14442823aaa3))
- add core JokiColorPicker root, machine, area, canvas, and sliders ([#119](https://github.com/Hebilicious/joki-ui/pull/119), [`9107cf7`](https://github.com/Hebilicious/joki-ui/commit/9107cf710ba12d6e223ae2ba21904f0eaf955426))

## [0.11.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.10.0...joki-ui@0.11.0) (2026-12-26)

### Features

- add shared date foundation, JokiCalendar family, and calendar ARIA pattern ([#118](https://github.com/Hebilicious/joki-ui/pull/118), [`cfbe411`](https://github.com/Hebilicious/joki-ui/commit/cfbe4117efbb5827e2a4945506847c06593e411c))
- add JokiOtpInput family with paste, RTL, validation and JokiField wiring ([#117](https://github.com/Hebilicious/joki-ui/pull/117), [`f9bbab2`](https://github.com/Hebilicious/joki-ui/commit/f9bbab27cfdb0105e674bd41bc8dff1e7805eb6c))
- add shared text-editor adapter, undo stack, and editor binding ([#116](https://github.com/Hebilicious/joki-ui/pull/116), [`e83ee87`](https://github.com/Hebilicious/joki-ui/commit/e83ee874a6300073de0a64aa2e50bd82b99f06fe))
- add layout solver, storage, machine and window-splitter checker ([#114](https://github.com/Hebilicious/joki-ui/pull/114), [`5933aea`](https://github.com/Hebilicious/joki-ui/commit/5933aeaef99f7af9e44b64ab8bdb09a7ae683822))
- add CSS Color 4 foundation and channel helpers ([#113](https://github.com/Hebilicious/joki-ui/pull/113), [`4631e41`](https://github.com/Hebilicious/joki-ui/commit/4631e41ffd8a354c668544859b14c864ca3d3901))

## [0.10.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.9.0...joki-ui@0.10.0) (2026-12-25)

### Features

- add JokiRating family with half-star support and hover preview ([#108](https://github.com/Hebilicious/joki-ui/pull/108), [`5174adf`](https://github.com/Hebilicious/joki-ui/commit/5174adf9d28d5812ba6e5b64d853b1be9ce9fe53))
- add JokiScrollArea family with overlay scrollbars and thumb drag ([#111](https://github.com/Hebilicious/joki-ui/pull/111), [`7f9305d`](https://github.com/Hebilicious/joki-ui/commit/7f9305df9f88f75907775550e4e85f200f9d5816))
- add JokiPasswordInput family with visibility toggle and Field wiring ([#109](https://github.com/Hebilicious/joki-ui/pull/109), [`41286a3`](https://github.com/Hebilicious/joki-ui/commit/41286a39e2dcfa475304cffc5cb4ac811d2c0d53))
- add JokiStepper family and stepper pattern ([#107](https://github.com/Hebilicious/joki-ui/pull/107), [`e26a9a7`](https://github.com/Hebilicious/joki-ui/commit/e26a9a7a8dfd53aa8e666ffa9ad105d3655a9028))

## [0.9.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.8.0...joki-ui@0.9.0) (2026-12-25)

### Features

- add JokiCarousel family with scroll snap, loop, and autoplay ([#105](https://github.com/Hebilicious/joki-ui/pull/105), [`dae8e28`](https://github.com/Hebilicious/joki-ui/commit/dae8e287920c298d77cca33f9a410a1c05c64597))
- add JokiAutocomplete family ([#102](https://github.com/Hebilicious/joki-ui/pull/102), [`8e98e3a`](https://github.com/Hebilicious/joki-ui/commit/8e98e3a3d8ab0456663700d892284ab0aca73eb1))
- add JokiListbox standalone listbox family ([#101](https://github.com/Hebilicious/joki-ui/pull/101), [`55012ff`](https://github.com/Hebilicious/joki-ui/commit/55012ff547860445f2eacec746766b814b1eee76))
- add JokiFileInput family ([#104](https://github.com/Hebilicious/joki-ui/pull/104), [`e8c9665`](https://github.com/Hebilicious/joki-ui/commit/e8c9665bc8472572cb7cfb9122e02459cc532922))
- add JokiPagination family with ellipsis range and page-size support ([#100](https://github.com/Hebilicious/joki-ui/pull/100), [`53ee50c`](https://github.com/Hebilicious/joki-ui/commit/53ee50c37b5328852ccaa979d8c44e4476173d47))

## [0.8.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.7.0...joki-ui@0.8.0) (2026-12-25)

### Features

- add JokiButton with focusableWhenDisabled and pending announcement ([#98](https://github.com/Hebilicious/joki-ui/pull/98), [`c788c1e`](https://github.com/Hebilicious/joki-ui/commit/c788c1e452827a5413c008b93fc7795809d7a0fd))
- add JokiTimeline family and feed pattern ([#99](https://github.com/Hebilicious/joki-ui/pull/99), [`7e1916d`](https://github.com/Hebilicious/joki-ui/commit/7e1916dc14565a8275068672b474ca572cdeaccf))
- add JokiAvatar family with XState loading and delayed fallback ([#97](https://github.com/Hebilicious/joki-ui/pull/97), [`6890a08`](https://github.com/Hebilicious/joki-ui/commit/6890a085bbe6a5549430b6520cf483477d00b25a))
- add JokiLabel for native and custom controls ([#96](https://github.com/Hebilicious/joki-ui/pull/96), [`228fa14`](https://github.com/Hebilicious/joki-ui/commit/228fa14e796001f4149a582c1dda6fc0f27625ef))
- add JokiMeter family and meter pattern ([#95](https://github.com/Hebilicious/joki-ui/pull/95), [`14958e4`](https://github.com/Hebilicious/joki-ui/commit/14958e4378de5161df333624d71de95b54e7f17d))
- add JokiSeparator component ([#94](https://github.com/Hebilicious/joki-ui/pull/94), [`caece73`](https://github.com/Hebilicious/joki-ui/commit/caece7317a8422a1429d962c81fe0c43e2c3805d))

## [0.7.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.6.0...joki-ui@0.7.0) (2026-12-25)

### Features

- add JokiTriggerMenu family and trigger-menu pattern ([#92](https://github.com/Hebilicious/joki-ui/pull/92), [`03f6f8b`](https://github.com/Hebilicious/joki-ui/commit/03f6f8b35ba1bae4361ce0eb689e6e19c1cd5e76))
- add pages with Backspace/Escape back and query restoration ([#91](https://github.com/Hebilicious/joki-ui/pull/91), [`22e1923`](https://github.com/Hebilicious/joki-ui/commit/22e1923235247fdfcfe2ad5f4e27ad747993fe66))
- add JokiMenubar family and menubar pattern ([#89](https://github.com/Hebilicious/joki-ui/pull/89), [`1be2666`](https://github.com/Hebilicious/joki-ui/commit/1be266624bab04fb3ff465cdd55d053139d552c3))
- add JokiCombobox family and useAsyncOptions ([#90](https://github.com/Hebilicious/joki-ui/pull/90), [`af40b16`](https://github.com/Hebilicious/joki-ui/commit/af40b16fcaf0d744b876b5eff6bc1312ea3e9f6f))
- add JokiToolbar family and roving scope integration ([#88](https://github.com/Hebilicious/joki-ui/pull/88), [`6165e02`](https://github.com/Hebilicious/joki-ui/commit/6165e02d388ae5194ad9821cc041150cac61e43d))
- add checkbox items and radio groups ([#87](https://github.com/Hebilicious/joki-ui/pull/87), [`b0a7088`](https://github.com/Hebilicious/joki-ui/commit/b0a7088d2ff069146503c29a3019413cb17b7935))

## [0.6.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.5.0...joki-ui@0.6.0) (2026-12-25)

### Features

- add JokiTextarea with auto-resize and submit shortcuts ([#82](https://github.com/Hebilicious/joki-ui/pull/82), [`9ef6721`](https://github.com/Hebilicious/joki-ui/commit/9ef6721ebcae441ab07cdf119b6addbcc561e4c0))
- add JokiNumberInput family and spinbutton pattern ([#85](https://github.com/Hebilicious/joki-ui/pull/85), [`c796dcc`](https://github.com/Hebilicious/joki-ui/commit/c796dcccfcbd1f30a6d28c3b7b6286461b65fda6))
- add JokiInput, JokiInputGroup, and JokiInputClear ([#84](https://github.com/Hebilicious/joki-ui/pull/84), [`555bb9f`](https://github.com/Hebilicious/joki-ui/commit/555bb9f7234bc1f767d147505972f6e17583facf))
- add JokiSlider family, pattern check, and model-based tests ([#83](https://github.com/Hebilicious/joki-ui/pull/83), [`272b00b`](https://github.com/Hebilicious/joki-ui/commit/272b00b9b115222abf622b49e7fcd4f484e3d58b))
- add JokiCheckbox, JokiCheckboxIndicator, and JokiCheckboxGroup ([#81](https://github.com/Hebilicious/joki-ui/pull/81), [`5f2dfb8`](https://github.com/Hebilicious/joki-ui/commit/5f2dfb884da8cb71aa1a097f6e26af62a4e866b1))
- add JokiSegmentedControl, JokiToggle, and JokiToggleGroup ([#80](https://github.com/Hebilicious/joki-ui/pull/80), [`611b251`](https://github.com/Hebilicious/joki-ui/commit/611b251e8f07680161306a53e0accead8773c2b0))

## [0.5.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.4.0...joki-ui@0.5.0) (2026-12-25)

### Features

- add JokiNavigationMenu disclosure navigation family ([#74](https://github.com/Hebilicious/joki-ui/pull/74), [`40e8801`](https://github.com/Hebilicious/joki-ui/commit/40e8801bc4967fcef2a27449d4677283114e4047))
- add JokiDrawer modal sheet with swipe dismissal ([#73](https://github.com/Hebilicious/joki-ui/pull/73), [`b714653`](https://github.com/Hebilicious/joki-ui/commit/b714653f3c2f0757189f81e181ab0c2076f7261f))
- add JokiToast family and imperative toast API ([#72](https://github.com/Hebilicious/joki-ui/pull/72), [`555b4f9`](https://github.com/Hebilicious/joki-ui/commit/555b4f94b71d4ada76d7769074d6554f2bb0aff2))
- add JokiHoverCard on JokiPopover and hover intent ([#70](https://github.com/Hebilicious/joki-ui/pull/70), [`aff67e8`](https://github.com/Hebilicious/joki-ui/commit/aff67e81211e235ffc7377fde6096e56ced1c378))
- add JokiTooltip with hover intent, warm group, and top-layer placement ([#71](https://github.com/Hebilicious/joki-ui/pull/71), [`6dfccbc`](https://github.com/Hebilicious/joki-ui/commit/6dfccbc58818a371b0381755b5cb9d61dbc6d7d8))
- add JokiAlertDialog built on JokiDialog ([#69](https://github.com/Hebilicious/joki-ui/pull/69), [`52b68b3`](https://github.com/Hebilicious/joki-ui/commit/52b68b3c58ba98e31f43e8e6893c1fa2f55e2b09))
- add JokiSwitch and shared toggle control ([#66](https://github.com/Hebilicious/joki-ui/pull/66), [`37dada9`](https://github.com/Hebilicious/joki-ui/commit/37dada9a3bb1842300c163f818c2b9b99c151e6e))
- add JokiRadioGroup with roving focus and hidden native inputs ([#64](https://github.com/Hebilicious/joki-ui/pull/64), [`9b0d731`](https://github.com/Hebilicious/joki-ui/commit/9b0d731cf3ee4744a854803b2ce127a3f89cd6cc))
- add JokiField, JokiFieldSet and field control wiring ([#65](https://github.com/Hebilicious/joki-ui/pull/65), [`796d67b`](https://github.com/Hebilicious/joki-ui/commit/796d67b37aef742df40e63285865344fee7a70bf))
- keep closing elements rendered until exit animations finish ([#63](https://github.com/Hebilicious/joki-ui/pull/63), [`b18cd7a`](https://github.com/Hebilicious/joki-ui/commit/b18cd7ac87a06edc5357656e6e429895a74738a4))
- add hover intent with warm groups and safe areas ([#61](https://github.com/Hebilicious/joki-ui/pull/61), [`7b96912`](https://github.com/Hebilicious/joki-ui/commit/7b96912ca632982de95ba6d31ceea9e3ccf5a91b))
- add JokiProgress and shared gauge helper ([#60](https://github.com/Hebilicious/joki-ui/pull/60), [`1f5c6a6`](https://github.com/Hebilicious/joki-ui/commit/1f5c6a627c424efcfea1b109cfced801d5a1663a))

## [0.4.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.3.2...joki-ui@0.4.0) (2026-12-12)


### Features

* **accordion:** group native disclosures with an array model ([#48](https://github.com/Hebilicious/joki-ui/issues/48)) ([9e38c75](https://github.com/Hebilicious/joki-ui/commit/9e38c75485143e5002bbf461eb502101864a7b38))
* **tree:** add keyboard navigation and selection for nested items ([#49](https://github.com/Hebilicious/joki-ui/issues/49)) ([b97c2fc](https://github.com/Hebilicious/joki-ui/commit/b97c2fc2e034604c2f11a9aa9a1f917bca6f2855))


### Code Refactoring

* **focus:** model dialog, tab and popup transitions with XState ([#51](https://github.com/Hebilicious/joki-ui/issues/51)) ([17f3fb1](https://github.com/Hebilicious/joki-ui/commit/17f3fb1e3eb8a5c74e3129fac28cf02c16a78abb))

## [0.3.2](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.3.1...joki-ui@0.3.2) (2026-12-02)


### Bug Fixes

* **dialog:** Escape closes a dialog that a script opened before its toggle event ([#34](https://github.com/Hebilicious/joki-ui/issues/34)) ([79e8fa4](https://github.com/Hebilicious/joki-ui/commit/79e8fa478b8b19d129c69de2aacc6d3a5f185b4c))

## [0.3.1](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.3.0...joki-ui@0.3.1) (2026-12-02)


### Bug Fixes

* **build:** move to vize 0.830.0, patch its Vite plugin so multi-root Vapor components hydrate ([#32](https://github.com/Hebilicious/joki-ui/issues/32)) ([53b4e91](https://github.com/Hebilicious/joki-ui/commit/53b4e91069a82ae2db7a32c0b9b37094a59bd610))

## [0.3.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.2.0...joki-ui@0.3.0) (2026-12-02)


### Features

* **dialog:** has-title and has-description put the dialog's name in the server HTML ([#30](https://github.com/Hebilicious/joki-ui/issues/30)) ([5064742](https://github.com/Hebilicious/joki-ui/commit/50647424b0f54e2cedbae5af9281d1351f863235))


### Performance Improvements

* **collapsible:** read no layout when a collapsible mounts ([#29](https://github.com/Hebilicious/joki-ui/issues/29)) ([d2a7cfa](https://github.com/Hebilicious/joki-ui/commit/d2a7cfa2b334fd62894d855b049b3e0a900e637d))

## [0.2.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.1.0...joki-ui@0.2.0) (2026-12-01)


### Features

* **collapsible:** add JokiCollapsible, a styled native details disclosure ([#22](https://github.com/Hebilicious/joki-ui/issues/22)) ([ce628d7](https://github.com/Hebilicious/joki-ui/commit/ce628d73ce0c62493758159cd1473717e09b2164))
* **command:** add JokiCommand, a filter field with an always-shown result list ([#20](https://github.com/Hebilicious/joki-ui/issues/20)) ([01f5eb6](https://github.com/Hebilicious/joki-ui/commit/01f5eb6f3e9531c23df773acc8e11a3469693201))
* **dialog:** add JokiDialog on the native dialog element, adopting a dialog opened before hydration ([#19](https://github.com/Hebilicious/joki-ui/issues/19)) ([f608d8e](https://github.com/Hebilicious/joki-ui/commit/f608d8eb1844e9f515154a4b62214c9895d188ee))
* **early:** add joki-ui/early, DOM-only functions that open a dialog and select tabs before hydration ([#25](https://github.com/Hebilicious/joki-ui/issues/25)) ([ea423c6](https://github.com/Hebilicious/joki-ui/commit/ea423c61692a48594149f7dae2011cf25a1662cf))
* **tabs:** add JokiTabs, whose hidden panels stay in the server HTML and adopt the tab chosen before hydration ([#23](https://github.com/Hebilicious/joki-ui/issues/23)) ([b5a3ed2](https://github.com/Hebilicious/joki-ui/commit/b5a3ed2ea6574083f4165f2ee703a406fda41ec5))
* **tabs:** add useSyncedChoice, a choice every bound tab group shares and localStorage remembers ([#24](https://github.com/Hebilicious/joki-ui/issues/24)) ([97240c4](https://github.com/Hebilicious/joki-ui/commit/97240c45be2430de593d7cf3dc0be92755c8ec47))

## 0.1.0 (2026-12-01)


### Bug Fixes

* **select:** keep DOM focus on a select-only trigger and name the active option ([#14](https://github.com/Hebilicious/joki-ui/issues/14)) ([5c54107](https://github.com/Hebilicious/joki-ui/commit/5c5410766b15a6c26f6565c2a1292db1355f2f64))
