import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { AdminUser } from "../api/adminTypes";
import { passwordProblem } from "../lib/password";

interface Props {
  user: AdminUser;
  onDone: () => void;
  onCancel: () => void;
}

export function PasswordForm({ user, onDone, onCancel }: Props) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setServerError(null);

    const problem = passwordProblem(password);
    if (problem) {
      setError(problem);
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setError(null);

    setBusy(true);
    try {
      await api(`/admin/users/${user.id}/password`, { method: "POST", body: { password } });
      onDone();
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : "Could not reset the password.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <p className="hint">
        Set a new password for <strong>{user.name}</strong>. Their current sign-in stays valid until it expires
        (up to 8 hours).
      </p>
      <div className="field">
        <label htmlFor="pw-new">New password</label>
        <input
          id="pw-new"
          className="input"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <span className="hint">At least 10 characters, with a letter and a number.</span>
      </div>
      <div className="field">
        <label htmlFor="pw-confirm">Confirm new password</label>
        <input
          id="pw-confirm"
          className="input"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        {error && <span className="field-error">{error}</span>}
      </div>

      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving..." : "Reset password"}
        </button>
      </div>
    </form>
  );
}