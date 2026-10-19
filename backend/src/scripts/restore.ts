import Database from "better-sqlite3";
import { copyFile, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { env } from "../config/env.js";

function fail(message: string): never {
  console.error(`Restore aborted: ${message}`);
  process.exit(1);
}

function realDbPath(): string {
  if (!env.databaseUrl.startsWith("file:")) {
    fail("DATABASE_URL must be a file: SQLite URL");
  }
  return path.resolve(process.cwd(), env.databaseUrl.slice("file:".length));
}

function integrityOf(file: string): string {
  const db = new Database(file, { readonly: true, fileMustExist: true });
  try {
    return String(db.pragma("integrity_check", { simple: true }));
  } finally {
    db.close();
  }
}

function countsOf(file: string): Record<string, number> {
  const db = new Database(file, { readonly: true, fileMustExist: true });
  try {
    const out: Record<string, number> = {};
    for (const table of ["User", "Project", "Supplier", "Material", "Movement"]) {
      const row = db.prepare(`select count(*) as n from "${table}"`).get() as { n: number };
      out[table] = row.n;
    }
    return out;
  } finally {
    db.close();
  }
}

// Usage: tsx src/scripts/restore.ts <backup-file-name> [--target <path.db>] [--yes]
const args = process.argv.slice(2);
const yes = args.includes("--yes");
const targetIdx = args.indexOf("--target");
const targetArg = targetIdx >= 0 ? args[targetIdx + 1] : undefined;
if (targetIdx >= 0 && !targetArg) fail("--target needs a path");

const skip = targetIdx >= 0 ? targetIdx + 1 : -1;
const positional = args.filter((a, i) => !a.startsWith("--") && i !== skip);
const name = positional[0];

if (!name) fail("usage: restore.ts <backup-file-name> [--target <path.db>] [--yes]");
if (name !== path.basename(name) || !name.endsWith(".db")) {
  fail("give only the backup file name (like buildtrack-....db), not a path");
}

async function main(): Promise<void> {
  const backupDir = path.resolve(process.cwd(), env.backupDir);
  const backupPath = path.join(backupDir, name);
  if (!existsSync(backupPath)) fail(`backup not found: ${backupPath}`);

  const backupCheck = integrityOf(backupPath);
  if (backupCheck !== "ok") fail(`the backup failed its integrity check (${backupCheck})`);

  const real = realDbPath();
  const target = targetArg ? path.resolve(process.cwd(), targetArg) : real;
  const isReal = target.toLowerCase() === real.toLowerCase();

  if (isReal && !yes) {
    fail(
      "this would overwrite the REAL database. Stop the API server first, then add --yes. " +
        "To practise safely use: --target ./restore-test.db"
    );
  }
  if (!isReal && !target.endsWith(".db")) fail("--target must end with .db");

  // Keep a safety copy of whatever is being replaced.
  if (existsSync(target)) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const safety = path.join(backupDir, `pre-restore-${stamp}.db`);
    await mkdir(backupDir, { recursive: true });
    const current = new Database(target, { readonly: true, fileMustExist: true });
    try {
      await current.backup(safety);
    } finally {
      current.close();
    }
    console.log(`Safety copy of the current database: ${safety}`);
  }

  for (const suffix of ["-wal", "-shm", "-journal"]) {
    await rm(target + suffix, { force: true });
  }
  await mkdir(path.dirname(target), { recursive: true });
  await copyFile(backupPath, target);

  const after = integrityOf(target);
  if (after !== "ok") fail(`the restored file failed its integrity check (${after})`);

  console.log(`Restored ${name} -> ${target}`);
  console.log(`integrity_check: ${after}`);
  console.log("Row counts:", countsOf(target));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});