import { prisma } from "../lib/prisma.js";
import type { AuthUser } from "../middleware/auth.js";
import type { AnalyticsQuery } from "../schemas/analytics.query.js";
import { dateFilter, inclusiveDays } from "../utils/dateRange.js";
import { getAccessibleProject } from "./access.service.js";
import { round3 } from "./stock.calc.js";
import { consumptionRatePerDay, wastePercentage } from "./analytics.calc.js";

export async function getProjectAnalytics(user: AuthUser, projectId: number, q: AnalyticsQuery) {
  await getAccessibleProject(user, projectId);

  const date = dateFilter(q.from, q.to);
  const days = q.from && q.to ? inclusiveDays(q.from, q.to) : null;

  const materials = await prisma.material.findMany({
    where: { projectId },
    orderBy: { name: "asc" },
  });

  // One grouped query for the whole project.
  const groups = await prisma.movement.groupBy({
    by: ["materialId", "type"],
    where: {
      material: { projectId },
      type: { in: ["USAGE", "DAMAGED"] },
      ...(date ? { date } : {}),
    },
    _sum: { quantity: true },
  });

  const usage = new Map<number, number>();
  const waste = new Map<number, number>();
  for (const g of groups) {
    const qty = g._sum.quantity ?? 0;
    if (g.type === "USAGE") usage.set(g.materialId, qty);
    else if (g.type === "DAMAGED") waste.set(g.materialId, qty);
  }

  const items = materials.map((m) => {
    const consumption = round3(usage.get(m.id) ?? 0);
    const wasteQty = round3(waste.get(m.id) ?? 0);
    return {
      material_id: m.id,
      name: m.name,
      unit: m.unit,
      consumption_qty: consumption,
      waste_qty: wasteQty,
      waste_pct: wastePercentage(consumption, wasteQty),
      consumption_rate_per_day: consumptionRatePerDay(consumption, days),
    };
  });

  return {
    project_id: projectId,
    range: { from: q.from ?? null, to: q.to ?? null, days },
    summary: {
      materials_with_usage: items.filter((i) => i.consumption_qty > 0).length,
      materials_with_waste: items.filter((i) => i.waste_qty > 0).length,
    },
    notes: [
      "consumption_rate_per_day is a historical average, not a forecast.",
      "waste_pct is null when consumption plus waste is zero.",
      "Quantities are per material and are not added across different units.",
    ],
    items,
  };
}