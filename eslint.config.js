const expoConfig = require("eslint-config-expo/flat");
const { defineConfig } = require("eslint/config");

module.exports = defineConfig([
  {
    ignores: [
      "docs/**",
      "node_modules/**",
      "scripts/**/*.mjs",
      "supabase/functions/**",
      "supabase/migrations/**",
      "supabase/seed.sql"
    ]
  },
  expoConfig,
  {
    rules: {
      "import/no-unresolved": "off",
      "@typescript-eslint/array-type": "off"
    }
  }
]);
