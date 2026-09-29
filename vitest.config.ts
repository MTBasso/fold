import { defineConfig } from "vitest/config";

// Kept separate from any future vite.config.ts — mirrors increMon's split. The
// sim tests are pure node and need no plugins.
export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
