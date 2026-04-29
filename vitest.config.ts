import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const mobileSrc = fileURLToPath(new URL("./app/mobile/src", import.meta.url));
const mobileShared = path.join(mobileSrc, "shared");
const testMocks = path.join(mobileSrc, "tests", "mocks");
const toPosix = (value: string) => value.replace(/\\/g, "/");

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\//, replacement: `${toPosix(mobileSrc)}/` },
      { find: /^@zeroshelf\/shared\//, replacement: `${toPosix(mobileShared)}/` },
      { find: "@zeroshelf/shared", replacement: toPosix(path.join(mobileShared, "index.ts")) },
      { find: "react-native", replacement: toPosix(path.join(testMocks, "react-native.ts")) },
      { find: "expo-crypto", replacement: toPosix(path.join(testMocks, "expo-crypto.ts")) },
      { find: "expo-auth-session/build/QueryParams", replacement: toPosix(path.join(testMocks, "expo-auth-session-QueryParams.ts")) },
      { find: "expo-auth-session", replacement: toPosix(path.join(testMocks, "expo-auth-session.ts")) },
      { find: "expo-linking", replacement: toPosix(path.join(testMocks, "expo-linking.ts")) },
      { find: "expo-web-browser", replacement: toPosix(path.join(testMocks, "expo-web-browser.ts")) }
    ]
  },
  test: {
    environment: "node",
    include: ["app/mobile/src/tests/**/*.test.ts", "app/mobile/src/tests/**/*.test.tsx"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      all: true,
      include: [
        "app/mobile/src/lib/api.ts",
        "app/mobile/src/lib/agent-logger.ts",
        "app/mobile/src/shared/**/*.ts"
      ],
      exclude: [
        "**/*.test.*",
        "**/*.d.ts",
        "app/mobile/src/shared/index.ts",
        "app/mobile/src/shared/types.ts"
      ],
      thresholds: {
        branches: 85,
        functions: 90,
        lines: 90,
        statements: 90
      }
    }
  }
});
