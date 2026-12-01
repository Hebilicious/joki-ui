import { createSSRApp } from "vue";
import DocsPage from "./DocsPage.vue";

// The page arrives rendered on the server (entry-server.ts), as a site serves it, and hydrates here. ui-sdk's
// components are virtual-DOM components, so its page is a virtual-DOM app: its smallest build.
createSSRApp(DocsPage).mount("#app");
