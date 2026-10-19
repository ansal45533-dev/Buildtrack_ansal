import Database from "better-sqlite3";
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

function databaseFilePath(): string {
  const url = env.databaseUrl;
  if (!url.startsWith("file:")) {
    throw new Error("Backup supports only file: SQLite URLs");
  }
  return path.resolve(process.cwd(), url.slice("file:".length));
}

export async function createBackup() {
  const source = databaseFilePath();
  const dir = path.resolve(process.cwd(), env.backupDir);
  await mkdir(dir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filename = `buildtrack-${stamp}.db`;
  const target = path.join(dir, filename);

  // SQLite's own backup API gives a consistent copy even while the app is running.
  const src = new Database(source, { readonly: true, fileMustExist: true });
  try {
    await src.backup(target);
  } finally {
    src.close();
  }

  // A backup you have never opened is only a hope, so we verify it right away.
  const copy = new Database(target, { readonly: true, fileMustExist: true });
  let integrity: string;
  try {
    integrity = String(copy.pragma("integrity_check", { simple: true }));
  } finally {
    copy.close();
  }
  if (integrity !== "ok") {
    await rm(target, { force: true });
    throw new AppError(500, "BACKUP_FAILED", "The backup file failed its integrity check");
  }

  const { size } = await stat(target);
  return {
    filename,
    size_bytes: size,
    created_at: new Date().toISOString(),
    integrity_check: integrity,
  };
}