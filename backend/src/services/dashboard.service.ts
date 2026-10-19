import { prisma } from "../lib/prisma.js";
import type { AuthUser } from "../middleware/auth.js";
import type { AnalyticsQuery } from "../schemas/analytics.query.js";
import { getAccessibleProject } from "./access.service.js";
import { getProjectStock } from "./projectStock.service.js";
import { getProjectAnalytics } from "./analytics.service.js";
import { round3 } from "./stock.calc.js";

const RECENT_LIMIT = 10;

export async function getDashboard(user: AuthUser, projectId: number, range: AnalyticsQuery) {
  const project = await getAccessibleProject(user, projectId);

  // Reuse the existing services so every formula lives in exactly one place.
  const stock = await getProjectStock(user, projectId, {});

  // Analytics is a Supervisor/Admin capability (SRS Table 2).
  const analytics = user.role === "SITE_USER" ? null : await getProjectAnalytics(user, projectId, range);

  const [totalMovements, recent] = await Promise.all([
    prisma.movement.count({ where: { material: { projectId } } }),
    prisma.movement.findMany({
      where: { material: { projectId } },
      include: {
        material: { select: { id: true, name: true, unit: true } },
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: [{ date: "desc" }, { id: "desc" }],
      take: RECENT_LIMIT,
    }),
  ]);

  const low = stock.items
    .filter((i) => i.reorder_status === "LOW")
    .map((i) => ({
      material_id: i.material_id,
      name: i.name,
      unit: i.unit,
      current_stock: i.current_stock,
      reorder_level: i.reorder_level,
      shortfall: round3(i.reorder_level - i.current_stock),
    }));

  return {
    project: {
      id: project.id,
      name: project.name,
      location: project.location,
      status: project.status,
    },
    cards: {
      total_materials: stock.summary.total_materials,
      low_stock_count: stock.summary.low_stock_count,
      normal_count: stock.summary.total_materials - stock.summary.low_stock_count,
      total_movements: totalMovements,
    },
    low_stock: low,
    recent_movements: recent.map((m) => ({
      id: m.id,
      type: m.type,
      quantity: m.quantity,
      unit: m.material.unit,
      date: m.date,
      material: { id: m.material.id, name: m.material.name },
      created_by: m.createdBy,
      note: m.note,
    })),
    charts: {
      stock_vs_reorder: stock.items.map((i) => ({
        name: i.name,
        unit: i.unit,
        current_stock: i.current_stock,
        reorder_level: i.reorder_level,
        reorder_status: i.reorder_status,
      })),
      consumption_vs_waste: analytics
        ? {
            range: analytics.range,
            items: analytics.items.map((i) => ({
              name: i.name,
              unit: i.unit,
              consumption_qty: i.consumption_qty,
              waste_qty: i.waste_qty,
              waste_pct: i.waste_pct,
            })),
          }
        : null,
    },
  };
}