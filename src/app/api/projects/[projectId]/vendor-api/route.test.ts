import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  project: { findFirst: vi.fn(), update: vi.fn() },
}));
const security = vi.hoisted(() => ({
  authenticatedUser: vi.fn(), isSameOriginRequest: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ getPrisma: () => db }));
vi.mock("@/lib/auth/request", () => security);
vi.mock("@/lib/supplier-url", () => ({ buildSupplierUrl: vi.fn() }));
vi.mock("@/lib/vendor-api/events", () => ({ regularFeedVendorIds: vi.fn(), notifyVendors: vi.fn() }));
vi.mock("@/lib/vendor-api/cpi", () => ({ loadVendorCpiSettings: vi.fn(), vendorCpi: vi.fn() }));

import { GET, POST, PUT } from "./route";

const ctx = { params: Promise.resolve({ projectId: "SR001" }) };
const url = "https://opinion-elite.com/api/projects/SR001/vendor-api";
const actor = { id: "session-1", email: "admin@example.invalid", name: "Admin", role: "admin", expiresAt: new Date(Date.now() + 60000) };
const write = (method: "POST" | "PUT") => new Request(url, {
  method, headers: { origin: "https://opinion-elite.com", "content-type": "application/json" },
  body: JSON.stringify(method === "POST" ? { enabled: true } : { vendorCpiOverride: 1.5 }),
});

beforeEach(() => {
  vi.clearAllMocks();
  security.authenticatedUser.mockResolvedValue(actor);
  security.isSameOriginRequest.mockReturnValue(true);
  db.project.findFirst.mockResolvedValue(null);
});

describe("project-level Vendor API access", () => {
  it("denies unauthenticated project information reads", async () => {
    security.authenticatedUser.mockResolvedValueOnce(null);
    expect((await GET(new Request(url), ctx)).status).toBe(401);
    expect(db.project.findFirst).not.toHaveBeenCalled();
  });
  it("allows verified analyst reads to reach ordinary project validation", async () => {
    security.authenticatedUser.mockResolvedValueOnce({ ...actor, role: "manager" });
    expect((await GET(new Request(url), ctx)).status).toBe(404);
    expect(db.project.findFirst).toHaveBeenCalledOnce();
  });
  for (const method of ["POST", "PUT"] as const) {
    const handler = method === "POST" ? POST : PUT;
    it(`${method} rejects unauthenticated requests before database calls`, async () => {
      security.authenticatedUser.mockResolvedValueOnce(null);
      expect((await handler(write(method), ctx)).status).toBe(401);
      expect(db.project.findFirst).not.toHaveBeenCalled();
    });
    it(`${method} rejects manager role before database calls`, async () => {
      security.authenticatedUser.mockResolvedValueOnce({ ...actor, role: "manager" });
      expect((await handler(write(method), ctx)).status).toBe(403);
      expect(db.project.findFirst).not.toHaveBeenCalled();
    });
    it(`${method} rejects cross-origin administrative writes`, async () => {
      security.isSameOriginRequest.mockReturnValueOnce(false);
      expect((await handler(write(method), ctx)).status).toBe(403);
      expect(db.project.findFirst).not.toHaveBeenCalled();
    });
    it(`${method} allows administrator to reach ordinary project validation`, async () => {
      expect((await handler(write(method), ctx)).status).toBe(404);
      expect(db.project.findFirst).toHaveBeenCalledOnce();
    });
  }
});
