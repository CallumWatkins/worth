import eslintConfig from "@antfu/eslint-config";
import nuxtConfig from "./.nuxt/eslint.config.mjs";

export default eslintConfig(
  // General
  {
    gitignore: {
      // Cargo and Vitest replace these directories while parallel checks run.
      recursive: { skipDirs: ["target", "coverage"] }
    },
    ignores: [
      "**/src-tauri/**",
      "app/generated/**",
      "**/*.md"
    ],
    typescript: {
      filesTypeAware: ["app/**/*.{ts,tsx,vue}", "tests/**/*.ts", "vitest.config.ts"],
      tsconfigPath: "tsconfig.json"
    },
    test: {
      overrides: {
        "test/consistent-test-it": ["error", { fn: "test", withinDescribe: "test" }]
      }
    },
    vue: true,
    stylistic: {
      indent: 2,
      quotes: "double"
    },
    rules: {
      curly: "off",
      "no-console": "off",
      "no-new-func": "off",
      "style/semi": ["error", "always"],
      "style/indent": ["error", 2],
      "style/quote-props": ["warn", "as-needed"],
      "style/comma-dangle": ["warn", "never"],
      "style/brace-style": ["warn", "1tbs"],
      "style/arrow-parens": ["error", "always"],
      "vue/block-order": ["error", {
        order: ["template", "script", "style"]
      }],
      "vue/script-indent": ["error", 2],
      "vue/comma-dangle": ["warn", "never"],
      "antfu/top-level-function": "off",
      "antfu/if-newline": "off",
      "new-cap": "off",
      "node/prefer-global/process": ["off"]
    }
  },

  // Vue
  {
    files: ["**/*.vue"],
    rules: {
      "style/indent": "off"
    }
  },

  nuxtConfig()
);
