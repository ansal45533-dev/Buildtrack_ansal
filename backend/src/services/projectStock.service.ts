import { prisma } from "../lib/prisma.js";
import type { AuthUser } from "../middleware/auth.js";
import type { StockQuery } from "../schemas/stock.query.js";
import { getAccessibleProject } from "./access.service.js";
import { STOCK_SIGN, round3 } from "./stock.calc.js";
import { buildStockView } from "./stock.service.js";

export async function getProjectStock(user: AuthUser, projectId: number, filters: StockQuery) {
  await getAccessibleProject(user, projectId);

  const materials = await prisma.material.findMany({
    where: {
      projectId,
      ...(filters.q ? { name: { contains: filters.q } } : {}),
      ...(filters.supplierId ? { supplierId: filters.supplierId } : {}),
    },
    orderBy: { name: "asc" },
  });

  // One grouped query for the whole project instead of one query per material.
  const groups = await prisma.movement.groupBy({
    by: ["materialId", "type"],
    where: { material: { projectId } },
    _sum: { quantity: true },
    _max: { updatedAt: true },
  });

  const totals = new Map<number, { stock: number; last: Date | null }>();
  for (const g of groups) {
    const cur = totals.get(g.materialId) ?? { stock: 0, last: null };
    cur.stock = round3(cur.stock + STOCK_SIGN[g.type] * (g._sum.quantity ?? 0));
    const last = g._max.updatedAt;
    if (last && (!cur.last || last > cur.last)) cur.last = last;
    totals.set(g.materialId, cur);
  }

  const all = materials.map((m) => {
    const t = totals.get(m.id);
    return buildStockView(m, t?.stock ?? 0, t?.last ?? m.updatedAt);
  });

  const items = filters.state ? all.filter((i) => i.reorder_status === filters.state) : all;

  return {
    project_id: projectId,
    // Counts are taken before the state filter, so the dashboard can show "3 low of 6".
    summary: {
      total_materials: all.length,
      low_stock_count: all.filter((i) => i.reorder_status === "LOW").length,
    },
    items,
  };
}