import { useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import { MOVEMENT_LABEL, MOVEMENT_SIGN, type DashboardResponse } from "../api/types";
import { useAuth } from "../auth/context";
import { StatCard } from "../components/StatCard";
import { StockChart } from "../components/charts/StockChart";
import { WasteChart } from "../components/charts/WasteChart";
import { formatDate, formatPercent, formatQty } from "../lib/format";
import { useProject } from "../project/context";

interface Result {
  key: string;
  data?: DashboardResponse;
  error?: string;
}

function messageOf(err: unknown): string {
  return err instanceof ApiError ? err.message : "Could not load the dashboard.";
}

export function DashboardPage() {
  const { user } = useAuth();
  const { projects, error: projectsError, selected } = useProject();
  const canSeeAnalytics = user?.role !== "SITE_USER";

  const [draftFrom, setDraftFrom] = useState("");
  const [draftTo, setDraftTo] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  const projectId = selected?.id ?? null;
  const key = `${projectId}|${range.from}|${range.to}|${reloadCount}`;

  useEffect(() => {
    if (projectId === null) return;
    let cancelled = false;
    api<DashboardResponse>(`/projects/${projectId}/dashboard`, {
      query: { from: range.from, to: range.to },
    })
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((err: unknown) => {
        if (!cancelled) setResult({ key, error: messageOf(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [key, projectId, range.from, range.to]);

  const invalidRange = draftFrom !== "" && draftTo !== "" && draftFrom > draftTo;

  if (projectsError) {
    return <div className="alert alert-error">{projectsError}</div>;
  }
  if (projects === null) {
    return <p className="muted">Loading...</p>;
  }
  if (selected === null) {
    return (
      <div className="card empty">
        You are not assigned to any project yet. Ask a Supervisor or Administrator to add you.
      </div>
    );
  }

  const current = result?.key === key ? result : null;
  const data = current?.data;
  const analytics = data?.charts.consumption_vs_waste ?? null;

  return (
    <section>
      <div className="page-header">
        <h1>Dashboard: {selected.name}</h1>
        <button type="button" className="btn btn-ghost" onClick={() => setReloadCount((c) => c + 1)}>
          Refresh
        </button>
      </div>

      {selected.status === "ARCHIVED" && (
        <div className="alert alert-error">This project is archived and read-only.</div>
      )}

      {canSeeAnalytics && (
        <div className="card">
          <div className="toolbar">
            <div className="field">
              <label htmlFor="from">From</label>
              <input
                id="from"
                className="input"
                type="date"
                value={draftFrom}
                onChange={(e) => setDraftFrom(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="to">To</label>
              <input
                id="to"
                className="input"
                type="date"
                value={draftTo}
                onChange={(e) => setDraftTo(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={invalidRange}
              onClick={() => setRange({ from: draftFrom, to: draftTo })}
            >
              Apply
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setDraftFrom("");
                setDraftTo("");
                setRange({ from: "", to: "" });
              }}
            >
              Clear
            </button>
          </div>
          {invalidRange && (
            <div className="field-error">The From date must not be after the To date.</div>
          )}
          <p className="hint">
            The date range changes only consumption and waste. Stock and low-stock alerts always show the
            current position.
          </p>
        </div>
      )}

      {!data && !current?.error && <p className="muted">Loading dashboard...</p>}

      {current?.error && (
        <div className="alert alert-error">
          {current.error}{" "}
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setReloadCount((c) => c + 1)}>
            Try again
          </button>
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-4" style={{ marginBottom: "1rem" }}>
            <StatCard label="Materials" value={data.cards.total_materials} />
            <StatCard
              label="Low stock"
              value={data.cards.low_stock_count}
              tone={data.cards.low_stock_count > 0 ? "bad" : "ok"}
            />
            <StatCard label="Normal stock" value={data.cards.normal_count} />
            <StatCard label="Movements recorded" value={data.cards.total_movements} />
          </div>

          <div className="grid grid-2" style={{ marginBottom: "1rem" }}>
            <div className="card">
              <h2>Stock vs reorder level</h2>
              <p className="hint">
                Each bar is current stock as a percentage of the reorder level of that material, so materials
                with different units can be compared. Bars are cut off at 300%.
              </p>
              <StockChart items={data.charts.stock_vs_reorder} />
              <div className="legend">
                <span>
                  <span className="dot dot-bad" />
                  Low (at or below reorder level)
                </span>
                <span>
                  <span className="dot dot-ok" />
                  Normal
                </span>
                <span>Dashed line = reorder level (100%)</span>
              </div>
            </div>

            <div className="card">
              <h2>Waste percentage</h2>
              {analytics ? (
                <>
                  <p className="hint">
                    Waste divided by (consumption plus waste). Range:{" "}
                    {analytics.range.from || analytics.range.to
                      ? `${analytics.range.from ?? "beginning"} to ${analytics.range.to ?? "latest"}${
                          analytics.range.days ? ` (${analytics.range.days} days)` : ""
                        }`
                      : "all time"}
                    .
                  </p>
                  <WasteChart items={analytics.items} />
                </>
              ) : (
                <p className="empty">
                  Consumption and waste analytics are available to Supervisors and Administrators.
                </p>
              )}
            </div>
          </div>

          <div className="card">
            <h2>Low-stock materials</h2>
            {data.low_stock.length === 0 ? (
              <p className="empty">Nothing is low right now.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Material</th>
                      <th className="num">Current stock</th>
                      <th className="num">Reorder level</th>
                      <th className="num">Short by</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.low_stock.map((m) => (
                      <tr key={m.material_id}>
                        <td>{m.name}</td>
                        <td className="num">
                          {formatQty(m.current_stock)} {m.unit}
                        </td>
                        <td className="num">
                          {formatQty(m.reorder_level)} {m.unit}
                        </td>
                        <td className="num">
                          {formatQty(m.shortfall)} {m.unit}
                        </td>
                        <td>
                          <span className="badge badge-low">LOW</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {analytics && (
            <div className="card">
              <h2>Consumption and waste by material</h2>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Material</th>
                      <th className="num">Consumption</th>
                      <th className="num">Waste</th>
                      <th className="num">Waste %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.items.map((i) => (
                      <tr key={i.name}>
                        <td>{i.name}</td>
                        <td className="num">
                          {formatQty(i.consumption_qty)} {i.unit}
                        </td>
                        <td className="num">
                          {formatQty(i.waste_qty)} {i.unit}
                        </td>
                        <td className="num">{formatPercent(i.waste_pct)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="hint">N/A means nothing was used or damaged in this range.</p>
            </div>
          )}

          <div className="card">
            <h2>Recent movements</h2>
            {data.recent_movements.length === 0 ? (
              <p className="empty">No movements recorded yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Material</th>
                      <th>Type</th>
                      <th className="num">Quantity</th>
                      <th>Recorded by</th>
                      <th>Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent_movements.map((m) => {
                      const adds = MOVEMENT_SIGN[m.type] === 1;
                      return (
                        <tr key={m.id}>
                          <td>{formatDate(m.date)}</td>
                          <td>{m.material.name}</td>
                          <td>
                            <span className={adds ? "badge badge-ok" : "badge badge-muted"}>
                              {MOVEMENT_LABEL[m.type]}
                            </span>
                          </td>
                          <td className="num">
                            {adds ? "+" : "-"}
                            {formatQty(m.quantity)} {m.unit}
                          </td>
                          <td>{m.created_by.name}</td>
                          <td>{m.note ?? ""}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}