import { createVaporSSRApp, type VaporComponent } from "@vue/runtime-vapor";
import type { Component } from "vue";
import DocsPage from "./DocsPage.vue";

// The page arrives rendered on the server (entry-server.ts), as a site serves it, and hydrates here.
// The fixture compiles its single-file components in Vapor mode, which still types each one as a virtual-DOM component.
const page: Component | VaporComponent = DocsPage;
// SAFETY: DocsPage is compiled in Vapor mode, so it is a VaporComponent at runtime.
createVaporSSRApp(page as VaporComponent).mount("#app");
