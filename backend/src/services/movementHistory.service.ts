import { prisma } from "../lib/prisma.js";
import type { AuthUser } from "../middleware/auth.js";
import type { HistoryQuery } from "../schemas/history.query.js";
import { getAccessibleMaterial } from "./access.service.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function listMovements(user: AuthUser, materialId: number, q: HistoryQuery) {
  const material = await getAccessibleMaterial(user, materialId);

  const from = q.from ? new Date(`${q.from}T00:00:00.000Z`) : undefined;
  // "to" is inclusive, so we compare with "< start of the next day".
  const toExclusive = q.to
    ? new Date(new Date(`${q.to}T00:00:00.000Z`).getTime() + DAY_MS)
    : undefined;

  const date =
    from || toExclusive
      ? {
          ...(from ? { gte: from } : {}),
          ...(toExclusive ? { lt: toExclusive } : {}),
        }
      : undefined;

  const where = {
    materialId,
    ...(q.type ? { type: q.type } : {}),
    ...(date ? { date } : {}),
  };

  const [total, items] = await prisma.$transaction([
    prisma.movement.count({ where }),
    prisma.movement.findMany({
      where,
      include: {
        createdBy: { select: { id: true, name: true } },
        updatedBy: { select: { id: true, name: true } },
      },
      orderBy: [{ date: "desc" }, { id: "desc" }],
      take: q.limit,
      skip: q.offset,
    }),
  ]);

  return {
    material: { id: material.id, name: material.name, unit: material.unit },
    total,
    limit: q.limit,
    offset: q.offset,
    items,
  };
}