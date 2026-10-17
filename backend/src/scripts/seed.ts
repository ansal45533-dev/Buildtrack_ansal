import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";

// Demo-only passwords. Never reuse these anywhere real.
const hash = (plain: string) => bcrypt.hash(plain, 10);
const day = (date: string) => new Date(`${date}T10:00:00+05:30`);

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed in production");
  }

  // Wipe in dependency order (children first). Development only.
  await prisma.movement.deleteMany();
  await prisma.exportLog.deleteMany();
  await prisma.material.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.project.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.user.deleteMany();

  const admin = await prisma.user.create({
    data: {
      email: "admin@buildtrack.test",
      name: "Demo Admin",
      passwordHash: await hash("Admin@12345"),
      role: "ADMIN",
    },
  });
  const supervisor = await prisma.user.create({
    data: {
      email: "supervisor@buildtrack.test",
      name: "Demo Supervisor",
      passwordHash: await hash("Super@12345"),
      role: "SUPERVISOR",
    },
  });
  const siteUser = await prisma.user.create({
    data: {
      email: "site@buildtrack.test",
      name: "Demo Site User",
      passwordHash: await hash("Site@12345"),
      role: "SITE_USER",
    },
  });

  const project = await prisma.project.create({
    data: {
      name: "Green Valley Residence",
      location: "Demo Site, Raipur",
      createdById: supervisor.id,
      members: {
        create: [{ userId: supervisor.id }, { userId: siteUser.id }],
      },
    },
  });

  const sCement = await prisma.supplier.create({
    data: { name: "Demo Cement Traders", contact: "demo-cement@example.test" },
  });
  const sSteel = await prisma.supplier.create({
    data: { name: "Demo Steel House", contact: "demo-steel@example.test" },
  });
  const sGeneral = await prisma.supplier.create({
    data: { name: "Demo Building Supplies", contact: "demo-general@example.test" },
  });

  const mk = (name: string, unit: string, reorderLevel: number, supplierId: number) =>
    prisma.material.create({
      data: { projectId: project.id, name, unit, reorderLevel, supplierId },
    });

  const cement = await mk("Cement OPC 43", "bag", 50, sCement.id);
  const steel = await mk("Steel TMT 12mm", "kg", 500, sSteel.id);
  const tiles = await mk("Floor Tiles 600x600", "piece", 200, sGeneral.id);
  const pipes = await mk("PVC Pipe 4 inch", "m", 100, sGeneral.id);
  const paint = await mk("Interior Paint", "L", 40, sGeneral.id);

  type Row = [number, "RECEIPT" | "USAGE" | "RETURN_TO_STORE" | "RETURN_TO_SUPPLIER" | "DAMAGED", number, string, string];
  const rows: Row[] = [
    // Cement: expected stock 80 (NORMAL)
    [cement.id, "RECEIPT", 200, "2026-09-01", "Initial delivery"],
    [cement.id, "USAGE", 60, "2026-09-03", "Foundation work"],
    [cement.id, "USAGE", 40, "2026-09-05", "Ground-floor masonry"],
    [cement.id, "DAMAGED", 10, "2026-09-06", "Bags soaked in rain"],
    [cement.id, "RETURN_TO_STORE", 5, "2026-09-08", "Unused bags returned"],
    [cement.id, "RETURN_TO_SUPPLIER", 15, "2026-09-09", "Excess sent back"],
    // Steel: expected stock 550 (NORMAL)
    [steel.id, "RECEIPT", 2000, "2026-09-01", "Initial delivery"],
    [steel.id, "USAGE", 800, "2026-09-04", "Column reinforcement"],
    [steel.id, "USAGE", 600, "2026-09-10", "Slab reinforcement"],
    [steel.id, "DAMAGED", 50, "2026-09-12", "Cut-off waste"],
    // Tiles: expected stock 160 (LOW)
    [tiles.id, "RECEIPT", 1000, "2026-09-02", "Initial delivery"],
    [tiles.id, "USAGE", 450, "2026-09-07", "Living room"],
    [tiles.id, "USAGE", 350, "2026-09-11", "Kitchen"],
    [tiles.id, "DAMAGED", 40, "2026-09-13", "Broken during cutting"],
    // Pipes: expected stock 120 (NORMAL)
    [pipes.id, "RECEIPT", 300, "2026-09-02", "Initial delivery"],
    [pipes.id, "USAGE", 120, "2026-09-09", "Drainage line"],
    [pipes.id, "USAGE", 60, "2026-09-14", "Bathroom lines"],
    // Paint: expected stock 40 (LOW, exactly at reorder level)
    [paint.id, "RECEIPT", 100, "2026-09-03", "Initial delivery"],
    [paint.id, "USAGE", 35, "2026-09-12", "First coat"],
    [paint.id, "USAGE", 20, "2026-09-15", "Second coat"],
    [paint.id, "DAMAGED", 5, "2026-09-15", "Spilled"],
  ];

  await prisma.movement.createMany({
    data: rows.map(([materialId, type, quantity, date, note]) => ({
      materialId,
      type,
      quantity,
      date: day(date),
      note,
      createdById: siteUser.id,
    })),
  });

  // Quick check only (the real Stock Service comes in Phase 6).
  const sign = { RECEIPT: 1, RETURN_TO_STORE: 1, USAGE: -1, DAMAGED: -1, RETURN_TO_SUPPLIER: -1 } as const;
  const movements = await prisma.movement.findMany({ include: { material: true } });
  const stock = new Map<string, number>();
  for (const m of movements) {
    stock.set(m.material.name, (stock.get(m.material.name) ?? 0) + sign[m.type] * m.quantity);
  }

  console.log(`Seeded: 3 users, 1 project, 3 suppliers, 5 materials, ${movements.length} movements`);
  console.log("Quick stock check:");
  for (const [name, qty] of stock) console.log(`  ${name}: ${qty}`);
  console.log(`(admin id ${admin.id}, supervisor id ${supervisor.id}, site user id ${siteUser.id})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());