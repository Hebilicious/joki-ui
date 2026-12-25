# Changelog

## [0.5.0](https://github.com/Hebilicious/joki-ui/compare/joki-ui@0.4.0...joki-ui@0.5.0) (2026-12-25)


### Features

* **alert-dialog:** add JokiAlertDialog built on JokiDialog ([#69](https://github.com/Hebilicious/joki-ui/issues/69)) ([52b68b3](https://github.com/Hebilicious/joki-ui/commit/52b68b3c58ba98e31f43e8e6893c1fa2f55e2b09))
* **drawer:** add JokiDrawer modal sheet with swipe dismissal ([#73](https://github.com/Hebilicious/joki-ui/issues/73)) ([b714653](https://github.com/Hebilicious/joki-ui/commit/b714653f3c2f0757189f81e181ab0c2076f7261f))
* **field:** add JokiField, JokiFieldSet and field control wiring ([#65](https://github.com/Hebilicious/joki-ui/issues/65)) ([796d67b](https://github.com/Hebilicious/joki-ui/commit/796d67b37aef742df40e63285865344fee7a70bf))
* **hover-card:** add JokiHoverCard on JokiPopover and hover intent ([#70](https://github.com/Hebilicious/joki-ui/issues/70)) ([aff67e8](https://github.com/Hebilicious/joki-ui/commit/aff67e81211e235ffc7377fde6096e56ced1c378))
* **navigation-menu:** add JokiNavigationMenu disclosure navigation family ([#74](https://github.com/Hebilicious/joki-ui/issues/74)) ([40e8801](https://github.com/Hebilicious/joki-ui/commit/40e8801bc4967fcef2a27449d4677283114e4047))
* **presence:** keep closing elements rendered until exit animations finish ([#63](https://github.com/Hebilicious/joki-ui/issues/63)) ([b18cd7a](https://github.com/Hebilicious/joki-ui/commit/b18cd7ac87a06edc5357656e6e429895a74738a4))
* **progress:** add JokiProgress and shared gauge helper ([#60](https://github.com/Hebilicious/joki-ui/issues/60)) ([1f5c6a6](https://github.com/Hebilicious/joki-ui/commit/1f5c6a627c424efcfea1b109cfced801d5a1663a))
* **radio:** add JokiRadioGroup with roving focus and hidden native inputs ([#64](https://github.com/Hebilicious/joki-ui/issues/64)) ([9b0d731](https://github.com/Hebilicious/joki-ui/commit/9b0d731cf3ee4744a854803b2ce127a3f89cd6cc))
* **shared:** add hover intent with warm groups and safe areas ([#61](https://github.com/Hebilicious/joki-ui/issues/61)) ([7b96912](https://github.com/Hebilicious/joki-ui/commit/7b96912ca632982de95ba6d31ceea9e3ccf5a91b))
* **switch:** add JokiSwitch and shared toggle control ([#66](https://github.com/Hebilicious/joki-ui/issues/66)) ([37dada9](https://github.com/Hebilicious/joki-ui/commit/37dada9a3bb1842300c163f818c2b9b99c151e6e))
* **toast:** add JokiToast family and imperative toast API ([#72](https://github.com/Hebilicious/joki-ui/issues/72)) ([555b4f9](https://github.com/Hebilicious/joki-ui/commit/555b4f94b71d4ada76d7769074d6554f2bb0aff2))
* **tooltip:** add JokiTooltip with hover intent, warm group, and top-layer placement ([#71](https://github.com/Hebilicious/joki-ui/issues/71)) ([6dfccbc](https://github.com/Hebilicious/joki-ui/commit/6dfccbc58818a371b0381755b5cb9d61dbc6d7d8))


### Code Refactoring

* **joki-ui:** harden Wave 1 components, shared primitives, tests, and docs ([#68](https://github.com/Hebilicious/joki-ui/issues/68)) ([7a80a52](https://github.com/Hebilicious/joki-ui/commit/7a80a527e984014eb49a55b449faa771a4ab6afc))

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
