import { createVaporApp, type VaporComponent } from "@vue/runtime-vapor";
import type { Component } from "vue";
import DocsPage from "./DocsPage.vue";

// The fixture compiles its single-file components in Vapor mode, which still types each one as a virtual-DOM component.
const page: Component | VaporComponent = DocsPage;
// SAFETY: DocsPage is compiled in Vapor mode, so it is a VaporComponent at runtime.
createVaporApp(page as VaporComponent).mount("#app");
