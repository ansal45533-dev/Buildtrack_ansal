import bcrypt from "bcryptjs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

export const EMAILS = {
  admin: "admin@test.local",
  supervisor: "supervisor@test.local",
  site: "site@test.local",
  outsider: "outsider@test.local",
} as const;

// Fake passwords that exist only inside the test database.
export const PASSWORDS = {
  admin: "Admin@Test123",
  supervisor: "Super@Test123",
  site: "Site@Test123",
  outsider: "Other@Test123",
} as const;

// A loose JSON object: each test checks only the fields it cares about.
export type Row = Record<string, any>;

export interface Reply {
  status: number;
  body: any;
  text: string;
  bytes: Uint8Array;
  headers: Headers;
}

export interface CallOptions {
  token?: string;
  body?: unknown;
  rawBody?: string;
}

export interface TestApi {
  call: (method: string, path: string, options?: CallOptions) => Promise<Reply>;
  login: (email: string, password: string) => Promise<string>;
  close: () => Promise<void>;
}

// The safety lock: tests may only ever touch the test database.
export function assertTestDatabase(): void {
  const url = process.env["DATABASE_URL"] ?? "";
  if (url !== "file:./test.db") {
    throw new Error(`Refusing to run: DATABASE_URL is "${url}", tests may only use file:./test.db`);
  }
}

// Wipes the test database and creates four users and one project with two members.
export async function resetDatabase() {
  assertTestDatabase();

  await prisma.movement.deleteMany();
  await prisma.exportLog.deleteMany();
  await prisma.material.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.project.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.user.deleteMany();

  // A low bcrypt cost keeps the tests fast; production uses cost 10.
  const hash = (plain: string) => bcrypt.hash(plain, 4);

  const admin = await prisma.user.create({
    data: { email: EMAILS.admin, name: "Test Admin", passwordHash: await hash(PASSWORDS.admin), role: "ADMIN" },
  });
  const supervisor = await prisma.user.create({
    data: {
      email: EMAILS.supervisor,
      name: "Test Supervisor",
      passwordHash: await hash(PASSWORDS.supervisor),
      role: "SUPERVISOR",
    },
  });
  const site = await prisma.user.create({
    data: { email: EMAILS.site, name: "Test Site User", passwordHash: await hash(PASSWORDS.site), role: "SITE_USER" },
  });
  const outsider = await prisma.user.create({
    data: {
      email: EMAILS.outsider,
      name: "Test Outsider",
      passwordHash: await hash(PASSWORDS.outsider),
      role: "SITE_USER",
    },
  });

  const project = await prisma.project.create({
    data: {
      name: "Fixture Project",
      location: "Test Lane",
      createdById: supervisor.id,
      members: { create: [{ userId: supervisor.id }, { userId: site.id }] },
    },
  });

  return { admin, supervisor, site, outsider, project };
}

export type Fixtures = Awaited<ReturnType<typeof resetDatabase>>;

// Starts the real Express app on a free port and gives back a small HTTP client.
export async function startApi(): Promise<TestApi> {
  const server = await new Promise<Server>((resolve, reject) => {
    const s = app.listen(0, "127.0.0.1");
    s.once("listening", () => resolve(s));
    s.once("error", reject);
  });
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  const call: TestApi["call"] = async (method, path, options = {}) => {
    const headers: Record<string, string> = {};
    if (options.token) headers["Authorization"] = `Bearer ${options.token}`;

    let body: string | null = null;
    if (options.rawBody !== undefined) {
      headers["Content-Type"] = "application/json";
      body = options.rawBody;
    } else if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.body);
    }

    const res = await fetch(`${baseUrl}${path}`, { method, headers, body });
    const bytes = new Uint8Array(await res.arrayBuffer());
    // ignoreBOM keeps the byte order mark, so the CSV test can see it.
    const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    return { status: res.status, body: parsed, text, bytes, headers: res.headers };
  };

  const login: TestApi["login"] = async (email, password) => {
    const r = await call("POST", "/auth/login", { body: { email, password } });
    if (r.status !== 200) throw new Error(`Login failed for ${email}: ${r.status} ${r.text}`);
    return r.body.token as string;
  };

  const close = () =>
    new Promise<void>((resolve, reject) => {
      server.closeAllConnections();
      server.close((err) => (err ? reject(err) : resolve()));
    });

  return { call, login, close };
}

// A calendar day in the past as YYYY-MM-DD (UTC), so tests never depend on a fixed date.
export function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
}