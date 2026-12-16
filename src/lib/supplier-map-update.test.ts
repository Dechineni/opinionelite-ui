import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PUT } from "@/app/api/projects/[projectId]/supplier-maps/[mapId]/route";

const mockPrisma = {
  project: { findFirst: vi.fn(), findUnique: vi.fn() },
  supplier: { findUnique: vi.fn() },
  projectSupplierMap: { findFirst: vi.fn(), update: vi.fn() },
};
vi.mock("@/lib/prisma", () => ({ getPrisma: () => mockPrisma }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_PUBLIC_BASE_URL", "https://test.example.com/");
  mockPrisma.project.findFirst.mockResolvedValue({ id: "P1" });
  mockPrisma.supplier.findUnique.mockResolvedValue({ code: "S1" });
  mockPrisma.projectSupplierMap.findFirst.mockResolvedValue({ id: "M1", supplierId: "SUP1", projectId: "P1" });
  mockPrisma.projectSupplierMap.update.mockResolvedValue({ id: "M1" });
});
afterEach(() => vi.unstubAllEnvs());

const context = { params: Promise.resolve({ projectId: "SR1", mapId: "M1" }) };
const request = () => new Request("https://test.example.com/api/projects/SR1/supplier-maps/M1", {
  method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ supplierQuota: 42 }),
});

describe("supplier mapping URL regeneration", () => {
  it.each([
    ["Adhocs", ""], ["Recontact", "&recid=[recid]"], [null, ""],
  ])("preserves project type %s during quota edit", async (projectType, suffix) => {
    mockPrisma.project.findUnique.mockResolvedValue({ code: "SR1", projectType });
    const res = await PUT(request(), context);
    expect(res.status).toBe(200);
    expect(mockPrisma.project.findUnique).toHaveBeenCalledWith({ where: { id: "P1" }, select: { code: true, projectType: true } });
    expect(mockPrisma.projectSupplierMap.update).toHaveBeenCalledWith({
      where: { id: "M1" },
      data: { quota: 42, supplierUrl: `https://test.example.com/Survey?projectId=SR1&supplierId=S1&id=[identifier]${suffix}` },
    });
  });
  it("ignores extra form fields without changing mapping ownership or the generated URL", async () => {
    mockPrisma.project.findUnique.mockResolvedValue({ code: "SR1", projectType: "Recontact" });
    const req = new Request("https://test.example.com/api/projects/SR1/supplier-maps/M1", {
      method: "PUT", headers: { "content-type": "application/json" },
      body: JSON.stringify({ supplierQuota: 42, supplierId: "OTHER", projectId: "OTHER", id: "OTHER", testLink: "https://other.example.com/test", supplierUrl: "https://other.example.com/" }),
    });
    const res = await PUT(req, context);
    expect(res.status).toBe(200);
    expect(mockPrisma.projectSupplierMap.update).toHaveBeenCalledWith({
      where: { id: "M1" },
      data: { quota: 42, supplierUrl: "https://test.example.com/Survey?projectId=SR1&supplierId=S1&id=[identifier]&recid=[recid]" },
    });
  });
  it("does not modify a mapping outside the project", async () => {
    mockPrisma.projectSupplierMap.findFirst.mockResolvedValue(null);
    expect((await PUT(request(), context)).status).toBe(404);
    expect(mockPrisma.projectSupplierMap.update).not.toHaveBeenCalled();
  });
});
