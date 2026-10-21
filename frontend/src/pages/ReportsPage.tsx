import { useEffect, useState } from "react";
import { api, ApiError, downloadFile } from "../api/client";
import type { Material } from "../api/inventoryTypes";
import type { AnalyticsResponse } from "../api/reportTypes";
import { MOVEMENT_LABEL, type MovementType } from "../api/types";
import { formatPercent, formatQty } from "../lib/format";
import { useProject } from "../project/context";

const TYPES = Object.keys(MOVEMENT_LABEL) as MovementType[];

interface Loaded {
  key: string;
  data?: AnalyticsResponse;
  error?: string;
}

export function ReportsPage() {
  const { projects, selected } = useProject();

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [type, setType] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [materials, setMaterials] = useState<Material[]>([]);
  const [reloadCount, setReloadCount] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [exporting, setExporting] = useState<"movements" | "summary" | null>(null);
  const [exportMsg, setExportMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const projectId = selected?.id ?? null;
  const badRange = from !== "" && to !== "" && from > to;
  const key = `${projectId}|${from}|${to}|${reloadCount}`;

  useEffect(() => {
    if (projectId === null) return;
    let cancelled = false;
    api<Material[]>(`/projects/${projectId}/materials`)
      .then((list) => {
        if (!cancelled) setMaterials(list);
      })
      .catch(() => {
        if (!cancelled) setMaterials([]);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    if (projectId === null || badRange) return;
    let cancelled = false;
    api<AnalyticsResponse>(`/projects/${projectId}/analytics`, { query: { from, to } })
      .then((data) => {
        if (!cancelled) setLoaded({ key, data });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded({
            key,
            error: err instanceof ApiError ? err.message : "Could not load the summary.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, projectId, badRange, from, to]);

  if (projects === null) {
    return <p className="muted">Loading...</p>;
  }
  if (selected === null) {
    return <div className="card empty">There is no project to report on yet.</div>;
  }

  // A material picked in another project is ignored automatically.
  const effectiveMaterialId = materials.some((m) => String(m.id) === materialId) ? materialId : "";
  const current = loaded?.key === key ? loaded : null;
  const data = current?.data;

  async function download(report: "movements" | "summary") {
    if (selected === null) return;
    setExporting(report);
    setExportMsg(null);
    try {
      const name = await downloadFile(
        `/projects/${selected.id}/export.csv`,
        {
          report,
          from,
          to,
          ...(report === "movements" ? { type, materialId: effectiveMaterialId } : {}),
        },
        `buildtrack-${report}.csv`
      );
      setExportMsg({ ok: true, text: `Downloaded ${name}. Open it in Excel or any spreadsheet app.` });
    } catch (err) {
      setExportMsg({
        ok: false,
        text: err instanceof ApiError ? err.message : "The export failed. Please try again.",
      });
    } finally {
      setExporting(null);
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Reports: {selected.name}</h1>
      </div>

      <div className="card">
        <h2>Date range</h2>
        <div className="toolbar">
          <div className="field">
            <label htmlFor="rp-from">From</label>
            <input
              id="rp-from"
              className="input"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rp-to">To</label>
            <input
              id="rp-to"
              className="input"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          {(from !== "" || to !== "") && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
            >
              Clear dates
            </button>
          )}
        </div>
        {badRange && <div className="field-error">The From date must not be after the To date.</div>}
        <p className="hint">Both dates are included. Leave them empty to use all recorded history.</p>
      </div>

      <div className="card">
        <h2>Consumption and waste summary</h2>
        {badRange && <p className="muted">Fix the date range to see the summary.</p>}
        {!badRange && !current && <p className="muted">Loading summary...</p>}
        {!badRange && current?.error && (
          <div className="alert alert-error">
            {current.error}{" "}
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setReloadCount((c) => c + 1)}>
              Try again
            </button>
          </div>
        )}
        {!badRange && data && (
          <>
            <p className="hint">
              {data.range.from || data.range.to
                ? `${data.range.from ?? "beginning"} to ${data.range.to ?? "latest"}${
                    data.range.days ? ` (${data.range.days} days)` : ""
                  }`
                : "All recorded history"}
            </p>
            {data.items.length === 0 ? (
              <p className="empty">This project has no materials yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Material</th>
                      <th className="num">Consumption</th>
                      <th className="num">Waste</th>
                      <th className="num">Waste %</th>
                      <th className="num">Consumption per day</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((i) => (
                      <tr key={i.material_id}>
                        <td>{i.name}</td>
                        <td className="num">
                          {formatQty(i.consumption_qty)} {i.unit}
                        </td>
                        <td className="num">
                          {formatQty(i.waste_qty)} {i.unit}
                        </td>
                        <td className="num">{formatPercent(i.waste_pct)}</td>
                        <td className="num">
                          {i.consumption_rate_per_day === null
                            ? "N/A"
                            : `${formatQty(i.consumption_rate_per_day)} ${i.unit}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <ul className="hint">
              <li>Waste % = waste divided by (consumption plus waste). N/A means nothing was used or damaged.</li>
              <li>Consumption per day needs both dates. It is a historical average, not a forecast.</li>
              <li>Quantities are per material and are not added across different units.</li>
            </ul>
          </>
        )}
      </div>

      <div className="card">
        <h2>Download CSV</h2>
        <p className="hint">The date range above is applied to both files.</p>

        <div className="toolbar">
          <div className="field">
            <label htmlFor="rp-type">Movement type (movements file only)</label>
            <select id="rp-type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All types</option>
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {MOVEMENT_LABEL[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="rp-mat">Material (movements file only)</label>
            <select
              id="rp-mat"
              className="input"
              value={effectiveMaterialId}
              onChange={(e) => setMaterialId(e.target.value)}
            >
              <option value="">All materials</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="row">
          <button
            type="button"
            className="btn btn-primary"
            disabled={badRange || exporting !== null}
            onClick={() => void download("movements")}
          >
            {exporting === "movements" ? "Preparing..." : "Download movements CSV"}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={badRange || exporting !== null}
            onClick={() => void download("summary")}
          >
            {exporting === "summary" ? "Preparing..." : "Download summary CSV"}
          </button>
        </div>

        {exportMsg && (
          <div className={exportMsg.ok ? "alert alert-ok" : "alert alert-error"} role="status">
            {exportMsg.text}
          </div>
        )}
      </div>
    </section>
  );
}