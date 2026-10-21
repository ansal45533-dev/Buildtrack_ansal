import { useState } from "react";
import { api, ApiError } from "../api/client";
import type { BackupResult, HealthResponse } from "../api/reportTypes";

function describe(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

export function AdminPage() {
  const [backup, setBackup] = useState<BackupResult | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [healthBusy, setHealthBusy] = useState(false);

  async function runBackup() {
    setBackupBusy(true);
    setBackupError(null);
    try {
      setBackup(await api<BackupResult>("/admin/backup", { method: "POST" }));
    } catch (err) {
      setBackup(null);
      setBackupError(describe(err, "The backup failed."));
    } finally {
      setBackupBusy(false);
    }
  }

  async function checkHealth() {
    setHealthBusy(true);
    setHealthError(null);
    try {
      setHealth(await api<HealthResponse>("/health"));
    } catch (err) {
      setHealth(null);
      setHealthError(describe(err, "The service did not answer."));
    } finally {
      setHealthBusy(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Administration</h1>
      </div>

      <div className="card">
        <h2>Database backup</h2>
        <p className="muted">
          Creates a timestamped copy of the SQLite database and checks the copy straight away.
        </p>
        <button type="button" className="btn btn-primary" onClick={() => void runBackup()} disabled={backupBusy}>
          {backupBusy ? "Creating backup..." : "Create backup now"}
        </button>

        {backupError && <div className="alert alert-error">{backupError}</div>}
        {backup && (
          <div className="alert alert-ok" role="status">
            <div>
              <strong>{backup.filename}</strong>
            </div>
            <div>
              Size: {backup.size_bytes.toLocaleString()} bytes. Integrity check: {backup.integrity_check}.
            </div>
          </div>
        )}

        <p className="hint">
          Backup files stay in the server&apos;s backup folder. They cannot be downloaded from the app on
          purpose, so database copies are never exposed over the web. To restore one, stop the API and run
          the restore script described in the README (practise on a copy first).
        </p>
      </div>

      <div className="card">
        <h2>Service health</h2>
        <button type="button" className="btn btn-ghost" onClick={() => void checkHealth()} disabled={healthBusy}>
          {healthBusy ? "Checking..." : "Check service health"}
        </button>
        {healthError && <div className="alert alert-error">{healthError}</div>}
        {health && (
          <div className="alert alert-ok" role="status">
            API status: {health.status} ({health.service})
          </div>
        )}
      </div>
    </section>
  );
}