import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { AuthUser } from "../middleware/auth.js";
import type { ExportQuery } from "../schemas/export.query.js";
import { dateFilter, dayStartUtc } from "../utils/dateRange.js";
import { toCsv } from "../utils/csv.js";
import { getAccessibleProject } from "./access.service.js";
import { getProjectStock } from "./projectStock.service.js";
import { getProjectAnalytics } from "./analytics.service.js";

const MAX_ROWS = 20000;

async function buildMovements(projectId: number, q: ExportQuery): Promise<string> {
  const date = dateFilter(q.from, q.to);
  const where = {
    material: { projectId, ...(q.materialId ? { id: q.materialId } : {}) },
    ...(q.type ? { type: q.type } : {}),
    ...(date ? { date } : {}),
  };

  const count = await prisma.movement.count({ where });
  if (count > MAX_ROWS) {
    throw new AppError(
      413,
      "EXPORT_TOO_LARGE",
      `This export has ${count} rows (limit ${MAX_ROWS}). Narrow the filters.`
    );
  }

  const movements = await prisma.movement.findMany({
    where,
    include: {
      material: { select: { name: true, unit: true } },
      createdBy: { select: { name: true } },
    },
    orderBy: [{ date: "asc" }, { id: "asc" }],
  });

  return toCsv(
    ["Date", "Material", "Unit", "Type", "Quantity", "Reference", "Note", "Recorded by", "Recorded at"],
    movements.map((m) => [
      m.date.toISOString().slice(0, 10),
      m.material.name,
      m.material.unit,
      m.type,
      m.quantity,
      m.reference,
      m.note,
      m.createdBy.name,
      m.createdAt,
    ])
  );
}

async function buildSummary(user: AuthUser, projectId: number, q: ExportQuery): Promise<string> {
  // Reuse the existing services so every formula lives in exactly one place.
  const stock = await getProjectStock(user, projectId, {});
  const analytics = await getProjectAnalytics(user, projectId, { from: q.from, to: q.to });
  const byId = new Map(analytics.items.map((i) => [i.material_id, i] as const));

  return toCsv(
    [
      "Material",
      "Unit",
      "Current stock",
      "Reorder level",
      "Reorder status",
      "Consumption in range",
      "Waste in range",
      "Waste %",
      "Consumption per day",
    ],
    stock.items.map((s) => {
      const a = byId.get(s.material_id);
      return [
        s.name,
        s.unit,
        s.current_stock,
        s.reorder_level,
        s.reorder_status,
        a?.consumption_qty ?? 0,
        a?.waste_qty ?? 0,
        a?.waste_pct ?? "N/A",
        a?.consumption_rate_per_day ?? "N/A",
      ];
    })
  );
}

export async function exportProjectCsv(user: AuthUser, projectId: number, q: ExportQuery) {
  const project = await getAccessibleProject(user, projectId);

  const content =
    q.report === "summary"
      ? await buildSummary(user, projectId, q)
      : await buildMovements(projectId, q);

  // Record who exported what (the ExportLog table from our schema).
  await prisma.exportLog.create({
    data: {
      projectId,
      fromDate: q.from ? dayStartUtc(q.from) : null,
      toDate: q.to ? dayStartUtc(q.to) : null,
      createdById: user.id,
    },
  });

  const today = new Date().toISOString().slice(0, 10);
  return { filename: `buildtrack-project-${project.id}-${q.report}-${today}.csv`, content };
}