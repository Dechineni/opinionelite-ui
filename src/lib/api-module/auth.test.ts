import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticatedUser: vi.fn(), sha256Hex: vi.fn(async (v: string) => `hash:${v}`),
  findUnique: vi.fn(),
}));
vi.mock("@/lib/auth/request", () => ({ authenticatedUser: mocks.authenticatedUser }));
vi.mock("@/lib/vendor-api/keys", () => ({ sha256Hex: mocks.sha256Hex }));
vi.mock("@/lib/prisma", () => ({ getPrisma: () => ({ apiSetting: { findUnique: mocks.findUnique } }) }));

import { canUseApiModule, hasSyncSecret, isLoggedIn } from "./auth";

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.API_SYNC_SECRET;
  mocks.authenticatedUser.mockResolvedValue(null);
  mocks.findUnique.mockResolvedValue(null);
});
const req = (secret?: string) => new Request("https://opinion-elite.com/api/api-module/recon", {
  headers: secret ? { "x-sync-secret": secret } : {},
});

describe("API module authorization", () => {
  it("rejects arbitrary sessions", async () => {
    expect(await isLoggedIn(req())).toBe(false);
    expect(await canUseApiModule(req())).toBe(false);
  });
  it("accepts verified internal sessions", async () => {
    mocks.authenticatedUser.mockResolvedValue({ role: "manager" });
    expect(await canUseApiModule(req())).toBe(true);
  });
  it("does not treat a sync secret as a general administrator session", async () => {
    process.env.API_SYNC_SECRET = "long-allowed-scheduler-secret";
    expect(await hasSyncSecret(req("long-allowed-scheduler-secret"))).toBe(true);
    expect(await canUseApiModule(req("long-allowed-scheduler-secret"))).toBe(false);
  });
  it("rejects incorrect scheduler secrets", async () => {
    process.env.API_SYNC_SECRET = "long-allowed-scheduler-secret";
    expect(await hasSyncSecret(req("wrong-other-sync-secret"))).toBe(false);
  });
});
