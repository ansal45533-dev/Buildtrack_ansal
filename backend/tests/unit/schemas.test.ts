import { describe, expect, it } from "vitest";
import { createMovementSchema, updateMovementSchema } from "../../src/schemas/movement.schema.js";
import { createUserSchema } from "../../src/schemas/user.schema.js";

const movement = { type: "USAGE", quantity: 18, date: "2026-09-21" };

describe("movement validation (FR-10)", () => {
  it("accepts a valid movement and turns the date into a Date", () => {
    const r = createMovementSchema.safeParse({ ...movement, note: "Ground floor" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.quantity).toBe(18);
      expect(r.data.date).toBeInstanceOf(Date);
    }
  });

  it("rejects zero, negative, tiny, huge, text and missing quantities", () => {
    for (const quantity of [0, -5, 0.0004, 1_000_001, "18", null]) {
      expect(createMovementSchema.safeParse({ ...movement, quantity }).success).toBe(false);
    }
    expect(createMovementSchema.safeParse({ type: "USAGE", date: "2026-09-21" }).success).toBe(false);
  });

  it("rejects unknown types and bad dates", () => {
    expect(createMovementSchema.safeParse({ ...movement, type: "STOLEN" }).success).toBe(false);
    expect(createMovementSchema.safeParse({ ...movement, date: "2026-13-45" }).success).toBe(false);
    expect(createMovementSchema.safeParse({ ...movement, date: "tomorrow" }).success).toBe(false);
    expect(createMovementSchema.safeParse({ type: "USAGE", quantity: 5 }).success).toBe(false);
  });

  it("refuses keys the client must never set (NFR-05)", () => {
    expect(createMovementSchema.safeParse({ ...movement, currentStock: 999 }).success).toBe(false);
    expect(createMovementSchema.safeParse({ ...movement, createdById: 1 }).success).toBe(false);
  });

  it("limits the length of the note", () => {
    expect(createMovementSchema.safeParse({ ...movement, note: "x".repeat(201) }).success).toBe(false);
  });
});

describe("movement correction validation (FR-19)", () => {
  it("needs at least one allowed field", () => {
    expect(updateMovementSchema.safeParse({}).success).toBe(false);
    expect(updateMovementSchema.safeParse({ quantity: 5 }).success).toBe(true);
    expect(updateMovementSchema.safeParse({ note: null }).success).toBe(true);
  });

  it("never lets the unit or material change", () => {
    expect(updateMovementSchema.safeParse({ unit: "kg" }).success).toBe(false);
    expect(updateMovementSchema.safeParse({ materialId: 2 }).success).toBe(false);
  });
});

describe("user validation", () => {
  const user = { name: "Ravi", email: "Ravi@BuildTrack.test", password: "Valid@Pass123", role: "SITE_USER" };

  it("accepts a valid user and lowercases the email", () => {
    const r = createUserSchema.safeParse(user);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe("ravi@buildtrack.test");
  });

  it("rejects weak passwords", () => {
    for (const password of ["short1", "onlyletterspassword", "12345678901234"]) {
      expect(createUserSchema.safeParse({ ...user, password }).success).toBe(false);
    }
  });

  it("limits the password to 72 bytes, not 72 characters", () => {
    expect(createUserSchema.safeParse({ ...user, password: "a".repeat(71) + "1" }).success).toBe(true);
    expect(createUserSchema.safeParse({ ...user, password: "a".repeat(72) + "1" }).success).toBe(false);
    // 42 characters, but 82 bytes
    expect(createUserSchema.safeParse({ ...user, password: "\u00e9".repeat(40) + "a1" }).success).toBe(false);
  });

  it("rejects unknown roles and extra keys", () => {
    expect(createUserSchema.safeParse({ ...user, role: "OWNER" }).success).toBe(false);
    expect(createUserSchema.safeParse({ ...user, id: 99 }).success).toBe(false);
  });
});