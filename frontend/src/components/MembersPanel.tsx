import { useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import type { MembersResponse } from "../api/adminTypes";
import { ROLE_LABEL } from "../api/types";

interface Props {
  projectId: number;
  currentUserId: number;
  onClose: () => void;
}

function describe(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

export function MembersPanel({ projectId, currentUserId, onClose }: Props) {
  const [data, setData] = useState<MembersResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [pick, setPick] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<MembersResponse>(`/projects/${projectId}/members`)
      .then((d) => {
        if (!cancelled) {
          setData(d);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(describe(err, "Could not load the members."));
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, reloadCount]);

  async function add() {
    if (!pick) return;
    setBusy(true);
    setActionError(null);
    try {
      await api(`/projects/${projectId}/members`, { method: "POST", body: { userId: Number(pick) } });
      setPick("");
      setReloadCount((c) => c + 1);
    } catch (err) {
      setActionError(describe(err, "Could not add the member."));
    } finally {
      setBusy(false);
    }
  }

  async function remove(userId: number) {
    setBusy(true);
    setActionError(null);
    try {
      await api(`/projects/${projectId}/members/${userId}`, { method: "DELETE" });
      setReloadCount((c) => c + 1);
    } catch (err) {
      setActionError(describe(err, "Could not remove the member."));
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return (
      <>
        <div className="alert alert-error">{error}</div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </>
    );
  }
  if (!data) {
    return <p className="muted">Loading members...</p>;
  }

  const editable = data.project.status === "ACTIVE";

  return (
    <>
      <p className="muted small">
        Members can open this project. Administrators can open every project, so they are not listed.
      </p>
      {!editable && <div className="alert alert-error">This project is archived, so its members cannot be changed.</div>}

      {data.members.length === 0 ? (
        <p className="empty">No members yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                {editable && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {data.members.map((m) => {
                const locked = m.is_creator || m.user_id === currentUserId;
                return (
                  <tr key={m.user_id}>
                    <td>
                      {m.name}{" "}
                      {m.is_creator && <span className="badge badge-muted">Creator</span>}
                      {m.user_id === currentUserId && <span className="badge badge-muted">You</span>}
                    </td>
                    <td>{ROLE_LABEL[m.role]}</td>
                    {editable && (
                      <td>
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          disabled={busy || locked}
                          title={locked ? "The creator and your own access cannot be removed" : undefined}
                          onClick={() => void remove(m.user_id)}
                        >
                          Remove
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editable && (
        <div className="toolbar" style={{ marginTop: "0.9rem" }}>
          <div className="field">
            <label htmlFor="mem-pick">Add a member</label>
            <select id="mem-pick" className="input" value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">{data.candidates.length === 0 ? "Everyone is already a member" : "Choose a person"}</option>
              {data.candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({ROLE_LABEL[c.role]})
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="btn btn-primary" disabled={busy || pick === ""} onClick={() => void add()}>
            Add
          </button>
        </div>
      )}

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Close
        </button>
      </div>
    </>
  );
}