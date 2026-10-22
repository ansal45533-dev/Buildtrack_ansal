import Database from "better-sqlite3";
import jwt from "jsonwebtoken";
import { existsSync } from "node:fs";
import path from "node:path";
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

// The SRS test cases build on each other (TC-02 to TC-10), so they share this state.
let projectId = 0;
let cementId = 0;
let receiptId = 0;
let usageId = 0;
let bricksId = 0;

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

function record(materialId: number, body: Record<string, unknown>, token = sup) {
  return api.call("POST", `/materials/${materialId}/movements`, { token, body });
}

async function cementStock(): Promise<{ stock: number; status: string }> {
  const r = await api.call("GET", `/projects/${projectId}/stock`, { token: sup });
  const item = r.body.items.find((i: Row) => i.material_id === cementId);
  return { stock: item.current_stock, status: item.reorder_status };
}

async function cementMovementCount(): Promise<number> {
  const r = await api.call("GET", `/materials/${cementId}/movements?limit=200`, { token: sup });
  return r.body.total;
}

async function cementAnalytics(query = ""): Promise<Row> {
  const r = await api.call("GET", `/projects/${projectId}/analytics${query}`, { token: sup });
  return r.body.items.find((i: Row) => i.material_id === cementId);
}

describe("TC-01 Login (FR-01, NFR-04)", () => {
  it("lets a valid user sign in and open protected data", async () => {
    const r = await api.call("POST", "/auth/login", {
      body: { email: EMAILS.supervisor, password: PASSWORDS.supervisor },
    });
    expect(r.status).toBe(200);
    expect(typeof r.body.token).toBe("string");
    expect(r.body.user.role).toBe("SUPERVISOR");
    expect(r.text).not.toContain("passwordHash");

    const me = await api.call("GET", "/auth/me", { token: r.body.token });
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(EMAILS.supervisor);
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const wrong = await api.call("POST", "/auth/login", {
      body: { email: EMAILS.supervisor, password: "Wrong@Password1" },
    });
    const unknown = await api.call("POST", "/auth/login", {
      body: { email: "nobody@test.local", password: "Wrong@Password1" },
    });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.code).toBe("INVALID_CREDENTIALS");
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });

  it("rejects requests without a token, with a garbage token and with a forged token", async () => {
    const none = await api.call("GET", "/auth/me");
    expect(none.status).toBe(401);
    expect(none.body.error.code).toBe("UNAUTHENTICATED");

    const garbage = await api.call("GET", "/auth/me", { token: "abc.def.ghi" });
    expect(garbage.status).toBe(401);
    expect(garbage.body.error.code).toBe("INVALID_TOKEN");

    const forged = jwt.sign({ role: "ADMIN" }, "x".repeat(40), { subject: String(fx.admin.id), expiresIn: 60 });
    const forgedReply = await api.call("GET", "/auth/me", { token: forged });
    expect(forgedReply.status).toBe(401);
    expect(forgedReply.body.error.code).toBe("INVALID_TOKEN");

    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const unsigned = `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: String(fx.admin.id), role: "ADMIN" })}.`;
    const unsignedReply = await api.call("GET", "/auth/me", { token: unsigned });
    expect(unsignedReply.status).toBe(401);
  });

  it("rejects an expired token", async () => {
    const secret = process.env["JWT_SECRET"] ?? "";
    const expired = jwt.sign({ role: "ADMIN" }, secret, { subject: String(fx.admin.id), expiresIn: -10 });
    const r = await api.call("GET", "/auth/me", { token: expired });
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe("TOKEN_EXPIRED");
  });
});

describe("TC-02 Create project and material (FR-03, FR-05)", () => {
  it("lets a supervisor create a project and a cement material, and lists both", async () => {
    const p = await api.call("POST", "/projects", {
      token: sup,
      body: { name: "Acceptance Project", location: "Test Site" },
    });
    expect(p.status).toBe(201);
    expect(p.body.status).toBe("ACTIVE");
    projectId = p.body.id;

    const m = await api.call("POST", `/projects/${projectId}/materials`, {
      token: sup,
      body: { name: "Cement OPC 43", unit: "bag", reorderLevel: 50 },
    });
    expect(m.status).toBe(201);
    expect(m.body.unit).toBe("bag");
    cementId = m.body.id;

    const projects = await api.call("GET", "/projects", { token: sup });
    expect(projects.body.some((x: Row) => x.id === projectId)).toBe(true);
    const materials = await api.call("GET", `/projects/${projectId}/materials`, { token: sup });
    expect(materials.body.map((x: Row) => x.name)).toContain("Cement OPC 43");
  });
});

describe("TC-03 Receipt (FR-06, FR-11)", () => {
  it("records a receipt of 100 bags and the stock becomes 100", async () => {
    const r = await record(cementId, { type: "RECEIPT", quantity: 100, date: d(20), reference: "Challan 1" });
    expect(r.status).toBe(201);
    expect(r.body.stock.current_stock).toBe(100);
    expect(r.body.movement.createdById).toBe(fx.supervisor.id); // taken from the token (FR-21)
    receiptId = r.body.movement.id;
    expect((await cementStock()).stock).toBe(100);
  });
});

describe("TC-04 Usage (FR-07, FR-11)", () => {
  it("records a usage of 30 bags and the stock becomes 70", async () => {
    const r = await record(cementId, { type: "USAGE", quantity: 30, date: d(15), note: "Foundation" });
    expect(r.status).toBe(201);
    expect(r.body.stock.current_stock).toBe(70);
    usageId = r.body.movement.id;
    expect((await cementStock()).stock).toBe(70);
  });
});

describe("TC-05 Damage (FR-09, FR-16)", () => {
  it("records 5 damaged bags: the stock falls and the waste quantity rises", async () => {
    const before = await cementAnalytics();
    expect(before.waste_qty).toBe(0);

    const r = await record(cementId, { type: "DAMAGED", quantity: 5, date: d(14), note: "Rain" });
    expect(r.status).toBe(201);
    expect(r.body.stock.current_stock).toBe(65);

    const after = await cementAnalytics();
    expect(after.waste_qty).toBe(5);
    expect(after.consumption_qty).toBe(30);
  });
});

describe("TC-06 Low-stock alert (FR-13)", () => {
  it("marks the material LOW when the stock falls to 45 with a reorder level of 50", async () => {
    expect((await cementStock()).status).toBe("NORMAL"); // 65 > 50

    const r = await record(cementId, { type: "USAGE", quantity: 20, date: d(10) });
    expect(r.status).toBe(201);
    expect(r.body.stock.current_stock).toBe(45);
    expect(r.body.stock.reorder_status).toBe("LOW");

    const dash = await api.call("GET", `/projects/${projectId}/dashboard`, { token: sup });
    expect(dash.body.low_stock.some((m: Row) => m.material_id === cementId)).toBe(true);
    expect(dash.body.cards.low_stock_count).toBeGreaterThanOrEqual(1);
  });
});

describe("TC-07 Reject invalid quantity (FR-10)", () => {
  it("rejects zero, negative, text, tiny, missing and unknown values and saves nothing", async () => {
    const countBefore = await cementMovementCount();
    const stockBefore = await cementStock();

    const bad: Array<Record<string, unknown>> = [
      { type: "USAGE", quantity: 0, date: d(9) },
      { type: "USAGE", quantity: -5, date: d(9) },
      { type: "USAGE", quantity: "18", date: d(9) },
      { type: "USAGE", quantity: 0.0004, date: d(9) },
      { type: "USAGE", date: d(9) },
      { type: "RECEIPT", quantity: 5 },
      { type: "STOLEN", quantity: 5, date: d(9) },
    ];
    for (const body of bad) {
      const r = await record(cementId, body);
      expect(r.status).toBe(400);
      expect(r.body.error.code).toBe("VALIDATION_ERROR");
    }

    expect(await cementMovementCount()).toBe(countBefore);
    expect(await cementStock()).toEqual(stockBefore);
  });
});

describe("TC-08 Reject negative stock (FR-12)", () => {
  it("rejects a usage larger than the stock and leaves everything unchanged", async () => {
    const countBefore = await cementMovementCount();
    const stockBefore = await cementStock();
    expect(stockBefore.stock).toBe(45);

    const usage = await record(cementId, { type: "USAGE", quantity: 100, date: d(9) });
    expect(usage.status).toBe(409);
    expect(usage.body.error.code).toBe("INSUFFICIENT_STOCK");
    expect(usage.body.error.message).toContain("available: 45");

    // Every subtracting type is checked, not only usage.
    for (const type of ["DAMAGED", "RETURN_TO_SUPPLIER"]) {
      const r = await record(cementId, { type, quantity: 100, date: d(9) });
      expect(r.status).toBe(409);
      expect(r.body.error.code).toBe("INSUFFICIENT_STOCK");
    }

    expect(await cementMovementCount()).toBe(countBefore);
    expect(await cementStock()).toEqual(stockBefore);
  });
});

describe("TC-09 Waste percentage (FR-15, FR-16)", () => {
  it("gives 20% for a usage of 80 and waste of 20 in the range", async () => {
    const m = await api.call("POST", `/projects/${projectId}/materials`, {
      token: sup,
      body: { name: "Waste Check Bricks", unit: "piece", reorderLevel: 10 },
    });
    expect(m.status).toBe(201);
    bricksId = m.body.id;

    expect((await record(bricksId, { type: "RECEIPT", quantity: 500, date: d(8) })).status).toBe(201);
    expect((await record(bricksId, { type: "USAGE", quantity: 80, date: d(6) })).status).toBe(201);
    expect((await record(bricksId, { type: "DAMAGED", quantity: 20, date: d(5) })).status).toBe(201);

    const r = await api.call("GET", `/projects/${projectId}/analytics?from=${d(9)}&to=${d(1)}`, { token: sup });
    expect(r.status).toBe(200);
    expect(r.body.range.days).toBe(9);
    const item = r.body.items.find((i: Row) => i.material_id === bricksId);
    expect(item.consumption_qty).toBe(80);
    expect(item.waste_qty).toBe(20);
    expect(item.waste_pct).toBe(20);
    expect(item.consumption_rate_per_day).toBe(8.89); // 80 / 9 days
  });

  it("shows N/A when nothing was used or damaged in the range", async () => {
    const r = await api.call("GET", `/projects/${projectId}/analytics?from=${d(3)}&to=${d(1)}`, { token: sup });
    const item = r.body.items.find((i: Row) => i.material_id === bricksId);
    expect(item.waste_pct).toBeNull();
    expect(item.consumption_qty).toBe(0);
  });
});

describe("TC-10 Correct a movement (FR-19, FR-21)", () => {
  it("changes a usage from 30 to 25 and recomputes the stock and the summary", async () => {
    const r = await api.call("PUT", `/movements/${usageId}`, { token: sup, body: { quantity: 25 } });
    expect(r.status).toBe(200);
    expect(r.body.movement.quantity).toBe(25);
    expect(r.body.movement.updatedById).toBe(fx.supervisor.id);
    expect(r.body.stock.current_stock).toBe(50);

    const now = await cementStock();
    expect(now.stock).toBe(50);
    expect(now.status).toBe("LOW"); // exactly at the reorder level counts as LOW

    expect((await cementAnalytics()).consumption_qty).toBe(45); // 25 + 20
  });

  it("refuses a correction that would make the stock negative on an earlier day (decision 3A)", async () => {
    const r = await api.call("PUT", `/movements/${receiptId}`, { token: sup, body: { quantity: 20 } });
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("INSUFFICIENT_STOCK");
    expect((await cementStock()).stock).toBe(50);
  });

  it("asks for confirmation before deleting", async () => {
    const r = await api.call("DELETE", `/movements/${usageId}`, { token: sup });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("CONFIRMATION_REQUIRED");
    expect((await cementStock()).stock).toBe(50);
  });
});

describe("TC-11 Role protection (FR-02, NFR-04)", () => {
  it("refuses a Site User every supervisor and admin action without leaking data", async () => {
    const countBefore = await cementMovementCount();
    const attempts: Array<[string, string, unknown?]> = [
      ["GET", "/admin/users"],
      ["POST", "/admin/backup"],
      ["POST", "/projects", { name: "Hack" }],
      ["PUT", `/projects/${projectId}`, { name: "Hack" }],
      ["POST", "/suppliers", { name: "Hack" }],
      ["POST", `/projects/${projectId}/materials`, { name: "Hack", unit: "kg", reorderLevel: 1 }],
      ["PUT", `/materials/${cementId}`, { reorderLevel: 1 }],
      ["PUT", `/movements/${usageId}`, { quantity: 1 }],
      ["DELETE", `/movements/${usageId}?confirm=true`],
      ["GET", `/projects/${projectId}/analytics`],
      ["GET", `/projects/${projectId}/export.csv`],
      ["GET", `/projects/${projectId}/members`],
      ["POST", `/projects/${projectId}/members`, { userId: fx.outsider.id }],
    ];

    for (const [method, url, body] of attempts) {
      const r = await api.call(method, url, body === undefined ? { token: site } : { token: site, body });
      expect(r.status, `${method} ${url}`).toBe(403);
      expect(r.body.error.code).toBe("FORBIDDEN");
      expect(Object.keys(r.body)).toEqual(["error"]);
    }

    expect(await cementMovementCount()).toBe(countBefore);
  });

  it("refuses a Supervisor the administrator actions", async () => {
    for (const [method, url] of [
      ["GET", "/admin/users"],
      ["POST", "/admin/backup"],
    ] as const) {
      const r = await api.call(method, url, { token: sup });
      expect(r.status).toBe(403);
    }
  });

  it("does not reveal projects, materials or movements to people outside the project", async () => {
    const missing = await api.call("GET", "/projects/999999/stock", { token: outsider });
    const hidden = await api.call("GET", `/projects/${projectId}/stock`, { token: outsider });
    expect(hidden.status).toBe(404);
    expect(hidden.body.error.code).toBe("PROJECT_NOT_FOUND");
    expect(hidden.body.error.message).toBe(missing.body.error.message); // same answer as a project that does not exist

    expect((await api.call("GET", `/materials/${cementId}`, { token: outsider })).status).toBe(404);
    expect((await record(cementId, { type: "RECEIPT", quantity: 1, date: d(2) }, outsider)).status).toBe(404);
    expect((await api.call("GET", `/materials/${cementId}/movements`, { token: outsider })).status).toBe(404);
  });

  it("needs a token for everything", async () => {
    const r = await api.call("GET", `/projects/${projectId}/stock`);
    expect(r.status).toBe(401);
  });
});

describe("TC-12 CSV export (FR-18)", () => {
  function lines(text: string): string[] {
    return text.replace(/^\uFEFF/, "").split("\r\n").filter((l) => l !== "");
  }

  it("downloads a valid CSV that matches the type and material filters", async () => {
    const r = await api.call("GET", `/projects/${projectId}/export.csv?report=movements&type=USAGE&materialId=${cementId}`, {
      token: sup,
    });
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("text/csv");
    expect(r.headers.get("content-disposition")).toContain("attachment");
    expect(Array.from(r.bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]); // UTF-8 byte order mark for Excel

    const rows = lines(r.text);
    expect(rows[0]).toBe("Date,Material,Unit,Type,Quantity,Reference,Note,Recorded by,Recorded at");
    expect(rows).toHaveLength(3); // header + the two usage entries
    expect(rows.slice(1).every((l) => l.includes(",USAGE,"))).toBe(true);
  });

  it("applies the date range", async () => {
    const r = await api.call(
      "GET",
      `/projects/${projectId}/export.csv?report=movements&materialId=${cementId}&from=${d(15)}&to=${d(14)}`,
      { token: sup }
    );
    expect(r.status).toBe(200);
    expect(lines(r.text)).toHaveLength(3); // usage on day 15 and damage on day 14
  });

  it("builds the summary report with one row per material", async () => {
    const r = await api.call("GET", `/projects/${projectId}/export.csv?report=summary`, { token: sup });
    expect(r.status).toBe(200);
    const rows = lines(r.text);
    expect(rows[0]).toBe(
      "Material,Unit,Current stock,Reorder level,Reorder status,Consumption in range,Waste in range,Waste %,Consumption per day"
    );
    expect(rows).toHaveLength(3); // header + cement + bricks
  });

  it("protects against spreadsheet formulas typed into a note", async () => {
    const saved = await record(bricksId, { type: "RECEIPT", quantity: 1, date: d(2), note: '=1+1,"quoted"' });
    expect(saved.status).toBe(201);

    const r = await api.call("GET", `/projects/${projectId}/export.csv?report=movements&materialId=${bricksId}`, {
      token: sup,
    });
    const line = lines(r.text).find((l) => l.includes("'=1+1"));
    expect(line).toContain(`"'=1+1,""quoted"""`);
    expect(r.text).not.toMatch(/(^|,)=1\+1/m);
  });

  it("is only for Supervisors and Administrators, rejects bad options and is logged", async () => {
    expect((await api.call("GET", `/projects/${projectId}/export.csv`, { token: site })).status).toBe(403);
    expect((await api.call("GET", `/projects/${projectId}/export.csv?report=foo`, { token: sup })).status).toBe(400);
    expect(
      (await api.call("GET", `/projects/${projectId}/export.csv?from=${d(1)}&to=${d(5)}`, { token: sup })).status
    ).toBe(400);
    expect((await api.call("GET", `/projects/${projectId}/export.csv`)).status).toBe(401);

    expect(await prisma.exportLog.count({ where: { projectId } })).toBeGreaterThan(0);
  });
});

describe("TC-13 Backup (FR-22, NFR-08)", () => {
  it("lets an administrator create a verified, timestamped SQLite backup", async () => {
    const r = await api.call("POST", "/admin/backup", { token: admin });
    expect(r.status).toBe(201);
    expect(r.body.filename).toMatch(/^buildtrack-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.db$/);
    expect(r.body.size_bytes).toBeGreaterThan(0);
    expect(r.body.integrity_check).toBe("ok");

    const file = path.join(process.env["BACKUP_DIR"] ?? "", r.body.filename);
    expect(existsSync(file)).toBe(true);

    // Open the copy on its own: it must hold the same data as the live database.
    const copy = new Database(file, { readonly: true });
    try {
      const movements = copy.prepare("select count(*) as n from Movement").get() as { n: number };
      const users = copy.prepare("select count(*) as n from User").get() as { n: number };
      expect(movements.n).toBe(await prisma.movement.count());
      expect(users.n).toBe(await prisma.user.count());
    } finally {
      copy.close();
    }
  });

  it("is only for administrators", async () => {
    expect((await api.call("POST", "/admin/backup", { token: sup })).status).toBe(403);
    expect((await api.call("POST", "/admin/backup", { token: site })).status).toBe(403);
    expect((await api.call("POST", "/admin/backup")).status).toBe(401);
  });
});