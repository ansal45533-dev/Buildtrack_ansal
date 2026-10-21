import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { AdminUser } from "../api/adminTypes";
import { ROLE_LABEL, type Role } from "../api/types";
import { passwordProblem } from "../lib/password";

const ROLES = Object.keys(ROLE_LABEL) as Role[];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  user: AdminUser | null; // null means "create a new user"
  isSelf: boolean;
  onSaved: (user: AdminUser) => void;
  onCancel: () => void;
}

function friendly(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === "EMAIL_TAKEN") return "A user with this email already exists.";
    return err.message;
  }
  return "Could not save the user. Please try again.";
}

export function UserForm({ user, isSelf, onSaved, onCancel }: Props) {
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>(user?.role ?? "SITE_USER");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setServerError(null);

    const next: Record<string, string> = {};
    const trimmedName = name.trim();
    if (!trimmedName) next["name"] = "Enter a name.";
    if (!user) {
      if (!EMAIL_PATTERN.test(email.trim())) next["email"] = "Enter a valid email address.";
      const problem = passwordProblem(password);
      if (problem) next["password"] = problem;
      else if (password !== confirm) next["confirm"] = "The two passwords do not match.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      let saved: AdminUser;
      if (user) {
        const body: Record<string, unknown> = {};
        if (trimmedName !== user.name) body["name"] = trimmedName;
        if (role !== user.role) body["role"] = role;
        if (Object.keys(body).length === 0) {
          setServerError("Nothing was changed.");
          setBusy(false);
          return;
        }
        saved = await api<AdminUser>(`/admin/users/${user.id}`, { method: "PUT", body });
      } else {
        saved = await api<AdminUser>("/admin/users", {
          method: "POST",
          body: { name: trimmedName, email: email.trim().toLowerCase(), password, role },
        });
      }
      onSaved(saved);
    } catch (err) {
      setServerError(friendly(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="us-name">Full name</label>
        <input id="us-name" className="input" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        {errors["name"] && <span className="field-error">{errors["name"]}</span>}
      </div>

      {user ? (
        <div className="field">
          <span className="stat-label">Email</span>
          <span>{user.email}</span>
        </div>
      ) : (
        <div className="field">
          <label htmlFor="us-email">Email</label>
          <input
            id="us-email"
            className="input"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {errors["email"] && <span className="field-error">{errors["email"]}</span>}
        </div>
      )}

      <div className="field">
        <label htmlFor="us-role">Role</label>
        <select
          id="us-role"
          className="input"
          value={role}
          disabled={isSelf}
          onChange={(e) => setRole(e.target.value as Role)}
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </select>
        {isSelf && <span className="hint">You cannot change your own role. Ask another administrator.</span>}
      </div>

      {!user && (
        <>
          <div className="field">
            <label htmlFor="us-pass">Password</label>
            <input
              id="us-pass"
              className="input"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {errors["password"] && <span className="field-error">{errors["password"]}</span>}
            <span className="hint">At least 10 characters, with a letter and a number. Never reuse a real password.</span>
          </div>
          <div className="field">
            <label htmlFor="us-confirm">Confirm password</label>
            <input
              id="us-confirm"
              className="input"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            {errors["confirm"] && <span className="field-error">{errors["confirm"]}</span>}
          </div>
        </>
      )}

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
          {busy ? "Saving..." : user ? "Save changes" : "Create user"}
        </button>
      </div>
    </form>
  );
}