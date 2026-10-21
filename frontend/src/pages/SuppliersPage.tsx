import { useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import type { Supplier } from "../api/inventoryTypes";
import { Modal } from "../components/Modal";
import { SupplierForm } from "../components/SupplierForm";

interface Loaded {
  key: string;
  list?: Supplier[];
  error?: string;
}

export function SuppliersPage() {
  const [qDraft, setQDraft] = useState("");
  const [q, setQ] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [editing, setEditing] = useState<Supplier | "new" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const key = `${q}|${reloadCount}`;

  // Wait a moment after typing stops before asking the server.
  useEffect(() => {
    const timer = setTimeout(() => setQ(qDraft.trim()), 300);
    return () => clearTimeout(timer);
  }, [qDraft]);

  useEffect(() => {
    let cancelled = false;
    api<Supplier[]>("/suppliers", { query: { q } })
      .then((list) => {
        if (!cancelled) setLoaded({ key, list });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded({
            key,
            error: err instanceof ApiError ? err.message : "Could not load suppliers.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, q]);

  const current = loaded?.key === key ? loaded : null;

  return (
    <section>
      <div className="page-header">
        <h1>Suppliers</h1>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setNotice(null);
            setEditing("new");
          }}
        >
          Add supplier
        </button>
      </div>

      {notice && <div className="alert alert-ok">{notice}</div>}

      <div className="card">
        <div className="toolbar">
          <div className="field">
            <label htmlFor="sq">Search by name</label>
            <input
              id="sq"
              className="input"
              type="search"
              value={qDraft}
              placeholder="For example: steel"
              onChange={(e) => setQDraft(e.target.value)}
            />
          </div>
          {qDraft !== "" && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setQDraft("");
                setQ("");
              }}
            >
              Clear
            </button>
          )}
        </div>

        {!current && <p className="muted">Loading suppliers...</p>}
        {current?.error && (
          <div className="alert alert-error">
            {current.error}{" "}
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setReloadCount((c) => c + 1)}>
              Try again
            </button>
          </div>
        )}
        {current?.list && current.list.length === 0 && (
          <p className="empty">{q ? "No suppliers match this search." : "No suppliers yet."}</p>
        )}
        {current?.list && current.list.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Contact</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {current.list.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>{s.contact || "-"}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => {
                          setNotice(null);
                          setEditing(s);
                        }}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint">Suppliers are shared by all projects. Use fake or demo contact details only.</p>
      </div>

      {editing !== null && (
        <Modal title={editing === "new" ? "Add supplier" : "Edit supplier"} onClose={() => setEditing(null)}>
          <SupplierForm
            supplier={editing === "new" ? null : editing}
            onSaved={(saved) => {
              setEditing(null);
              setNotice(`Saved "${saved.name}".`);
              setReloadCount((c) => c + 1);
            }}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </section>
  );
}