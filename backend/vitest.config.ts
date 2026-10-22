import os from "node:os";
import path from "node:path";
import { defineConfig } from "vitest/config";

// Tests use their OWN database file and backup folder. They never touch dev.db.
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/globalSetup.ts"],
    // One SQLite file is shared by all tests, so test files must run one after another.
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: "file:./test.db",
      JWT_SECRET: "test-only-secret-that-is-at-least-32-characters-long",
      JWT_EXPIRES_IN_SECONDS: "3600",
      BACKUP_DIR: path.join(os.tmpdir(), "buildtrack-test-backups"),
    },
  },
});