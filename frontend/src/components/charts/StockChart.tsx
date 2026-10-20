import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardResponse } from "../../api/types";

type Row = DashboardResponse["charts"]["stock_vs_reorder"][number];

export function StockChart({ items }: { items: Row[] }) {
  // A reorder level of 0 has no meaningful percentage, so those rows are skipped.
  const rows = items
    .filter((i) => i.reorder_level > 0)
    .map((i) => ({
      name: i.name,
      percent: Math.round((i.current_stock / i.reorder_level) * 1000) / 10,
      low: i.reorder_status === "LOW",
    }));

  if (rows.length === 0) {
    return <p className="empty">No materials with a reorder level yet.</p>;
  }

  const height = Math.max(220, rows.length * 40 + 60);

  return (
    <div className="chart-box" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 8, right: 24, bottom: 8, left: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 300]}
            allowDataOverflow
            tickFormatter={(v: number) => `${v}%`}
          />
          <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(value) => `${value}%`} />
          <ReferenceLine x={100} stroke="#1c2330" strokeDasharray="4 4" />
          <Bar dataKey="percent" name="Stock vs reorder level" radius={[0, 4, 4, 0]}>
            {rows.map((r) => (
              <Cell key={r.name} fill={r.low ? "#b42318" : "#1a7f37"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}