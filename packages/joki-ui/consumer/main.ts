import { createVaporSSRApp, type VaporComponent } from "vue";
import App from "./App.vue";

// SAFETY: App.vue is compiled in Vapor mode, so it is a VaporComponent at runtime.
createVaporSSRApp(App as unknown as VaporComponent).mount("#app");
