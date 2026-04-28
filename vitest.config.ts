import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["app/mobile/src/**/*.test.ts", "app/mobile/src/**/*.test.tsx"]
  }
});
