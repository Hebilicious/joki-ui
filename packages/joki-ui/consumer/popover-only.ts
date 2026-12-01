import { createVaporApp, type VaporComponent } from "vue";
import PopoverOnly from "./PopoverOnly.vue";

// SAFETY: PopoverOnly.vue is compiled in Vapor mode, so it is a VaporComponent at runtime.
createVaporApp(PopoverOnly as unknown as VaporComponent).mount("#app");
