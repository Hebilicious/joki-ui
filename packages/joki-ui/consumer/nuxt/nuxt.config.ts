export default defineNuxtConfig({
  compatibilityDate: "2025-01-01",
  telemetry: false,
  debug: { hydration: true },
  modules: ["joki-ui/nuxt"],
  jokiUi: {
    prefix: process.env.JOKI_UI_PREFIX ?? "",
  },
});
