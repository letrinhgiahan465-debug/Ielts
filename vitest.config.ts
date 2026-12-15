import { defineConfig } from "vitest/config";
import path from "node:path";

const alias = {
  "@": path.resolve(import.meta.dirname, "src"),
  // `server-only` throws outside a React Server environment; tests run in Node.
  "server-only": path.resolve(import.meta.dirname, "tests/support/server-only-stub.ts"),
};

/**
 * unit: pure logic and components (fast, no database).
 * db:   PGlite / Postgres tests that load every migration in supabase/migrations.
 */
export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          include: ["src/**/*.test.ts", "tests/**/*.test.ts", "tests/**/*.test.tsx"],
          exclude: ["tests/*/db/**", "**/node_modules/**"],
          testTimeout: 20_000,
        },
      },
      {
        resolve: { alias },
        test: {
          name: "db",
          include: ["tests/*/db/**/*.test.ts"],
          fileParallelism: false,
          testTimeout: 60_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
