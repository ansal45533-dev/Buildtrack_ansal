import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api, ApiError } from "../api/client";
import type { StockItem } from "../api/inventoryTypes";
import type {
  MaterialDetailResponse,
  MovementItem,
  MovementsResponse,
} from "../api/movementTypes";
import { MOVEMENT_LABEL, MOVEMENT_SIGN, type MovementType } from "../api/types";
import { useAuth } from "../auth/context";
import { Modal } from "../components/Modal";
import { MovementEditForm } from "../components/MovementEditForm";
import { MovementForm } from "../components/MovementForm";
import { movementError } from "../lib/errors";
import { formatDate, formatQty } from "../lib/format";
import "./detail.css";

const PAGE_SIZE = 20;
const TYPES = Object.keys(MOVEMENT_LABEL) as MovementType[];

interface Loaded {
  key: string;
  materialId: number;
  detail?: MaterialDetailResponse;
  history?: MovementsResponse;
  error?: string;
  notFound?: boolean;
}

export function MaterialDetailPage() {
  const { id } = useParams();
  const materialId = Number(id);
  const validId = Number.isInteger(materialId) && materialId > 0;
  const { user } = useAuth();

  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [offset, setOffset] = useState(0);
  const [reloadCount, setReloadCount] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<MovementItem | null>(null);
  const [deleting, setDeleting] = useState<MovementItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const badRange = from !== "" && to !== "" && from > to;
  const key = `${materialId}|${type}|${from}|${to}|${offset}|${reloadCount}`;

  useEffect(() => {
    if (!validId || badRange) return;
    let cancelled = false;
    Promise.all([
      api<MaterialDetailResponse>(`/materials/${materialId}`),
      api<MovementsResponse>(`/materials/${materialId}/movements`, {
        query: { type, from, to, limit: PAGE_SIZE, offset },
      }),
    ])
      .then(([detail, history]) => {
        if (!cancelled) setLoaded({ key, materialId, detail, history });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoaded({
          key,
          materialId,
          error: err instanceof ApiError ? err.message : "Could not load this material.",
          notFound: err instanceof ApiError && err.status === 404,
        });
      });
    return () => {
      cancelled = true;
    };
  }, [key, validId, badRange, materialId, type, from, to, offset]);

  function reload() {
    setReloadCount((c) => c + 1);
  }

  function afterChange(message: string, stock: StockItem) {
    setNotice(`${message} Current stock: ${formatQty(stock.current_stock)} ${stock.unit}.`);
    setOffset(0);
    reload();
  }

  async function confirmDelete(m: MovementItem) {
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const res = await api<{ stock: StockItem }>(`/movements/${m.id}`, {
        method: "DELETE",
        query: { confirm: "true" },
      });
      setDeleting(null);
      afterChange("Movement deleted.", res.stock);
    } catch (err) {
      setDeleteError(movementError(err));
    } finally {
      setDeleteBusy(false);
    }
  }

  if (!validId) {
    return (
      <div className="card empty">
        This is not a valid material link. <Link to="/materials">Back to materials</Link>
      </div>
    );
  }

  const shown = loaded && loaded.materialId === materialId ? loaded : null;
  const stale = shown !== null && shown.key !== key;

  if (!shown) {
    return <p className="muted">Loading material...</p>;
  }

  if (shown.error) {
    return (
      <div>
        <Link to="/materials" className="back-link">
          &larr; Back to materials
        </Link>
        <div className="alert alert-error">
          {shown.notFound ? "This material was not found, or you do not have access to it." : shown.error}{" "}
          {!shown.notFound && (
            <button type="button" className="btn btn-ghost btn-small" onClick={reload}>
              Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  const detail = shown.detail;
  const history = shown.history;
  if (!detail || !history) {
    return <p className="muted">Loading material...</p>;
  }

  const { material, project, stock } = detail;
  const canRecord = project.status === "ACTIVE";
  const canManage = canRecord && user?.role !== "SITE_USER";
  const filtersOn = type !== "" || from !== "" || to !== "";
  const firstShown = history.total === 0 ? 0 : history.offset + 1;
  const lastShown = Math.min(history.offset + history.items.length, history.total);

  return (
    <section>
      <Link to="/materials" className="back-link">
        &larr; Back to materials
      </Link>
      <div className="page-header">
        <div>
          <h1>{material.name}</h1>
          <p className="muted small">
            {project.name} &middot; unit: {material.unit}
            {material.supplier ? ` \u00b7 supplier: ${material.supplier.name}` : ""}
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={reload}>
          Refresh
        </button>
      </div>

      {!canRecord && (
        <div className="alert alert-error">This project is archived and read-only.</div>
      )}
      {notice && <div className="alert alert-ok">{notice}</div>}

      <div className="grid grid-4" style={{ marginBottom: "1rem" }}>
        <div className="card">
          <div className="stat-label">Current stock</div>
          <div className="stat-line">
            {formatQty(stock.current_stock)} {material.unit}
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Reorder level</div>
          <div className="stat-line">
            {formatQty(stock.reorder_level)} {material.unit}
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Status</div>
          <div className="stat-line">
            <span className={stock.reorder_status === "LOW" ? "badge badge-low" : "badge badge-ok"}>
              {stock.reorder_status}
            </span>
          </div>
        </div>
      </div>

      {canRecord && (
        <div className="card">
          <h2>Record a movement</h2>
          <MovementForm
            materialId={material.id}
            unit={material.unit}
            currentStock={stock.current_stock}
            onSaved={(s) => afterChange("Movement recorded.", s)}
          />
        </div>
      )}

      <div className="card">
        <h2>Movement history</h2>
        <div className="toolbar">
          <div className="field">
            <label htmlFor="h-type">Type</label>
            <select
              id="h-type"
              className="input"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">All types</option>
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {MOVEMENT_LABEL[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="h-from">From</label>
            <input
              id="h-from"
              className="input"
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setOffset(0);
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="h-to">To</label>
            <input
              id="h-to"
              className="input"
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setOffset(0);
              }}
            />
          </div>
          {filtersOn && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setType("");
                setFrom("");
                setTo("");
                setOffset(0);
              }}
            >
              Clear filters
            </button>
          )}
        </div>
        {badRange && <div className="field-error">The From date must not be after the To date.</div>}
        {stale && !badRange && <p className="hint">Updating...</p>}

        {history.items.length === 0 ? (
          <p className="empty">
            {filtersOn ? "No movements match these filters." : "No movements recorded yet."}
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th className="num">Quantity</th>
                    <th>Reference</th>
                    <th>Note</th>
                    <th>Recorded by</th>
                    {canManage && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {history.items.map((m) => {
                    const adds = MOVEMENT_SIGN[m.type] === 1;
                    return (
                      <tr key={m.id}>
                        <td title={`Recorded ${new Date(m.createdAt).toLocaleString()}`}>
                          {formatDate(m.date)}
                        </td>
                        <td>
                          <span className={adds ? "badge badge-ok" : "badge badge-muted"}>
                            {MOVEMENT_LABEL[m.type]}
                          </span>
                        </td>
                        <td className="num">
                          {adds ? "+" : "-"}
                          {formatQty(m.quantity)} {material.unit}
                        </td>
                        <td>{m.reference ?? ""}</td>
                        <td className="wrap">{m.note ?? ""}</td>
                        <td>
                          {m.createdBy.name}
                          {m.updatedBy && (
                            <span
                              className="edited"
                              title={`Edited ${new Date(m.updatedAt).toLocaleString()}`}
                            >
                              edited by {m.updatedBy.name}
                            </span>
                          )}
                        </td>
                        {canManage && (
                          <td>
                            <div className="row">
                              <button
                                type="button"
                                className="btn btn-ghost btn-small"
                                onClick={() => {
                                  setNotice(null);
                                  setEditing(m);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-small"
                                onClick={() => {
                                  setNotice(null);
                                  setDeleteError(null);
                                  setDeleting(m);
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="pager">
              <span className="muted small">
                Showing {firstShown}-{lastShown} of {history.total}
              </span>
              <div className="row">
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  disabled={offset + PAGE_SIZE >= history.total}
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {editing && canManage && (
        <Modal title="Edit movement" onClose={() => setEditing(null)}>
          <MovementEditForm
            movement={editing}
            unit={material.unit}
            onSaved={(s) => {
              setEditing(null);
              afterChange("Movement updated.", s);
            }}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}

      {deleting && canManage && (
        <Modal title="Delete this movement?" onClose={() => setDeleting(null)}>
          <p>
            {MOVEMENT_LABEL[deleting.type]} of {formatQty(deleting.quantity)} {material.unit} on{" "}
            {formatDate(deleting.date)}.
          </p>
          <p className="muted small">
            This cannot be undone. The stock is recalculated, and the delete is refused if it would make
            the stock negative on any day.
          </p>
          {deleteError && (
            <div className="alert alert-error" role="alert">
              {deleteError}
            </div>
          )}
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setDeleting(null)}
              disabled={deleteBusy}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => void confirmDelete(deleting)}
              disabled={deleteBusy}
            >
              {deleteBusy ? "Deleting..." : "Delete movement"}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}