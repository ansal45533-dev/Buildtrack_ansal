import { useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import type { AdminUser } from "../api/adminTypes";
import { ROLE_LABEL } from "../api/types";
import { useAuth } from "../auth/context";
import { Modal } from "../components/Modal";
import { PasswordForm } from "../components/PasswordForm";
import { UserForm } from "../components/UserForm";

interface Loaded {
  key: string;
  list?: AdminUser[];
  error?: string;
}

export function UsersPage() {
  const { user: me } = useAuth();
  const [reloadCount, setReloadCount] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [editing, setEditing] = useState<AdminUser | "new" | null>(null);
  const [resetting, setResetting] = useState<AdminUser | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const key = String(reloadCount);

  useEffect(() => {
    let cancelled = false;
    api<AdminUser[]>("/admin/users")
      .then((list) => {
        if (!cancelled) setLoaded({ key, list });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded({ key, error: err instanceof ApiError ? err.message : "Could not load users." });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  const current = loaded?.key === key ? loaded : null;

  return (
    <section>
      <div className="page-header">
        <h1>Users</h1>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setNotice(null);
            setEditing("new");
          }}
        >
          Add user
        </button>
      </div>

      {notice && <div className="alert alert-ok">{notice}</div>}

      <div className="card">
        {!current && <p className="muted">Loading users...</p>}
        {current?.error && (
          <div className="alert alert-error">
            {current.error}{" "}
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setReloadCount((c) => c + 1)}>
              Try again
            </button>
          </div>
        )}
        {current?.list && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th className="num">Projects</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {current.list.map((u) => (
                  <tr key={u.id}>
                    <td>
                      {u.name} {u.id === me?.id && <span className="badge badge-muted">You</span>}
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <span className="role-badge">{ROLE_LABEL[u.role]}</span>
                    </td>
                    <td className="num">{u.role === "ADMIN" ? "All" : u.projects_count}</td>
                    <td>
                      <div className="row">
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => {
                            setNotice(null);
                            setEditing(u);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => {
                            setNotice(null);
                            setResetting(u);
                          }}
                        >
                          Reset password
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint">
          Role changes take effect immediately. Users cannot be deleted in this version. Project access is managed
          from the Projects page (Members). Use demo data only.
        </p>
      </div>

      {editing !== null && (
        <Modal title={editing === "new" ? "Add user" : "Edit user"} onClose={() => setEditing(null)}>
          <UserForm
            user={editing === "new" ? null : editing}
            isSelf={editing !== "new" && editing.id === me?.id}
            onSaved={(saved) => {
              setEditing(null);
              setNotice(`Saved ${saved.name}.`);
              setReloadCount((c) => c + 1);
            }}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}

      {resetting && (
        <Modal title="Reset password" onClose={() => setResetting(null)}>
          <PasswordForm
            user={resetting}
            onDone={() => {
              setNotice(`The password for ${resetting.name} was reset. Share it with them in person.`);
              setResetting(null);
            }}
            onCancel={() => setResetting(null)}
          />
        </Modal>
      )}
    </section>
  );
}