import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
    $executeRaw: vi.fn(),
    project: { findFirst: vi.fn() },
    prescreenQuestion: { findFirst: vi.fn() },
    projectQuota: {
        findMany: vi.fn(), aggregate: vi.fn(), createMany: vi.fn(),
        findFirst: vi.fn(), create: vi.fn(),
    },
}));
vi.mock("@/lib/prisma", () => ({ getPrisma: () => db }));
const native = vi.hoisted(() => ({ connect: vi.fn(), sql: vi.fn(), transaction: vi.fn() }));
vi.mock("@neondatabase/serverless", () => ({ neon: native.connect }));

type BoundQuery = { parts: string[]; values: unknown[] };
const transactionQueries = () => native.transaction.mock.calls[0][0] as BoundQuery[];
const statement = (query: BoundQuery) => query.parts.join("?").replace(/\s+/g, " ");
const insertRows = () => JSON.parse(transactionQueries()[1].values[3] as string) as {
    id: string; quotaName: string; position: number;
}[];

import { POST } from "./route";

const PROJECT = "project-1";
const QUESTION = "question-1";
const TITLE = "Question title";
const option = (label: string, enabled = true) => ({ label, enabled });
const question = (options: ReturnType<typeof option>[]) => ({
    id: QUESTION, projectId: PROJECT, title: TITLE, options,
});
const sync = (body: unknown = { prescreenQuestionId: QUESTION }, projectId = "SR0022") => POST(
    new Request("http://localhost/api/projects/SR0022/quotas/sync", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ projectId }) },
);

beforeEach(() => {
    vi.resetAllMocks();
    db.project.findFirst.mockResolvedValue({ id: PROJECT });
    db.prescreenQuestion.findFirst.mockResolvedValue(question([option("Male")]));
    db.projectQuota.findMany.mockResolvedValue([]);
    vi.stubEnv("DATABASE_URL", "postgresql://qa:placeholder@localhost/qa");
    native.sql.mockImplementation((parts: TemplateStringsArray, ...values: unknown[]) => ({
        parts: [...parts], values,
    }));
    native.connect.mockReturnValue(Object.assign(native.sql, { transaction: native.transaction }));
    native.transaction.mockResolvedValue([[], []]);
});

afterEach(() => vi.unstubAllEnvs());

describe("Prescreen-to-Quota Sync - OE-PERF-01C-R2", () => {
    it("bulk creates 50 missing options with existing defaults and append order", async () => {
        db.prescreenQuestion.findFirst.mockResolvedValue(question(
            Array.from({ length: 50 }, (_, i) => option(`Option ${i + 1}`)),
        ));
        const returned = [{ id: "created", quotaName: "Option 1" }];
        db.projectQuota.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce(returned);
        const res = await sync();
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual(returned);
        expect(res.headers.get("cache-control")).toBe("no-store, max-age=0");
        expect(db.project.findFirst).toHaveBeenCalledWith({
            where: { OR: [{ id: "SR0022" }, { code: "SR0022" }] }, select: { id: true },
        });
        expect(db.prescreenQuestion.findFirst).toHaveBeenCalledWith({
            where: { id: QUESTION, projectId: PROJECT },
            include: { options: { orderBy: { sortOrder: "asc" } } },
        });
        expect(db.projectQuota.findMany).toHaveBeenCalledTimes(2);
        expect(db.projectQuota.findMany).toHaveBeenNthCalledWith(1, {
            where: { projectId: PROJECT, prescreenQuestionId: QUESTION },
            select: { quotaName: true },
        });
        expect(db.projectQuota.findMany).toHaveBeenNthCalledWith(2, {
            where: { projectId: PROJECT }, orderBy: { sortOrder: "asc" },
        });
        expect(db.projectQuota.aggregate).not.toHaveBeenCalled();
        expect(db.$executeRaw).not.toHaveBeenCalled();
        expect(native.connect).toHaveBeenCalledWith(process.env.DATABASE_URL);
        expect(native.transaction).toHaveBeenCalledTimes(1);
        const queries = transactionQueries();
        expect(queries).toHaveLength(2);
        expect(native.transaction).toHaveBeenCalledWith(queries, { isolationLevel: "ReadCommitted" });
        expect(statement(queries[0])).toContain("pg_advisory_xact_lock(hashtextextended(?::text, 0::bigint))");
        expect(queries[0].values).toEqual([`oe:project-quota-sort:${PROJECT}`]);
        const sql = statement(queries[1]);
        expect(queries[1].values.slice(0, 3)).toEqual([PROJECT, QUESTION, TITLE]);
        expect(sql).not.toContain("pg_advisory_xact_lock");
        expect(sql).toContain('INSERT INTO public."ProjectQuota"');
        expect(sql).toContain('"targetCompletes", "quotaCount", "quotaPercent"');
        expect(sql).toContain('"totalAccesses", "prescreenClicks", "completes", "terminates", "overQuotas", "oeOverQuotas"');
        expect(sql).toContain(`m."quotaName", 'Open', 0, 0, 0, 0, 0, 0, 0, 0, 0,`);
        expect(sql).toContain('"createdAt", "updatedAt"');
        expect(sql).toContain("CURRENT_TIMESTAMP AT TIME ZONE 'UTC', CURRENT_TIMESTAMP AT TIME ZONE 'UTC'");
        expect(sql).toContain('ON CONFLICT ("projectId", "prescreenQuestionId", "quotaName") DO NOTHING');
        expect(sql).toContain('COALESCE(MAX(q."sortOrder"), 0)');
        expect(sql).toContain('ROW_NUMBER() OVER (ORDER BY m."position")');
        expect(sql).toContain('WHERE NOT EXISTS');
        expect(sql).toContain('q."projectId" = i.project_id');
        expect(sql).toContain('q."prescreenQuestionId" = i.question_id');
        expect(sql).toContain('q."quotaName" = row_data."quotaName"');
        const rows = insertRows();
        expect(rows).toHaveLength(50);
        expect(new Set(rows.map(row => row.id)).size).toBe(50);
        expect(rows.every(row => /^[0-9a-f-]{36}$/i.test(row.id))).toBe(true);
        expect(rows.every(row => !("sortOrder" in row))).toBe(true);
        expect(rows.map(({ quotaName, position }) => ({ quotaName, position }))).toEqual(
            Array.from({ length: 50 }, (_, i) => ({ quotaName: `Option ${i + 1}`, position: i })),
        );
        expect(db.projectQuota.createMany).not.toHaveBeenCalled();
        expect(db.projectQuota.findFirst).not.toHaveBeenCalled();
        expect(db.projectQuota.create).not.toHaveBeenCalled();
    });

    it("preserves existing rows, skips disabled and blank labels, and deduplicates trimmed labels", async () => {
        db.prescreenQuestion.findFirst.mockResolvedValue(question([
            option(" Male "), option("Female"), option(" Female "), option("female"),
            option("Ignored", false), option("   "),
        ]));
        const existing = { id: "existing", quotaName: "Male", targetCompletes: 5, completes: 5, status: "Close" };
        db.projectQuota.findMany.mockResolvedValueOnce([{ quotaName: "Male" }]).mockResolvedValueOnce([existing]);
        const res = await sync();
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual([existing]);
        expect(native.transaction).toHaveBeenCalledTimes(1);
        expect(insertRows().map(row => [row.quotaName, row.position]))
            .toEqual([["Female", 0], ["female", 1]]);
    });

    it("does not write or query sort order when every option is already mapped", async () => {
        const existing = { id: "existing", quotaName: "Male", targetCompletes: 5, completes: 5 };
        db.projectQuota.findMany.mockResolvedValueOnce([{ quotaName: "Male" }]).mockResolvedValueOnce([existing]);
        const res = await sync();
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual([existing]);
        expect(db.projectQuota.findMany).toHaveBeenCalledTimes(2);
        expect(db.projectQuota.aggregate).not.toHaveBeenCalled();
        expect(db.projectQuota.createMany).not.toHaveBeenCalled();
        expect(db.$executeRaw).not.toHaveBeenCalled();
        expect(native.connect).not.toHaveBeenCalled();
        expect(native.transaction).not.toHaveBeenCalled();
    });

    it("allocates from database max and uses contiguous ranks for remaining rows", async () => {
        expect((await sync()).status).toBe(200);
        const sql = statement(transactionQueries()[1]);
        expect(sql).toContain('COALESCE(MAX(q."sortOrder"), 0)');
        expect(sql).toContain('(current_max.max_order + ROW_NUMBER() OVER (ORDER BY m."position"))::integer');
        expect(sql.indexOf("WHERE NOT EXISTS")).toBeLessThan(sql.indexOf("ROW_NUMBER()"));
        expect(db.projectQuota.aggregate).not.toHaveBeenCalled();
    });

    it("returns current quotas when another request inserts before the lock is acquired", async () => {
        const winner = { id: "concurrent-winner", quotaName: "Male", sortOrder: 8 };
        db.projectQuota.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([winner]);
        native.transaction.mockResolvedValue([[], []]);
        const res = await sync();
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual([winner]);
        expect(native.transaction).toHaveBeenCalledTimes(1);
        expect(statement(transactionQueries()[1])).toContain(
            'ON CONFLICT ("projectId", "prescreenQuestionId", "quotaName") DO NOTHING',
        );
        expect(db.projectQuota.findMany.mock.invocationCallOrder[1]).toBeGreaterThan(
            native.transaction.mock.invocationCallOrder[0],
        );
    });

    it("uses the same project lock for different questions and project aliases", async () => {
        expect((await sync()).status).toBe(200);
        db.prescreenQuestion.findFirst.mockResolvedValue({ ...question([option("Other")]), id: "question-2" });
        expect((await sync({ prescreenQuestionId: "question-2" }, PROJECT)).status).toBe(200);
        expect(native.transaction).toHaveBeenCalledTimes(2);
        const secondQueries = native.transaction.mock.calls[1][0] as BoundQuery[];
        expect(secondQueries[0].values).toEqual(transactionQueries()[0].values);
        expect(secondQueries[1].values[1]).toBe("question-2");
    });

    it("uses different project lock keys for different resolved projects", async () => {
        expect((await sync()).status).toBe(200);
        db.project.findFirst.mockResolvedValue({ id: "project-2" });
        db.prescreenQuestion.findFirst.mockResolvedValue({ ...question([option("Other")]), projectId: "project-2" });
        expect((await sync()).status).toBe(200);
        const secondQueries = native.transaction.mock.calls[1][0] as BoundQuery[];
        expect(secondQueries[0].values).toEqual(["oe:project-quota-sort:project-2"]);
        expect(secondQueries[0].values).not.toEqual(transactionQueries()[0].values);
    });

    it("rejects an unknown project before accessing questions or quotas", async () => {
        db.project.findFirst.mockResolvedValue(null);
        const res = await sync();
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({ error: "Project not found" });
        expect(db.prescreenQuestion.findFirst).not.toHaveBeenCalled();
        expect(db.projectQuota.findMany).not.toHaveBeenCalled();
    });

    it("rejects a missing question ID", async () => {
        const res = await sync({});
        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({ error: "prescreenQuestionId is required" });
        expect(db.prescreenQuestion.findFirst).not.toHaveBeenCalled();
        expect(db.projectQuota.createMany).not.toHaveBeenCalled();
        expect(db.$executeRaw).not.toHaveBeenCalled();
        expect(native.connect).not.toHaveBeenCalled();
        expect(native.transaction).not.toHaveBeenCalled();
    });

    it("rejects a missing or cross-project question", async () => {
        db.prescreenQuestion.findFirst.mockResolvedValue(null);
        const res = await sync();
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({ error: "Question not found for this project" });
        expect(db.prescreenQuestion.findFirst).toHaveBeenCalledWith(expect.objectContaining({
            where: { id: QUESTION, projectId: PROJECT },
        }));
        expect(db.projectQuota.findMany).not.toHaveBeenCalled();
        expect(db.projectQuota.createMany).not.toHaveBeenCalled();
        expect(db.$executeRaw).not.toHaveBeenCalled();
        expect(native.connect).not.toHaveBeenCalled();
        expect(native.transaction).not.toHaveBeenCalled();
    });

    it("returns 400 for questions without enabled nonblank options", async () => {
        db.prescreenQuestion.findFirst.mockResolvedValue(question([option("Disabled", false), option("  ")]));
        const res = await sync();
        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({ message: "No mapped options available to sync." });
        expect(db.projectQuota.findMany).not.toHaveBeenCalled();
        expect(db.projectQuota.createMany).not.toHaveBeenCalled();
        expect(db.$executeRaw).not.toHaveBeenCalled();
        expect(native.connect).not.toHaveBeenCalled();
        expect(native.transaction).not.toHaveBeenCalled();
    });

    it("passes quotes and SQL-like option labels as bound data, not SQL text", async () => {
        const label = `O'Brien \"quoted\"; SELECT 1; --`;
        const title = "Question's title";
        db.prescreenQuestion.findFirst.mockResolvedValue({ ...question([option(label)]), title });
        expect((await sync()).status).toBe(200);
        const insert = transactionQueries()[1];
        expect(statement(insert)).not.toContain(label);
        expect(statement(insert)).not.toContain(title);
        expect(insert.values[2]).toBe(title);
        expect(insertRows()[0].quotaName).toBe(label);
    });

    it("preserves the existing error response if bulk creation fails", async () => {
        native.transaction.mockRejectedValue(new Error("database failure"));
        const res = await sync();
        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({ error: "Failed to sync mapped options", detail: "database failure" });
        expect(db.projectQuota.findMany).toHaveBeenCalledTimes(1);
        expect(native.transaction).toHaveBeenCalledTimes(1);
    });
});
