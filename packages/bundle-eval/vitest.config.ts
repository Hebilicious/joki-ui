import { defineConfig } from "vite-plus/test/config";

export default defineConfig({
  test: { include: ["tests/**/*.test.ts"], environment: "node", retry: 0 },
});
