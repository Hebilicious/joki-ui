# Changelog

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
