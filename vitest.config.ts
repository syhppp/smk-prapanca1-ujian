import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  oxc: { jsx: { runtime: "automatic" } }, // component tests render .tsx (tsconfig keeps jsx for Next)
  test: { include: ["tests/**/*.test.ts"] },
});
