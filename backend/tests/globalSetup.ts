import Database from "better-sqlite3";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const testDb = path.join(backendRoot, "test.db");
const backupDir = path.join(os.tmpdir(), "buildtrack-test-backups");

function removeDbFiles(): void {
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    rmSync(testDb + suffix, { force: true });
  }
}

// Runs once before all tests: builds a fresh, empty test database.
export default function setup(): () => void {
  if (process.cwd().toLowerCase() !== backendRoot.toLowerCase()) {
    throw new Error(`Run the tests from the backend folder (current folder: ${process.cwd()})`);
  }

  removeDbFiles();
  rmSync(backupDir, { recursive: true, force: true });

  // Build the schema from the same migration files Prisma uses for the real database.
  const migrationsDir = path.join(backendRoot, "prisma", "migrations");
  const folders = readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  const db = new Database(testDb);
  try {
    for (const folder of folders) {
      const file = path.join(migrationsDir, folder, "migration.sql");
      if (existsSync(file)) db.exec(readFileSync(file, "utf8"));
    }
  } finally {
    db.close();
  }

  // Runs once after all tests: remove the test files.
  return () => {
    removeDbFiles();
    rmSync(backupDir, { recursive: true, force: true });
  };
}