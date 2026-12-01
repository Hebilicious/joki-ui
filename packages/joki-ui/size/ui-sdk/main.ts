import { createApp } from "vue";
import DocsPage from "./DocsPage.vue";

// ui-sdk's components are virtual-DOM components, so its page is a virtual-DOM app: its smallest build.
createApp(DocsPage).mount("#app");
