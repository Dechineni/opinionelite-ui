import { beforeEach, describe, expect, it, vi } from "vitest";

// Route contract tests: no database connection is opened.
const mocks = vi.hoisted(() => ({
    project: { findFirst: vi.fn() },
    projectQuota: { aggregate: vi.fn(), count: vi.fn(), findMany: vi.fn(), deleteMany: vi.fn() },
    recalculate: vi.fn(),
    refresh: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ getPrisma: () => mocks }));
vi.mock("@/lib/quotas/recalculateProjectQuotas", () => ({
    recalculateProjectQuotas: mocks.recalculate,
    refreshProjectQuotaStatistics: mocks.refresh,
}));

import { GET, DELETE } from "./route";

const projectId = "project-internal-id";
const context = () => ({ params: Promise.resolve({ projectId: "SR8477" }) });
const get = (query = "") => GET(new Request(`http://localhost/api/projects/SR8477/quotas${query}`), context());
const rows = Array.from({ length: 63 }, (_, i) => ({
    id: `q-${i + 1}`, sortOrder: i + 1, targetCompletes: 1, completes: 0, status: "Open",
}));
const pageRows = rows.slice(0, 10);

beforeEach(() => {
    vi.resetAllMocks();
    mocks.project.findFirst.mockResolvedValue({ id: projectId });
    mocks.recalculate.mockResolvedValue(rows);
    mocks.refresh.mockResolvedValue(undefined);
    mocks.projectQuota.aggregate.mockResolvedValue({ _sum: { targetCompletes: 63, completes: 0 }, _count: { _all: 63 } });
    mocks.projectQuota.count.mockResolvedValue(3);
    mocks.projectQuota.findMany.mockResolvedValue(pageRows);
});

describe("Quotas GET - OE-PERF-01D backend pagination", () => {
    it("preserves the legacy response shape and full recalculation result", async () => {
        const response = await get();
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ items: rows, summary: { totalTargetCompletes: 63, totalCompletes: 0, percentage: 0 } });
        expect(mocks.recalculate).toHaveBeenCalledExactlyOnceWith(projectId);
        expect(mocks.refresh).not.toHaveBeenCalled();
        expect(mocks.projectQuota.aggregate).not.toHaveBeenCalled();
        expect(response.headers.get("cache-control")).toContain("no-store");
    });

    it("refreshes the whole project before reading a bounded first page", async () => {
        const response = await get("?page=1&pageSize=10");
        expect(response.status).toBe(200);
        const data = await response.json();
        expect(data.items).toEqual(pageRows);
        expect(data.pagination).toEqual({ page: 1, pageSize: 10, totalItems: 63, totalPages: 7, totalProjectQuotas: 63 });
        expect(data.summary.totalTargetCompletes).toBe(63);
        expect(mocks.refresh).toHaveBeenCalledExactlyOnceWith(projectId);
        expect(mocks.recalculate).not.toHaveBeenCalled();
        expect(mocks.projectQuota.aggregate).toHaveBeenCalledExactlyOnceWith({ where: { projectId }, _sum: { targetCompletes: true, completes: true }, _count: { _all: true } });
        expect(mocks.refresh.mock.invocationCallOrder[0]).toBeLessThan(mocks.projectQuota.aggregate.mock.invocationCallOrder[0]);
        expect(mocks.projectQuota.count).not.toHaveBeenCalled();
        expect(mocks.projectQuota.findMany).toHaveBeenCalledExactlyOnceWith({ where: { projectId }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], skip: 0, take: 10 });
        expect(response.headers.get("cache-control")).toContain("no-store");
    });

    it("supports page size 25 and requests the second page at the database", async () => {
        mocks.projectQuota.findMany.mockResolvedValue(rows.slice(25, 50));
        const response = await get("?page=2&pageSize=25");
        const data = await response.json();
        expect(data.items).toHaveLength(25);
        expect(data.pagination).toMatchObject({ page: 2, pageSize: 25, totalPages: 3 });
        expect(mocks.projectQuota.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 25, take: 25 }));
    });

    it("clamps out-of-range pages to the last page", async () => {
        mocks.projectQuota.findMany.mockResolvedValue(rows.slice(50));
        const data = await (await get("?page=999&pageSize=50")).json();
        expect(data.items).toHaveLength(13);
        expect(data.pagination).toMatchObject({ page: 2, pageSize: 50, totalPages: 2 });
        expect(mocks.projectQuota.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 50, take: 50 }));
    });

    it("combines case-insensitive search and status without filtering the summary", async () => {
        mocks.projectQuota.aggregate.mockResolvedValue({ _sum: { targetCompletes: 15, completes: 10 }, _count: { _all: 4 } });
        mocks.projectQuota.count.mockResolvedValue(1);
        mocks.projectQuota.findMany.mockResolvedValue([rows[0]]);
        const data = await (await get("?search=%20Male%20&status=Close")).json();
        const where = { projectId, status: "Close", quotaName: { contains: "Male", mode: "insensitive" } };
        expect(mocks.projectQuota.count).toHaveBeenCalledExactlyOnceWith({ where });
        expect(mocks.projectQuota.findMany).toHaveBeenCalledWith(expect.objectContaining({ where, skip: 0, take: 10 }));
        expect(mocks.projectQuota.aggregate).toHaveBeenCalledWith(expect.objectContaining({ where: { projectId } }));
        expect(data.pagination).toEqual({ page: 1, pageSize: 10, totalItems: 1, totalPages: 1, totalProjectQuotas: 4 });
        expect(data.summary).toEqual({ totalTargetCompletes: 15, totalCompletes: 10, percentage: 66.67 });
    });

    it("escapes LIKE wildcard characters for literal text search", async () => {
        const text = "50%_\\";
        await get(`?search=${encodeURIComponent(text)}`);
        expect(mocks.projectQuota.count).toHaveBeenCalledWith({ where: { projectId, quotaName: { contains: "50\\%\\_\\\\", mode: "insensitive" } } });
    });

    it("returns zero filtered results without reading a page and keeps project totals", async () => {
        mocks.projectQuota.count.mockResolvedValue(0);
        const data = await (await get("?page=4&status=Close")).json();
        expect(data.items).toEqual([]);
        expect(data.pagination).toEqual({ page: 1, pageSize: 10, totalItems: 0, totalPages: 0, totalProjectQuotas: 63 });
        expect(data.summary.totalTargetCompletes).toBe(63);
        expect(mocks.projectQuota.findMany).not.toHaveBeenCalled();
    });

    it("handles an existing project with no quotas", async () => {
        mocks.projectQuota.aggregate.mockResolvedValue({ _sum: { targetCompletes: null, completes: null }, _count: { _all: 0 } });
        const data = await (await get("?page=1")).json();
        expect(data.items).toEqual([]);
        expect(data.summary).toEqual({ totalTargetCompletes: 0, totalCompletes: 0, percentage: 0 });
        expect(data.pagination).toEqual({ page: 1, pageSize: 10, totalItems: 0, totalPages: 0, totalProjectQuotas: 0 });
        expect(mocks.projectQuota.findMany).not.toHaveBeenCalled();
    });

    it("preserves unknown project behavior for legacy and paginated calls", async () => {
        mocks.project.findFirst.mockResolvedValue(null);
        const legacy = await get();
        const paginated = await get("?page=2");
        expect(legacy.status).toBe(200);
        expect(await legacy.json()).toEqual({ items: [], summary: { totalTargetCompletes: 0, totalCompletes: 0, percentage: 0 } });
        expect(paginated.status).toBe(200);
        expect((await paginated.json()).pagination).toEqual({ page: 1, pageSize: 10, totalItems: 0, totalPages: 0, totalProjectQuotas: 0 });
        expect(mocks.refresh).not.toHaveBeenCalled();
        expect(mocks.recalculate).not.toHaveBeenCalled();
    });

    it.each(["?page=0", "?page=1.5", "?pageSize=100", "?status=Closed", "?page=1&page=2", `?search=${"a".repeat(201)}`])("rejects invalid query %s before recalculation", async (query) => {
        const response = await get(query);
        expect(response.status).toBe(400);
        expect(mocks.project.findFirst).not.toHaveBeenCalled();
        expect(mocks.refresh).not.toHaveBeenCalled();
        expect(mocks.recalculate).not.toHaveBeenCalled();
    });

    it("returns the existing error format when recalculation fails", async () => {
        mocks.refresh.mockRejectedValue(new Error("QA refresh failure"));
        const response = await get("?page=1");
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ error: "Failed to load quotas", details: "QA refresh failure" });
        expect(mocks.projectQuota.aggregate).not.toHaveBeenCalled();
    });

    it("preserves project-scoped deletion including UUID identifiers", async () => {
        const ids = ["cbc0547e-78be-441c-9583-8ba79f89da67"];
        mocks.projectQuota.deleteMany.mockResolvedValue({ count: 1 });
        const response = await DELETE(new Request("http://localhost/api/projects/SR8477/quotas", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ quotaIds: ids }) }), context());
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ success: true, deletedCount: 1 });
        expect(mocks.projectQuota.deleteMany).toHaveBeenCalledExactlyOnceWith({ where: { projectId, id: { in: ids } } });
    });
});
