import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import {
  EMAILS,
  PASSWORDS,
  daysAgo as d,
  resetDatabase,
  startApi,
  type Fixtures,
  type TestApi,
} from "./helpers.js";

// NFR-02 and SRS Table 9: normal requests answer within 2 seconds, and a movement save
// with its stock check within 1 second, with thousands of movement rows in the database.
const READ_LIMIT_MS = 2000;
const WRITE_LIMIT_MS = 1000;
const BIG_LEDGER = 2000; // movements on one material
const OTHER_LEDGER = 300; // movements on each of the other nine materials

interface SeedRow {
  materialId: number;
  type: "RECEIPT" | "USAGE" | "DAMAGED";
  quantity: number;
  date: Date;
  createdById: number;
}

let api: TestApi;
let fx: Fixtures;
let sup = "";
let projectId = 0;
let bigMaterial = 0;
let total = 0;

const day = (n: number) => new Date(`${d(n)}T00:00:00.000Z`);

beforeAll(async () => {
  fx = await resetDatabase();
  api = await startApi();
  sup = await api.login(EMAILS.supervisor, PASSWORDS.supervisor);
  projectId = fx.project.id;

  const rows: SeedRow[] = [];
  for (let i = 0; i < 10; i++) {
    const material = await prisma.material.create({
      data: { projectId, name: `Perf Material ${i + 1}`, unit: "kg", reorderLevel: 100 },
    });
    if (i === 0) bigMaterial = material.id;

    const count = i === 0 ? BIG_LEDGER : OTHER_LEDGER;
    // One huge receipt long ago, then many small usage and damage entries,
    // so the stock stays positive and the history stays valid.
    rows.push({ materialId: material.id, type: "RECEIPT", quantity: 1_000_000, date: day(400), createdById: fx.supervisor.id });
    for (let k = 1; k < count; k++) {
      rows.push({
        materialId: material.id,
        type: k % 10 === 0 ? "DAMAGED" : "USAGE",
        quantity: 1 + (k % 5),
        date: day(399 - (k % 390)),
        createdById: fx.supervisor.id,
      });
    }
  }
  total = rows.length;

  // Insert in small chunks to stay far below SQLite's limit on query variables.
  for (let start = 0; start < rows.length; start += 500) {
    await prisma.movement.createMany({ data: rows.slice(start, start + 500) });
  }
}, 120_000);

afterAll(async () => {
  await api.close();
  await prisma.$disconnect();
});

async function timedGet(url: string) {
  const start = performance.now();
  const reply = await api.call("GET", url, { token: sup });
  return { reply, ms: Math.round(performance.now() - start) };
}

describe("Performance with thousands of movements (NFR-02, SRS Table 9)", () => {
  it("answers the read endpoints within 2 seconds", async () => {
    const count = await api.call("GET", `/projects/${projectId}/dashboard`, { token: sup });
    expect(count.body.cards.total_movements).toBe(total);

    const checks: Array<[string, string]> = [
      ["stock list", `/projects/${projectId}/stock`],
      ["dashboard", `/projects/${projectId}/dashboard`],
      ["analytics for a date range", `/projects/${projectId}/analytics?from=${d(100)}&to=${d(1)}`],
      ["material detail", `/materials/${bigMaterial}`],
      ["movement history page", `/materials/${bigMaterial}/movements?limit=50`],
      ["CSV export of every movement", `/projects/${projectId}/export.csv`],
    ];
    for (const [name, url] of checks) {
      const { reply, ms } = await timedGet(url);
      console.info(`[perf] ${name}: ${ms} ms`);
      expect(reply.status, name).toBe(200);
      expect(ms, `${name} took ${ms} ms`).toBeLessThan(READ_LIMIT_MS);
    }
  });

  it("saves a movement within 1 second, including the full history check", async () => {
    const start = performance.now();
    const r = await api.call("POST", `/materials/${bigMaterial}/movements`, {
      token: sup,
      body: { type: "USAGE", quantity: 1, date: d(5) },
    });
    const ms = Math.round(performance.now() - start);
    console.info(`[perf] record a movement on a ${BIG_LEDGER}-entry ledger: ${ms} ms`);
    expect(r.status).toBe(201);
    expect(ms).toBeLessThan(WRITE_LIMIT_MS);
  });
});