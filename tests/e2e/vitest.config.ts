import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "desktop",
    include: ["tests/e2e/**/*.test.ts"],
    env: { WDIO_LOG_LEVEL: "error" },
    fileParallelism: false,
    testTimeout: 90_000,
    hookTimeout: 15_000
  }
});
