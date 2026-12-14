import { beforeEach, describe, expect, it, vi } from "vitest";

// Deterministic regression probes. All DB access is mocked; no Neon connection.
const db = vi.hoisted(() => ({
    projectQuota: { findMany: vi.fn(), update: vi.fn() },
    prescreenOption: { findMany: vi.fn() },
    prescreenAnswer: { findMany: vi.fn() },
    supplierEntry: { findMany: vi.fn() },
    supplier: { findUnique: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ getPrisma: () => db }));

import { recalculateProjectQuotas } from "./recalculateProjectQuotas";

const PROJECT = "PRJ-PERF-CONCURRENCY";
const initialQuota = () => ({
    id: "quota-1", projectId: PROJECT, prescreenQuestionId: "Q1", quotaName: "Yes",
    updatedAt: new Date(0), sortOrder: 1, targetCompletes: 1, quotaCount: 0, prescreenClicks: 0,
    totalAccesses: 0, completes: 0, terminates: 0, overQuotas: 0, oeOverQuotas: 0,
    quotaPercent: 0, status: "Open",
});
let quota: ReturnType<typeof initialQuota>;
let outcome: string | null;
const entrySnapshot = () => [{ id: "entry-1", projectId: PROJECT, externalId: "EXT-001",
    supplierCode: "S1", finalOutcome: outcome, finalSource: "SURVEY_CALLBACK" }];

function deferred() {
    let resolve!: () => void;
    const promise = new Promise<void>(r => { resolve = r; });
    return { promise, resolve };
}

beforeEach(() => {
    vi.resetAllMocks();
    quota = initialQuota();
    outcome = null;
    db.projectQuota.findMany.mockImplementation(async () => [{ ...quota }]);
    db.projectQuota.update.mockImplementation(async ({ where, data }) => {
        if (where.id !== quota.id) throw new Error("Unknown test quota");
        // Model the atomic WHERE predicate of a conditional database update.
        const matches = Object.entries(where).every(([key, value]) => {
            const actual = quota[key as keyof typeof quota];
            return value instanceof Date && actual instanceof Date
                ? actual.getTime() === value.getTime() : actual === value;
        });
        if (!matches) throw Object.assign(new Error("No matching row"), { code: "P2025" });
        Object.assign(quota, data, { updatedAt: new Date(quota.updatedAt.getTime() + 1) });
        return { id: quota.id };
    });
    db.prescreenOption.findMany.mockResolvedValue([{ questionId: "Q1", label: "Yes", value: "Y" }]);
    db.prescreenAnswer.findMany.mockResolvedValue([{
        projectId: PROJECT, questionId: "Q1", respondentId: "R1", answerValue: "Y", selectedValues: [],
        respondent: { id: "R1", externalId: "EXT-001", supplierId: "S1" },
    }]);
    db.supplierEntry.findMany.mockImplementation(async () => entrySnapshot());
    db.supplier.findUnique.mockResolvedValue(null);
});

// Pause the older request AFTER its outcome snapshot has been captured.
// Complete a newer calculation, then allow the older calculation to resume.
async function overlapWith(change: () => void) {
    const captured = deferred();
    const resume = deferred();
    db.supplierEntry.findMany.mockImplementationOnce(async () => {
        const snapshot = entrySnapshot();
        captured.resolve();
        await resume.promise;
        return snapshot;
    });
    const older = recalculateProjectQuotas(PROJECT);
    try {
        await Promise.race([
            captured.promise,
            older.then(() => { throw new Error("Older calculation finished before the snapshot gate"); }),
        ]);
        change();
        const [newer] = await recalculateProjectQuotas(PROJECT);
        expect(newer).toMatchObject({ completes: 1, targetCompletes: 1, quotaPercent: 100, status: "Close" });
    } finally {
        resume.resolve();
        await older;
    }
}

describe("OE-PERF-01E - overlapping quota recalculation probes", () => {
    it("control: sequential calculation sees the latest completed outcome", async () => {
        await recalculateProjectQuotas(PROJECT);
        outcome = "COMPLETE";
        const [result] = await recalculateProjectQuotas(PROJECT);
        expect(result).toMatchObject({ quotaCount: 1, completes: 1, quotaPercent: 100, status: "Close" });
    });

    it("must not overwrite a newer completed outcome with stale open statistics", async () => {
        await overlapWith(() => { outcome = "COMPLETE"; });
        expect(quota).toMatchObject({ quotaCount: 1, completes: 1, quotaPercent: 100, status: "Close" });
        expect(db.supplierEntry.findMany).toHaveBeenCalledTimes(3);
        expect(db.projectQuota.update).toHaveBeenCalledTimes(2);
    });

    it("must not overwrite status and percent calculated for a newer target", async () => {
        quota.targetCompletes = 5;
        outcome = "COMPLETE";
        await overlapWith(() => { quota.targetCompletes = 1; });
        expect(quota).toMatchObject({ targetCompletes: 1, completes: 1, quotaPercent: 100, status: "Close" });
        expect(db.supplierEntry.findMany).toHaveBeenCalledTimes(3);
        expect(db.projectQuota.update).toHaveBeenCalledTimes(2);
    });

    it("fails after three conflicts instead of reporting a successful refresh", async () => {
        outcome = "COMPLETE";
        db.projectQuota.update.mockRejectedValue(Object.assign(new Error("Conflict"), { code: "P2025" }));
        await expect(recalculateProjectQuotas(PROJECT)).rejects.toThrow("Quota statistics changed concurrently");
        expect(db.projectQuota.update).toHaveBeenCalledTimes(3);
        expect(db.prescreenAnswer.findMany).toHaveBeenCalledTimes(3);
    });

    it("propagates unrelated database errors without retrying", async () => {
        outcome = "COMPLETE";
        db.projectQuota.update.mockRejectedValue(new Error("Database unavailable"));
        await expect(recalculateProjectQuotas(PROJECT)).rejects.toThrow("Database unavailable");
        expect(db.projectQuota.update).toHaveBeenCalledTimes(1);
    });

    it("rereads deleted quotas after a conflicting update", async () => {
        outcome = "COMPLETE";
        db.projectQuota.update.mockImplementationOnce(async () => {
            db.projectQuota.findMany.mockResolvedValue([]);
            throw Object.assign(new Error("Deleted"), { code: "P2025" });
        });
        await expect(recalculateProjectQuotas(PROJECT)).resolves.toEqual([]);
        expect(db.projectQuota.update).toHaveBeenCalledTimes(1);
    });
});
