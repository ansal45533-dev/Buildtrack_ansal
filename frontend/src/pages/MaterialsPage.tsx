import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api, ApiError } from "../api/client";
import type { Material, StockItem, StockResponse, Supplier } from "../api/inventoryTypes";
import { useAuth } from "../auth/context";
import { MaterialForm } from "../components/MaterialForm";
import { Modal } from "../components/Modal";
import { formatQty } from "../lib/format";
import { useProject } from "../project/context";

interface Row {
  material: Material;
  stock: StockItem;
}

interface Loaded {
  key: string;
  rows?: Row[];
  error?: string;
}

export function MaterialsPage() {
  const { user } = useAuth();
  const { projects, selected } = useProject();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [qDraft, setQDraft] = useState("");
  const [q, setQ] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [stockState, setStockState] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [editing, setEditing] = useState<Material | "new" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const projectId = selected?.id ?? null;
  const key = `${projectId}|${q}|${supplierId}|${stockState}|${reloadCount}`;

  // Search box: wait a moment after typing stops before asking the server.
  useEffect(() => {
    const timer = setTimeout(() => setQ(qDraft.trim()), 300);
    return () => clearTimeout(timer);
  }, [qDraft]);

  useEffect(() => {
    let cancelled = false;
    api<Supplier[]>("/suppliers")
      .then((list) => {
        if (!cancelled) setSuppliers(list);
      })
      .catch(() => {
        // The supplier filter simply stays empty if this fails.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (projectId === null) return;
    let cancelled = false;
    Promise.all([
      api<Material[]>(`/projects/${projectId}/materials`, { query: { q, supplierId } }),
      api<StockResponse>(`/projects/${projectId}/stock`, {
        query: { q, supplierId, state: stockState },
      }),
    ])
      .then(([materials, stock]) => {
        if (cancelled) return;
        // Both lists use the same search and supplier filter; the stock list also applies
        // the LOW/NORMAL filter, so we keep only materials present in both.
        const byId = new Map(stock.items.map((s) => [s.material_id, s] as const));
        const rows = materials.flatMap((m) => {
          const s = byId.get(m.id);
          return s ? [{ material: m, stock: s }] : [];
        });
        setLoaded({ key, rows });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded({
            key,
            error: err instanceof ApiError ? err.message : "Could not load materials.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, projectId, q, supplierId, stockState]);

  if (projects === null) {
    return <p className="muted">Loading...</p>;
  }
  if (selected === null) {
    return <div className="card empty">You are not assigned to any project yet.</div>;
  }

  const canManage = user?.role !== "SITE_USER" && selected.status === "ACTIVE";
  const current = loaded?.key === key ? loaded : null;
  const rows = current?.rows;
  const filtersOn = q !== "" || supplierId !== "" || stockState !== "";

  function clearFilters() {
    setQDraft("");
    setQ("");
    setSupplierId("");
    setStockState("");
  }

  function onSaved(m: Material) {
    setEditing(null);
    setNotice(`Saved "${m.name}".`);
    setReloadCount((c) => c + 1);
  }

  return (
    <section>
      <div className="page-header">
        <h1>Materials: {selected.name}</h1>
        {canManage && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setNotice(null);
              setEditing("new");
            }}
          >
            Add material
          </button>
        )}
      </div>

      {selected.status === "ARCHIVED" && (
        <div className="alert alert-error">This project is archived and read-only.</div>
      )}
      {notice && <div className="alert alert-ok">{notice}</div>}

      <div className="card">
        <div className="toolbar">
          <div className="field">
            <label htmlFor="search">Search by name</label>
            <input
              id="search"
              className="input"
              type="search"
              value={qDraft}
              placeholder="For example: cement"
              onChange={(e) => setQDraft(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="supplier-filter">Supplier</label>
            <select
              id="supplier-filter"
              className="input"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
            >
              <option value="">All suppliers</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="state-filter">Stock status</label>
            <select
              id="state-filter"
              className="input"
              value={stockState}
              onChange={(e) => setStockState(e.target.value)}
            >
              <option value="">All</option>
              <option value="LOW">Low</option>
              <option value="NORMAL">Normal</option>
            </select>
          </div>
          {filtersOn && (
            <button type="button" className="btn btn-ghost" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        {!current && <p className="muted">Loading materials...</p>}

        {current?.error && (
          <div className="alert alert-error">
            {current.error}{" "}
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => setReloadCount((c) => c + 1)}
            >
              Try again
            </button>
          </div>
        )}

        {rows && rows.length === 0 && (
          <p className="empty">
            {filtersOn
              ? "No materials match these filters."
              : "No materials in this project yet."}
          </p>
        )}

        {rows && rows.length > 0 && (
          <>
            <p className="hint">
              {rows.length} {rows.length === 1 ? "material" : "materials"}
            </p>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th>Supplier</th>
                    <th className="num">Current stock</th>
                    <th className="num">Reorder level</th>
                    <th>Status</th>
                    {canManage && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ material, stock }) => (
                    <tr key={material.id}>
                      <td>
                        <Link to={`/materials/${material.id}`}>{material.name}</Link>
                      </td>
                      <td>{material.supplier?.name ?? "-"}</td>
                      <td className="num">
                        {formatQty(stock.current_stock)} {material.unit}
                      </td>
                      <td className="num">
                        {formatQty(material.reorderLevel)} {material.unit}
                      </td>
                      <td>
                        <span
                          className={stock.reorder_status === "LOW" ? "badge badge-low" : "badge badge-ok"}
                        >
                          {stock.reorder_status}
                        </span>
                      </td>
                      {canManage && (
                        <td>
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            onClick={() => {
                              setNotice(null);
                              setEditing(material);
                            }}
                          >
                            Edit
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {editing !== null && canManage && (
        <Modal
          title={editing === "new" ? "Add material" : "Edit material"}
          onClose={() => setEditing(null)}
        >
          <MaterialForm
            projectId={selected.id}
            suppliers={suppliers}
            material={editing === "new" ? null : editing}
            onSaved={onSaved}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </section>
  );
}