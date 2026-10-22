import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import {
  EMAILS,
  PASSWORDS,
  daysAgo as d,
  resetDatabase,
  startApi,
  type Fixtures,
  type Row,
  type TestApi,
} from "./helpers.js";

let api: TestApi;
let fx: Fixtures;
let admin = "";
let sup = "";
let site = "";
let outsider = "";

beforeAll(async () => {
  fx = await resetDatabase();
  api = await startApi();
  admin = await api.login(EMAILS.admin, PASSWORDS.admin);
  sup = await api.login(EMAILS.supervisor, PASSWORDS.supervisor);
  site = await api.login(EMAILS.site, PASSWORDS.site);
  outsider = await api.login(EMAILS.outsider, PASSWORDS.outsider);
});

afterAll(async () => {
  await api.close();
  await prisma.$disconnect();
});

async function makeMaterial(
  name: string,
  opts: { unit?: string; reorderLevel?: number; supplierId?: number | null; projectId?: number } = {}
): Promise<number> {
  const r = await api.call("POST", `/projects/${opts.projectId ?? fx.project.id}/materials`, {
    token: sup,
    body: {
      name,
      unit: opts.unit ?? "bag",
      reorderLevel: opts.reorderLevel ?? 10,
      ...(opts.supplierId !== undefined ? { supplierId: opts.supplierId } : {}),
    },
  });
  expect(r.status, `create material ${name}: ${r.text}`).toBe(201);
  return r.body.id as number;
}

function move(
  materialId: number,
  type: string,
  quantity: number,
  date: string,
  token = sup,
  extra: Record<string, unknown> = {}
) {
  return api.call("POST", `/materials/${materialId}/movements`, { token, body: { type, quantity, date, ...extra } });
}

async function stockOf(materialId: number): Promise<number> {
  const r = await api.call("GET", `/materials/${materialId}`, { token: sup });
  return r.body.stock.current_stock as number;
}

describe("API basics (NFR-04, NFR-06)", () => {
  it("answers the health check", async () => {
    const r = await api.call("GET", "/health");
    expect(r.status).toBe(200);
    expect(r.body.status).toBe("ok");
  });

  it("answers unknown URLs with a JSON error and a request id", async () => {
    const r = await api.call("GET", "/does-not-exist");
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe("NOT_FOUND");
    expect(typeof r.body.error.request_id).toBe("string");
    expect(r.headers.get("x-request-id")).toBe(r.body.error.request_id);
  });

  it("answers a broken JSON body with 400, not 500", async () => {
    const r = await api.call("POST", "/auth/login", { rawBody: "{not json" });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("INVALID_JSON");
  });
});

describe("Movement types and stock rules (FR-08, FR-12, FR-13)", () => {
  it("adds a return to store and subtracts a return to supplier; neither is usage or waste", async () => {
    const id = await makeMaterial("Returns Test");
    await move(id, "RECEIPT", 100, d(20));
    expect((await move(id, "RETURN_TO_STORE", 10, d(19))).body.stock.current_stock).toBe(110);
    expect((await move(id, "RETURN_TO_SUPPLIER", 25, d(18))).body.stock.current_stock).toBe(85);

    const an = await api.call("GET", `/projects/${fx.project.id}/analytics`, { token: sup });
    const item = an.body.items.find((i: Row) => i.material_id === id);
    expect(item.consumption_qty).toBe(0);
    expect(item.waste_qty).toBe(0);
    expect(item.waste_pct).toBeNull();
  });

  it("allows the stock to reach exactly zero but not go below it", async () => {
    const id = await makeMaterial("Zero Test", { reorderLevel: 5 });
    await move(id, "RECEIPT", 10, d(10));
    const toZero = await move(id, "USAGE", 10, d(9));
    expect(toZero.status).toBe(201);
    expect(toZero.body.stock.current_stock).toBe(0);
    expect(toZero.body.stock.reorder_status).toBe("LOW");

    const below = await move(id, "USAGE", 0.001, d(8));
    expect(below.status).toBe(409);
    expect(await stockOf(id)).toBe(0);
  });

  it("treats a stock exactly at the reorder level as LOW", async () => {
    const id = await makeMaterial("Boundary Test", { reorderLevel: 50 });
    expect((await move(id, "RECEIPT", 51, d(5))).body.stock.reorder_status).toBe("NORMAL");
    expect((await move(id, "USAGE", 1, d(4))).body.stock.reorder_status).toBe("LOW"); // 50 is not above 50
  });

  it("does not drift on decimals", async () => {
    const id = await makeMaterial("Decimal Test", { unit: "kg" });
    await move(id, "RECEIPT", 0.1, d(5));
    const r = await move(id, "RECEIPT", 0.2, d(4));
    expect(r.body.stock.current_stock).toBe(0.3);
  });
});

describe("Movement validation (FR-10, NFR-05)", () => {
  it("rejects a unit that does not match the material", async () => {
    const id = await makeMaterial("Unit Mismatch Test", { unit: "bag" });
    const r = await move(id, "RECEIPT", 5, d(2), sup, { unit: "kg" });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("UNIT_MISMATCH");
    const ok = await move(id, "RECEIPT", 5, d(2), sup, { unit: "bag" });
    expect(ok.status).toBe(201);
  });

  it("rejects a date far in the future", async () => {
    const id = await makeMaterial("Future Date Test");
    const r = await move(id, "RECEIPT", 5, "2099-01-01");
    expect(r.status).toBe(400);
    expect(await stockOf(id)).toBe(0);
  });

  it("never accepts a stock total or an owner from the client", async () => {
    const id = await makeMaterial("No Client Stock Test");
    expect((await move(id, "RECEIPT", 5, d(2), sup, { currentStock: 999 })).status).toBe(400);
    expect((await move(id, "RECEIPT", 5, d(2), sup, { createdById: fx.admin.id })).status).toBe(400);
    expect(await stockOf(id)).toBe(0);
  });

  it("ignores a stock total sent with a material update", async () => {
    const id = await makeMaterial("Material Stock Field Test");
    await move(id, "RECEIPT", 7, d(2));
    const r = await api.call("PUT", `/materials/${id}`, { token: sup, body: { reorderLevel: 3, currentStock: 999 } });
    expect(r.status).toBe(200);
    expect(r.body.reorderLevel).toBe(3);
    expect(await stockOf(id)).toBe(7);
  });

  it("keeps one unit per material and one name per project (FR-05)", async () => {
    const id = await makeMaterial("Lock Test", { unit: "bag" });

    const duplicate = await api.call("POST", `/projects/${fx.project.id}/materials`, {
      token: sup,
      body: { name: "Lock Test", unit: "kg", reorderLevel: 1 },
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("DUPLICATE_MATERIAL");

    const beforeMovements = await api.call("PUT", `/materials/${id}`, { token: sup, body: { unit: "kg" } });
    expect(beforeMovements.status).toBe(200);
    expect(beforeMovements.body.unit).toBe("kg");

    await move(id, "RECEIPT", 5, d(2));
    const afterMovements = await api.call("PUT", `/materials/${id}`, { token: sup, body: { unit: "bag" } });
    expect(afterMovements.status).toBe(409);
    expect(afterMovements.body.error.code).toBe("UNIT_LOCKED");
  });
});

describe("Corrections and deletions check the whole history (FR-19, FR-20, decision 3A)", () => {
  it("refuses changes that would make any earlier day negative and changes nothing", async () => {
    const id = await makeMaterial("History Test", { reorderLevel: 0 });
    const receipt = await move(id, "RECEIPT", 100, d(10));
    const usage = await move(id, "USAGE", 60, d(5));
    const receiptId = receipt.body.movement.id as number;
    const usageId = usage.body.movement.id as number;
    expect(await stockOf(id)).toBe(40);

    const smaller = await api.call("PUT", `/movements/${receiptId}`, { token: sup, body: { quantity: 50 } });
    expect(smaller.status).toBe(409);
    const earlier = await api.call("PUT", `/movements/${usageId}`, { token: sup, body: { date: d(12) } });
    expect(earlier.status).toBe(409);
    const removeReceipt = await api.call("DELETE", `/movements/${receiptId}?confirm=true`, { token: sup });
    expect(removeReceipt.status).toBe(409);
    expect(await stockOf(id)).toBe(40);

    const backdated = await move(id, "USAGE", 1, d(12));
    expect(backdated.status).toBe(409);
    expect(backdated.body.error.message).toContain("negative on");

    const fixed = await api.call("PUT", `/movements/${usageId}`, { token: sup, body: { quantity: 30 } });
    expect(fixed.status).toBe(200);
    expect(fixed.body.stock.current_stock).toBe(70);

    const noConfirm = await api.call("DELETE", `/movements/${usageId}`, { token: sup });
    expect(noConfirm.status).toBe(400);

    const deleted = await api.call("DELETE", `/movements/${usageId}?confirm=true`, { token: sup });
    expect(deleted.status).toBe(200);
    expect(deleted.body.deleted_id).toBe(usageId);
    expect(deleted.body.stock.current_stock).toBe(100);
    expect(await stockOf(id)).toBe(100);

    const gone = await api.call("DELETE", `/movements/${usageId}?confirm=true`, { token: sup });
    expect(gone.status).toBe(404);
  });

  it("stores who recorded and who corrected an entry, and when (FR-21)", async () => {
    const id = await makeMaterial("Audit Test");
    const created = await move(id, "RECEIPT", 10, d(3), site); // a Site User may record movements
    expect(created.status).toBe(201);
    expect(created.body.movement.createdById).toBe(fx.site.id);
    expect(created.body.movement.updatedById).toBeNull();

    const movementId = created.body.movement.id as number;
    const edited = await api.call("PUT", `/movements/${movementId}`, { token: sup, body: { note: "checked" } });
    expect(edited.status).toBe(200);
    expect(edited.body.movement.updatedById).toBe(fx.supervisor.id);
    expect(new Date(edited.body.movement.updatedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(edited.body.movement.createdAt).getTime()
    );

    const history = await api.call("GET", `/materials/${id}/movements`, { token: sup });
    expect(history.body.items[0].createdBy.name).toBe("Test Site User");
    expect(history.body.items[0].updatedBy.name).toBe("Test Supervisor");
  });
});

describe("Archived projects are read-only", () => {
  it("blocks every change but still allows reading, and can be restored", async () => {
    const p = await api.call("POST", "/projects", { token: sup, body: { name: "Archive Me" } });
    const pid = p.body.id as number;
    const mid = await makeMaterial("Archive Material", { projectId: pid });
    const received = await move(mid, "RECEIPT", 10, d(2));
    const movementId = received.body.movement.id as number;

    const archived = await api.call("PUT", `/projects/${pid}`, { token: sup, body: { status: "ARCHIVED" } });
    expect(archived.status).toBe(200);
    expect(archived.body.status).toBe("ARCHIVED");

    const blocked = [
      await api.call("POST", `/projects/${pid}/materials`, { token: sup, body: { name: "Late", unit: "kg", reorderLevel: 1 } }),
      await move(mid, "RECEIPT", 1, d(1)),
      await api.call("PUT", `/movements/${movementId}`, { token: sup, body: { quantity: 5 } }),
      await api.call("DELETE", `/movements/${movementId}?confirm=true`, { token: sup }),
      await api.call("PUT", `/materials/${mid}`, { token: sup, body: { reorderLevel: 3 } }),
    ];
    for (const r of blocked) {
      expect(r.status).toBe(409);
      expect(r.body.error.code).toBe("PROJECT_ARCHIVED");
    }

    expect(await stockOf(mid)).toBe(10);
    expect((await api.call("GET", `/materials/${mid}/movements`, { token: sup })).status).toBe(200);

    const restored = await api.call("PUT", `/projects/${pid}`, { token: sup, body: { status: "ACTIVE" } });
    expect(restored.body.status).toBe("ACTIVE");
    expect((await move(mid, "RECEIPT", 1, d(1))).status).toBe(201);
  });
});

describe("Suppliers (FR-04)", () => {
  it("lets a supervisor add, change and search suppliers", async () => {
    const created = await api.call("POST", "/suppliers", {
      token: sup,
      body: { name: "Steel House", contact: "steel@example.test" },
    });
    expect(created.status).toBe(201);
    const id = created.body.id as number;

    const updated = await api.call("PUT", `/suppliers/${id}`, { token: sup, body: { contact: "new@example.test" } });
    expect(updated.status).toBe(200);
    expect(updated.body.contact).toBe("new@example.test");
    expect(updated.body.name).toBe("Steel House");

    const found = await api.call("GET", "/suppliers?q=steel", { token: site });
    expect(found.status).toBe(200);
    expect(found.body.map((s: Row) => s.name)).toContain("Steel House");
    expect((await api.call("GET", "/suppliers?q=zzzz-none", { token: site })).body).toEqual([]);
  });

  it("validates input and protects the endpoints", async () => {
    expect((await api.call("POST", "/suppliers", { token: sup, body: { name: "   " } })).status).toBe(400);
    expect((await api.call("PUT", "/suppliers/1", { token: sup, body: {} })).status).toBe(400);
    expect((await api.call("PUT", "/suppliers/999999", { token: sup, body: { name: "x" } })).status).toBe(404);
    expect((await api.call("POST", "/suppliers", { token: site, body: { name: "Nope" } })).status).toBe(403);
    expect((await api.call("GET", "/suppliers")).status).toBe(401);
  });
});

describe("Search, history and dashboard (FR-14, FR-15, FR-17)", () => {
  let projectId = 0;
  let opc = 0;
  let supA = 0;

  beforeAll(async () => {
    const p = await api.call("POST", "/projects", { token: sup, body: { name: "Filter Project" } });
    projectId = p.body.id;
    supA = (await api.call("POST", "/suppliers", { token: sup, body: { name: "Filter Supplier A" } })).body.id;
    const supB = (await api.call("POST", "/suppliers", { token: sup, body: { name: "Filter Supplier B" } })).body.id;

    opc = await makeMaterial("Cement OPC", { projectId, supplierId: supA, reorderLevel: 50 });
    const ppc = await makeMaterial("Cement PPC", { projectId, supplierId: supB, reorderLevel: 50 });
    await makeMaterial("Steel Bar", { projectId, unit: "kg", supplierId: supA, reorderLevel: 100 });

    await move(opc, "RECEIPT", 80, d(10));
    await move(opc, "USAGE", 5, d(5));
    await move(opc, "USAGE", 6, d(4));
    await move(opc, "DAMAGED", 1, d(3));
    await move(ppc, "RECEIPT", 40, d(10));

    // Stock now: Cement OPC 68 (NORMAL), Cement PPC 40 (LOW), Steel Bar 0 (LOW).
    await api.call("POST", `/projects/${projectId}/members`, { token: sup, body: { userId: fx.site.id } });
  });

  it("searches materials by name and supplier", async () => {
    const names = async (query: string) =>
      (await api.call("GET", `/projects/${projectId}/materials${query}`, { token: site })).body.map((m: Row) => m.name);

    expect(await names("")).toHaveLength(3);
    expect(await names("?q=cem")).toHaveLength(2);
    expect(await names("?q=steel")).toEqual(["Steel Bar"]);
    expect(await names(`?supplierId=${supA}`)).toHaveLength(2);
    expect(await names(`?q=cement&supplierId=${supA}`)).toEqual(["Cement OPC"]);
  });

  it("filters the stock list by LOW and NORMAL", async () => {
    const names = async (query: string) =>
      (await api.call("GET", `/projects/${projectId}/stock${query}`, { token: site })).body.items.map((i: Row) => i.name);

    expect(await names("?state=LOW")).toEqual(["Cement PPC", "Steel Bar"]);
    expect(await names("?state=NORMAL")).toEqual(["Cement OPC"]);
    expect(await names("?q=cement&state=LOW")).toEqual(["Cement PPC"]);
    expect((await api.call("GET", `/projects/${projectId}/stock?state=BAD`, { token: site })).status).toBe(400);

    const all = await api.call("GET", `/projects/${projectId}/stock`, { token: site });
    expect(all.body.summary).toEqual({ total_materials: 3, low_stock_count: 2 });
  });

  it("filters, orders and pages the movement history", async () => {
    const hist = (query: string) => api.call("GET", `/materials/${opc}/movements${query}`, { token: site });

    const all = await hist("");
    expect(all.body.total).toBe(4);
    expect(all.body.items.map((i: Row) => i.type)).toEqual(["DAMAGED", "USAGE", "USAGE", "RECEIPT"]); // newest first

    expect((await hist("?type=USAGE")).body.total).toBe(2);
    expect((await hist(`?from=${d(5)}&to=${d(4)}`)).body.total).toBe(2);
    expect((await hist(`?to=${d(5)}`)).body.total).toBe(2); // the last day is included

    const page1 = await hist("?limit=2&offset=0");
    const page2 = await hist("?limit=2&offset=2");
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body.total).toBe(4);
    expect(page2.body.items.map((i: Row) => i.type)).toEqual(["USAGE", "RECEIPT"]);

    for (const bad of ["?limit=0", "?limit=201", "?type=FOO", `?from=${d(1)}&to=${d(9)}`, "?from=01-09-2026"]) {
      expect((await hist(bad)).status, bad).toBe(400);
    }
  });

  it("builds the dashboard from the same numbers (FR-17)", async () => {
    const r = await api.call("GET", `/projects/${projectId}/dashboard`, { token: sup });
    expect(r.status).toBe(200);
    expect(r.body.cards).toEqual({ total_materials: 3, low_stock_count: 2, normal_count: 1, total_movements: 5 });
    expect(r.body.recent_movements[0].type).toBe("DAMAGED");

    const ppc = r.body.low_stock.find((m: Row) => m.name === "Cement PPC");
    expect(ppc.shortfall).toBe(10);
    expect(r.body.low_stock.find((m: Row) => m.name === "Steel Bar").shortfall).toBe(100);

    const opcRow = r.body.charts.consumption_vs_waste.items.find((i: Row) => i.name === "Cement OPC");
    expect(opcRow.consumption_qty).toBe(11);
    expect(opcRow.waste_qty).toBe(1);
    expect(opcRow.waste_pct).toBe(8.33);
  });

  it("hides the analytics chart from Site Users but not the stock figures", async () => {
    const r = await api.call("GET", `/projects/${projectId}/dashboard`, { token: site });
    expect(r.status).toBe(200);
    expect(r.body.charts.consumption_vs_waste).toBeNull();
    expect(r.body.cards.low_stock_count).toBe(2);
  });
});

describe("Administrator user management (FR-02)", () => {
  it("creates a user with a hashed password and a lowercase email", async () => {
    const r = await api.call("POST", "/admin/users", {
      token: admin,
      body: { name: "New Person", email: "New.Person@Test.Local", password: "Strong@Pass1234", role: "SITE_USER" },
    });
    expect(r.status).toBe(201);
    expect(r.body.email).toBe("new.person@test.local");
    expect(r.text).not.toContain("passwordHash");

    const stored = await prisma.user.findUnique({ where: { id: r.body.id } });
    expect(stored?.passwordHash.startsWith("$2")).toBe(true);
    expect(stored?.passwordHash).not.toContain("Strong@Pass1234");

    const list = await api.call("GET", "/admin/users", { token: admin });
    expect(list.status).toBe(200);
    expect(list.text).not.toContain("passwordHash");
    expect(list.body.some((u: Row) => u.email === "new.person@test.local")).toBe(true);
  });

  it("rejects a duplicate email, weak passwords and extra fields", async () => {
    const dup = await api.call("POST", "/admin/users", {
      token: admin,
      body: { name: "Again", email: "NEW.person@test.local", password: "Strong@Pass1234", role: "SITE_USER" },
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("EMAIL_TAKEN");

    for (const password of ["short1", "onlyletterspassword", "12345678901234", "a".repeat(72) + "1"]) {
      const r = await api.call("POST", "/admin/users", {
        token: admin,
        body: { name: "Weak", email: "weak@test.local", password, role: "SITE_USER" },
      });
      expect(r.status, password).toBe(400);
    }

    const extra = await api.call("POST", "/admin/users", {
      token: admin,
      body: { name: "Extra", email: "extra@test.local", password: "Strong@Pass1234", role: "SITE_USER", id: 99 },
    });
    expect(extra.status).toBe(400);

    expect((await api.call("GET", "/admin/users", { token: sup })).status).toBe(403);
    expect(
      (await api.call("POST", "/admin/users", { token: sup, body: { name: "X", email: "x@test.local", password: "Strong@Pass1234", role: "ADMIN" } })).status
    ).toBe(403);
  });

  it("applies a role change at once, even to a token that is already issued", async () => {
    const created = await api.call("POST", "/admin/users", {
      token: admin,
      body: { name: "Promoted", email: "promoted@test.local", password: "Strong@Pass1234", role: "SITE_USER" },
    });
    const id = created.body.id as number;
    const token = await api.login("promoted@test.local", "Strong@Pass1234");

    expect((await api.call("POST", "/suppliers", { token, body: { name: "Role Test A" } })).status).toBe(403);
    expect((await api.call("PUT", `/admin/users/${id}`, { token: admin, body: { role: "SUPERVISOR" } })).status).toBe(200);
    expect((await api.call("POST", "/suppliers", { token, body: { name: "Role Test B" } })).status).toBe(201);
  });

  it("stops an administrator from changing their own role", async () => {
    const r = await api.call("PUT", `/admin/users/${fx.admin.id}`, { token: admin, body: { role: "SITE_USER" } });
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("CANNOT_CHANGE_OWN_ROLE");
    expect((await prisma.user.findUnique({ where: { id: fx.admin.id } }))?.role).toBe("ADMIN");
    expect((await api.call("PUT", "/admin/users/999999", { token: admin, body: { name: "x" } })).status).toBe(404);
  });

  it("resets a password: the old one stops working and the new one works", async () => {
    const created = await api.call("POST", "/admin/users", {
      token: admin,
      body: { name: "Reset Me", email: "reset@test.local", password: "Strong@Pass1234", role: "SITE_USER" },
    });
    const id = created.body.id as number;

    expect((await api.call("POST", `/admin/users/${id}/password`, { token: admin, body: { password: "weak" } })).status).toBe(400);
    expect((await api.call("POST", `/admin/users/${id}/password`, { token: sup, body: { password: "Another@Pass5678" } })).status).toBe(403);
    expect((await api.call("POST", "/admin/users/999999/password", { token: admin, body: { password: "Another@Pass5678" } })).status).toBe(404);

    const reset = await api.call("POST", `/admin/users/${id}/password`, { token: admin, body: { password: "Another@Pass5678" } });
    expect(reset.status).toBe(200);

    const old = await api.call("POST", "/auth/login", { body: { email: "reset@test.local", password: "Strong@Pass1234" } });
    expect(old.status).toBe(401);
    expect((await api.call("POST", "/auth/login", { body: { email: "reset@test.local", password: "Another@Pass5678" } })).status).toBe(200);
  });
});

describe("Project members and access", () => {
  it("adds and removes members, and access follows membership", async () => {
    const pid = fx.project.id;

    const list = await api.call("GET", `/projects/${pid}/members`, { token: sup });
    expect(list.status).toBe(200);
    expect(list.body.members.map((m: Row) => m.user_id).sort()).toEqual([fx.supervisor.id, fx.site.id].sort());
    expect(list.body.candidates.some((c: Row) => c.id === fx.outsider.id)).toBe(true);
    expect(list.body.candidates.some((c: Row) => c.id === fx.admin.id)).toBe(false); // admins see every project anyway

    expect((await api.call("GET", `/projects/${pid}/stock`, { token: outsider })).status).toBe(404);

    const added = await api.call("POST", `/projects/${pid}/members`, { token: sup, body: { userId: fx.outsider.id } });
    expect(added.status).toBe(201);
    expect((await api.call("GET", `/projects/${pid}/stock`, { token: outsider })).status).toBe(200);

    const again = await api.call("POST", `/projects/${pid}/members`, { token: sup, body: { userId: fx.outsider.id } });
    expect(again.body.error.code).toBe("ALREADY_MEMBER");
    const adminAdd = await api.call("POST", `/projects/${pid}/members`, { token: sup, body: { userId: fx.admin.id } });
    expect(adminAdd.body.error.code).toBe("ADMIN_NEEDS_NO_MEMBERSHIP");
    const unknown = await api.call("POST", `/projects/${pid}/members`, { token: sup, body: { userId: 999999 } });
    expect(unknown.body.error.code).toBe("USER_NOT_FOUND");

    const creator = await api.call("DELETE", `/projects/${pid}/members/${fx.supervisor.id}`, { token: admin });
    expect(creator.status).toBe(409);
    expect(creator.body.error.code).toBe("CANNOT_REMOVE_CREATOR");

    const removed = await api.call("DELETE", `/projects/${pid}/members/${fx.outsider.id}`, { token: sup });
    expect(removed.status).toBe(200);
    expect((await api.call("GET", `/projects/${pid}/stock`, { token: outsider })).status).toBe(404);

    const missing = await api.call("DELETE", `/projects/${pid}/members/${fx.outsider.id}`, { token: sup });
    expect(missing.body.error.code).toBe("MEMBER_NOT_FOUND");
  });
});