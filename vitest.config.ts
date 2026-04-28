import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const mobileSrc = fileURLToPath(new URL("./app/mobile/src", import.meta.url));
const mobileShared = path.join(mobileSrc, "shared");

export default defineConfig({
  resolve: {
    alias: {
      "@": mobileSrc,
      "@zeroshelf/shared": path.join(mobileShared, "index.ts"),
      "@zeroshelf/shared/": `${mobileShared}${path.sep}`
    }
  },
  test: {
    environment: "node",
    include: ["app/mobile/src/**/*.test.ts", "app/mobile/src/**/*.test.tsx"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      all: true,
      include: [
        "app/mobile/src/lib/api.ts",
        "app/mobile/src/lib/agent-logger.ts",
        "app/mobile/src/state/app-state.tsx",
        "app/mobile/src/shared/**/*.ts"
      ],
      exclude: ["**/*.test.*", "**/*.d.ts"],
      thresholds: {
        branches: 85,
        functions: 90,
        lines: 90,
        statements: 90
      }
    }
  }
});
