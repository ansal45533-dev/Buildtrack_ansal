import { useState } from "react";
import { api, ApiError } from "../api/client";
import type { Project } from "../api/types";
import { useAuth } from "../auth/context";
import { MembersPanel } from "../components/MembersPanel";
import { Modal } from "../components/Modal";
import { ProjectForm } from "../components/ProjectForm";
import { useProject } from "../project/context";

type Filter = "ALL" | "ACTIVE" | "ARCHIVED";

export function ProjectsPage() {
  const { user } = useAuth();
  const { projects, error, selected, select, reload } = useProject();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [editing, setEditing] = useState<Project | "new" | null>(null);
  const [archiving, setArchiving] = useState<Project | null>(null);
  const [membersOf, setMembersOf] = useState<Project | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function setStatus(project: Project, status: "ACTIVE" | "ARCHIVED") {
    setBusy(true);
    setActionError(null);
    try {
      await api<Project>(`/projects/${project.id}`, { method: "PUT", body: { status } });
      setArchiving(null);
      setNotice(
        status === "ARCHIVED"
          ? `"${project.name}" is archived. It is now read-only.`
          : `"${project.name}" is active again.`
      );
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not update the project.");
    } finally {
      setBusy(false);
    }
  }

  function onSaved(saved: Project, wasNew: boolean) {
    setEditing(null);
    setNotice(wasNew ? `Created "${saved.name}" and selected it.` : `Saved "${saved.name}".`);
    if (wasNew) select(saved.id);
    reload();
  }

  if (error) {
    return <div className="alert alert-error">{error}</div>;
  }
  if (projects === null) {
    return <p className="muted">Loading...</p>;
  }

  const shown = projects.filter((p) => filter === "ALL" || p.status === filter);

  return (
    <section>
      <div className="page-header">
        <h1>Projects</h1>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setNotice(null);
            setEditing("new");
          }}
        >
          New project
        </button>
      </div>

      {notice && <div className="alert alert-ok">{notice}</div>}
      {actionError && <div className="alert alert-error">{actionError}</div>}

      <div className="card">
        <div className="toolbar">
          <div className="field">
            <label htmlFor="pf">Show</label>
            <select
              id="pf"
              className="input"
              value={filter}
              onChange={(e) => setFilter(e.target.value as Filter)}
            >
              <option value="ALL">All projects</option>
              <option value="ACTIVE">Active</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
        </div>

        {shown.length === 0 ? (
          <p className="empty">No projects to show.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {p.name}{" "}
                      {selected?.id === p.id && <span className="badge badge-muted">Current</span>}
                    </td>
                    <td>{p.location || "-"}</td>
                    <td>
                      <span className={p.status === "ACTIVE" ? "badge badge-ok" : "badge badge-muted"}>
                        {p.status}
                      </span>
                    </td>
                    <td>
                      <div className="row">
                        {selected?.id !== p.id && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            onClick={() => select(p.id)}
                          >
                            Use
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => {
                            setNotice(null);
                            setEditing(p);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => {
                            setNotice(null);
                            setMembersOf(p);
                          }}
                        >
                          Members
                        </button>
                        {p.status === "ACTIVE" ? (
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            onClick={() => {
                              setNotice(null);
                              setActionError(null);
                              setArchiving(p);
                            }}
                          >
                            Archive
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            disabled={busy}
                            onClick={() => void setStatus(p, "ACTIVE")}
                          >
                            Restore
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint">
          Archiving keeps all history. An archived project becomes read-only: no new materials or movements.
        </p>
      </div>

      {editing !== null && (
        <Modal title={editing === "new" ? "New project" : "Edit project"} onClose={() => setEditing(null)}>
          <ProjectForm
            project={editing === "new" ? null : editing}
            onSaved={(saved) => onSaved(saved, editing === "new")}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}

      {membersOf && user && (
        <Modal title={`Members: ${membersOf.name}`} onClose={() => setMembersOf(null)}>
          <MembersPanel projectId={membersOf.id} currentUserId={user.id} onClose={() => setMembersOf(null)} />
        </Modal>
      )}

      {archiving && (
        <Modal title="Archive this project?" onClose={() => setArchiving(null)}>
          <p>
            <strong>{archiving.name}</strong> will become read-only. Its history is kept and you can restore
            it later.
          </p>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setArchiving(null)} disabled={busy}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() => void setStatus(archiving, "ARCHIVED")}
            >
              {busy ? "Archiving..." : "Archive project"}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}