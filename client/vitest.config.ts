import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  // Next preserves JSX for its own compiler. Vitest needs to transform it.
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
