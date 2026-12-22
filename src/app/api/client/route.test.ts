import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  count: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  getPrisma: () => ({
    client: {
      findMany: mocks.findMany,
      count: mocks.count,
    },
  }),
}));

import { GET } from "./route";

describe("OE-PERF-05 Client List API", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.findMany.mockResolvedValue([
      {
        id: "client-1",
        code: "C1001",
        name: "Test Client",
        countryCode: "IN",
      },
    ]);

    mocks.count
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);
  });

  it("returns only required fields for view=list", async () => {
    const req = new Request(
      "http://localhost:3000/api/client?view=list&page=1&pageSize=10"
    );

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(200);

    expect(data.items).toEqual([
      {
        id: "client-1",
        code: "C1001",
        name: "Test Client",
        countryCode: "IN",
      },
    ]);

    expect(data).toMatchObject({
      total: 1,
      active: 1,
      inactive: 0,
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

    expect(data.items[0]).not.toHaveProperty("apiKey");
    expect(data.items[0]).not.toHaveProperty("secretKey");
    expect(data.items[0]).not.toHaveProperty("partnerAuthKey");
  });

  it("applies pagination with stable ordering", async () => {
    const req = new Request(
      "http://localhost:3000/api/client?view=list&page=2&pageSize=10"
    );

    await GET(req);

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

  it("preserves case-insensitive search", async () => {
    const req = new Request(
      "http://localhost:3000/api/client?view=list&q=Test"
    );

    await GET(req);

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            expect.objectContaining({
              OR: expect.arrayContaining([
                {
                  name: {
                    contains: "Test",
                    mode: "insensitive",
                  },
                },
              ]),
            }),
          ]),
        }),
      })
    );
  });

  it("returns an error when Prisma fails", async () => {
    mocks.findMany.mockRejectedValue(
      new Error("Database unavailable")
    );

    const req = new Request(
      "http://localhost:3000/api/client?view=list"
    );

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe("Failed to load clients");
  });
});
