import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  count: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  getPrisma: () => ({
    supplier: {
      findMany: mocks.findMany,
      count: mocks.count,
    },
  }),
}));

import { GET } from "./route";

describe("OE-PERF-05 Supplier List API", () => {
  const supplier = {
    id: "supplier-1",
    code: "S1007",
    name: "Test Supplier",
    countryCode: "IN",
  };

  const request = (query = "") =>
    new Request(`http://localhost:3000/api/supplier?${query}`);

  beforeEach(() => {
    vi.resetAllMocks();

    mocks.findMany.mockResolvedValue([supplier]);
    mocks.count.mockResolvedValue(1);
  });

  it("returns only required fields for view=list", async () => {
    const response = await GET(
      request("view=list&page=1&pageSize=10")
    );

    const data = await response.json();

    expect(response.status).toBe(200);

    expect(data).toEqual({
      items: [supplier],
      total: 1,
    });

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: {
          id: true,
          code: true,
          name: true,
          countryCode: true,
        },
      })
    );
  });

  it("excludes unnecessary supplier configuration fields", async () => {
    const response = await GET(request("view=list"));
    const data = await response.json();

    const select = mocks.findMany.mock.calls[0][0].select;

    expect(Object.keys(select).sort()).toEqual([
      "code",
      "countryCode",
      "id",
      "name",
    ]);

    expect(select).not.toHaveProperty("completeUrl");
    expect(select).not.toHaveProperty("terminateUrl");
    expect(select).not.toHaveProperty("overQuotaUrl");
    expect(select).not.toHaveProperty("qualityTermUrl");
    expect(select).not.toHaveProperty("surveyCloseUrl");

    expect(data.items[0]).not.toHaveProperty("completeUrl");
    expect(data.items[0]).not.toHaveProperty("terminateUrl");
    expect(data.items[0]).not.toHaveProperty("overQuotaUrl");
  });

  it("applies pagination with stable ordering", async () => {
    await GET(request("view=list&page=2&pageSize=10"));

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
      })
    );
  });

  it("caps pageSize at 100", async () => {
    await GET(request("view=list&page=1&pageSize=1000"));

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 100,
      })
    );
  });

  it("preserves case-insensitive supplier search", async () => {
    await GET(request("view=list&q=Drako"));

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            {
              name: {
                contains: "Drako",
                mode: "insensitive",
              },
            },
          ]),
        }),
      })
    );
  });

  it("preserves country filtering", async () => {
    await GET(request("view=list&country=IN"));

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          countryCode: "IN",
        }),
      })
    );
  });

  it("preserves API-enabled supplier filtering", async () => {
    await GET(request("view=list&api=1"));

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          api: true,
        }),
      })
    );
  });

  it("preserves API-disabled supplier filtering", async () => {
    await GET(request("view=list&api=0"));

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          api: false,
        }),
      })
    );
  });

  it("preserves the existing full-list response contract", async () => {
    const fullSupplier = {
      ...supplier,
      email: "supplier@example.test",
      completeUrl: "https://example.test/complete",
      terminateUrl: "https://example.test/terminate",
    };

    mocks.findMany.mockResolvedValue([fullSupplier]);

    const response = await GET(
      request("page=1&pageSize=10")
    );

    const data = await response.json();

    expect(response.status).toBe(200);

    expect(data).toEqual({
      items: [fullSupplier],
      total: 1,
    });

    const query = mocks.findMany.mock.calls[0][0];

    expect(query.select).toBeUndefined();
    expect(query.orderBy).toEqual({
      createdAt: "desc",
    });
  });

  it("returns empty results correctly", async () => {
    mocks.findMany.mockResolvedValue([]);
    mocks.count.mockResolvedValue(0);

    const response = await GET(
      request("view=list&q=NOTFOUND")
    );

    const data = await response.json();

    expect(response.status).toBe(200);

    expect(data).toEqual({
      items: [],
      total: 0,
    });
  });

  it("returns HTTP 500 when Prisma fails", async () => {
    mocks.findMany.mockRejectedValue(
      new Error("Database unavailable")
    );

    const response = await GET(
      request("view=list")
    );

    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe("Failed to load suppliers");
  });
});
