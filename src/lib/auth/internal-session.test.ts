
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  create: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  getPrisma: () => ({ internalSession: db }),
}));

import {
  createInternalSession,
  validateInternalSession,
  revokeInternalSession,
  INTERNAL_SESSION_TTL_SECONDS,
} from "./internal-session";

beforeEach(() => vi.resetAllMocks());

const validToken = "a".repeat(64);

const record = (overrides: Record<string, unknown> = {}) => ({
  id: "s1",
  email: "admin@example.invalid",
  name: "Admin Demo",
  role: "admin",
  expiresAt: new Date(Date.now() + 20_000),
  revokedAt: null,
  ...overrides,
});

describe("verified internal sessions", () => {
  it("rejects missing and malformed tokens without database access", async () => {
    expect(await validateInternalSession(null)).toBeNull();
    expect(await validateInternalSession("fake")).toBeNull();

    expect(db.findUnique).not.toHaveBeenCalled();
  });

  it("rejects unrecognized, revoked and expired tokens", async () => {
    db.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(record({ revokedAt: new Date() }))
      .mockResolvedValueOnce(
        record({ expiresAt: new Date(Date.now() - 1000) })
      );

    expect(await validateInternalSession(validToken)).toBeNull();
    expect(await validateInternalSession(validToken)).toBeNull();
    expect(await validateInternalSession(validToken)).toBeNull();
  });

  it("returns a trusted role only for an active session", async () => {
    db.findUnique.mockResolvedValue(record({ role: "manager" }));

    expect(
      (await validateInternalSession(validToken))?.role
    ).toBe("manager");
  });

  it("rejects a session with an unrecognized role", async () => {
    db.findUnique.mockResolvedValue(record({ role: "superadmin" }));

    expect(await validateInternalSession(validToken)).toBeNull();
  });

  it("persists only the hash and returns a cryptographically random 64-character token", async () => {
    db.create.mockResolvedValue(record());

    const token = await createInternalSession({
      email: "ADMIN@EXAMPLE.INVALID",
      name: "Admin",
      role: "admin",
    });

    expect(token).toMatch(/^[a-f0-9]{64}$/);

    const data = db.create.mock.calls[0][0].data;

    expect(data.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(data.tokenHash).not.toBe(token);
    expect(data.email).toBe("admin@example.invalid");

    expect(data.expiresAt.getTime()).toBeGreaterThan(
      Date.now() + (INTERNAL_SESSION_TTL_SECONDS - 5) * 1000
    );
  });

  it("revokes an active session using its unique token hash", async () => {
    db.update.mockResolvedValue({ id: "s1" });

    await revokeInternalSession(validToken);

    expect(db.update).toHaveBeenCalledOnce();

    const args = db.update.mock.calls[0][0];

    expect(args.where.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(args.where.tokenHash).not.toBe(validToken);
    expect(args.where.revokedAt).toBeNull();

    expect(args.data.revokedAt).toBeInstanceOf(Date);
    expect(args.select).toEqual({ id: true });
  });

  it("does not access the database for missing or malformed logout tokens", async () => {
    await revokeInternalSession(null);
    await revokeInternalSession(undefined);
    await revokeInternalSession("");
    await revokeInternalSession("invalid-token");

    expect(db.update).not.toHaveBeenCalled();
  });

  it("treats an already-revoked or nonexistent session as harmless", async () => {
    db.update.mockRejectedValueOnce({ code: "P2025" });

    await expect(
      revokeInternalSession(validToken)
    ).resolves.toBeUndefined();

    expect(db.update).toHaveBeenCalledOnce();
  });

  it("propagates genuine database failures during revocation", async () => {
    db.update.mockRejectedValueOnce(
      new Error("Database temporarily unavailable")
    );

    await expect(
      revokeInternalSession(validToken)
    ).rejects.toThrow("Database temporarily unavailable");

    expect(db.update).toHaveBeenCalledOnce();
  });
});
