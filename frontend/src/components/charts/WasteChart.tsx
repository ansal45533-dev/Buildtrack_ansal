import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface Item {
  name: string;
  waste_pct: number | null;
}

export function WasteChart({ items }: { items: Item[] }) {
  // Materials with no usage and no waste have no percentage (N/A), so they are not drawn.
  const rows = items.flatMap((i) =>
    i.waste_pct === null ? [] : [{ name: i.name, percent: i.waste_pct }]
  );

  if (rows.length === 0) {
    return <p className="empty">No usage or damage recorded in this range.</p>;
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
            domain={[0, 100]}
            tickFormatter={(v: number) => `${v}%`}
          />
          <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(value) => `${value}%`} />
          <Bar dataKey="percent" name="Waste" fill="#c2410c" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}