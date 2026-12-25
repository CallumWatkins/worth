import { fileURLToPath } from "node:url";
import { defineVitestProject } from "@nuxt/test-utils/config";
import { defineConfig } from "vitest/config";

// Exercise both GMT and BST, including on CI hosts running in UTC.
process.env.TZ = "Europe/London";

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias: { "~": fileURLToPath(new URL("./app", import.meta.url)) } },
        test: {
          name: "unit",
          environment: "node",
          include: ["tests/unit/**/*.test.ts"]
        }
      },
      await defineVitestProject({
        test: {
          name: "nuxt",
          include: ["tests/nuxt/**/*.test.ts"],
          setupFiles: ["./tests/nuxt/setup.ts"],
          // Allow for the first cold Nuxt build on Windows.
          hookTimeout: 60_000,
          environmentOptions: {
            nuxt: {
              // Load locale messages locally. The test runtime has no generated site.
              overrides: {
                dev: true,
                devtools: { enabled: false },
                experimental: { appManifest: false }
              }
            }
          },
          server: { deps: { external: ["reka-ui", "echarts"] } }
        }
      })
    ]
  }
});
