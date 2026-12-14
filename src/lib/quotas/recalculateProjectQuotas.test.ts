import { beforeEach, describe, expect, it, vi } from "vitest";

// All database methods are mocked. These tests never connect to Neon.
const db = vi.hoisted(() => ({
    projectQuota: { findMany: vi.fn(), update: vi.fn() },
    prescreenOption: { findMany: vi.fn() },
    prescreenAnswer: { findMany: vi.fn() },
    respondent: { findMany: vi.fn() },
    supplierEntry: { findMany: vi.fn() },
    supplier: { findUnique: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ getPrisma: () => db }));

import { recalculateProjectQuotas } from "./recalculateProjectQuotas";

const PROJECT = "PRJ-PERF";
function quota(id: string, questionId: string | null, name: string, overrides = {}) {
    return {
        id, projectId: PROJECT, prescreenQuestionId: questionId, quotaName: name,
        updatedAt: new Date(0), sortOrder: 1, targetCompletes: 0, quotaCount: 0, prescreenClicks: 0,
        totalAccesses: 0, completes: 0, terminates: 0, overQuotas: 0,
        oeOverQuotas: 0, quotaPercent: 0, status: "Open", ...overrides,
    };
}
function option(questionId: string, label: string, value = label) {
    return { questionId, label, value };
}
function answer(questionId: string, id: string, externalId: string, supplierId: string,
    answerValue: string | null, selectedValues: string[] = []) {
    return {
        projectId: PROJECT, questionId, respondentId: id, answerValue, selectedValues,
        respondent: { id, externalId, supplierId },
    };
}
function entry(id: string, externalId: string, supplierCode: string,
    finalOutcome: string, finalSource = "SURVEY_CALLBACK", projectId = PROJECT) {
    return { id, externalId, supplierCode, finalOutcome, finalSource, projectId };
}

type Quota = ReturnType<typeof quota>;
let quotas: Quota[];
let options: ReturnType<typeof option>[];
let answers: ReturnType<typeof answer>[];
let entries: ReturnType<typeof entry>[];

beforeEach(() => {
    vi.resetAllMocks();
    quotas = []; options = []; answers = []; entries = [];
    db.projectQuota.findMany.mockImplementation(async ({ where, orderBy }) => {
        const rows = quotas.filter(q => q.projectId === where.projectId).map(q => ({ ...q }));
        return orderBy ? rows.sort((a,b) => a.sortOrder-b.sortOrder) : rows;
    });
    db.projectQuota.update.mockImplementation(async ({ where, data }) => {
        const q = quotas.find(q => q.id === where.id);
        if (!q) throw new Error("Unknown fixture quota");
        const matches = Object.entries(where).every(([key, value]) => {
            const actual = q[key as keyof Quota];
            return value instanceof Date && actual instanceof Date
                ? actual.getTime() === value.getTime() : actual === value;
        });
        if (!matches) throw Object.assign(new Error("No matching row"), { code: "P2025" });
        Object.assign(q, data, { updatedAt: new Date(q.updatedAt.getTime() + 1) });
        return { id: q.id };
    });
    db.prescreenOption.findMany.mockImplementation(async ({ where }) =>
        options.filter(o => o.questionId === where.questionId));
    db.prescreenAnswer.findMany.mockImplementation(async ({ where }) =>
        answers.filter(a => a.projectId === where.projectId && a.questionId === where.questionId));
    db.supplierEntry.findMany.mockImplementation(async ({ where }) =>
        entries.filter(e => e.projectId === where.projectId && where.externalId.in.includes(e.externalId)));
    db.supplier.findUnique.mockResolvedValue(null);
    db.respondent.findMany.mockImplementation(async () => {
        throw new Error("Redundant respondent lookup must not run");
    });
});

describe("recalculateProjectQuotas - OE-PERF-01A", () => {
    it("reuses option and answer reads for 63 quotas across five empty questions", async () => {
        for (let i = 0; i < 63; i++) {
            const question = `Q${i % 5}`;
            const name = `Option ${i}`;
            quotas.push(quota(`quota-${i}`, question, name, { sortOrder: i + 1 }));
            options.push(option(question, name));
        }
        const result = await recalculateProjectQuotas(PROJECT);
        expect(result).toHaveLength(63);
        expect(db.prescreenOption.findMany).toHaveBeenCalledTimes(5);
        expect(db.prescreenAnswer.findMany).toHaveBeenCalledTimes(5);
        expect(db.respondent.findMany).not.toHaveBeenCalled();
        expect(db.supplierEntry.findMany).not.toHaveBeenCalled();
        expect(db.supplier.findUnique).not.toHaveBeenCalled();
        expect(db.projectQuota.update).not.toHaveBeenCalled();
        expect(db.projectQuota.findMany).toHaveBeenCalledTimes(2);
        expect(result.every(q => q.completes === 0 && q.status === "Open")).toBe(true);
    });

    it("resets stale counts and reopens an unfulfilled quota even with no answers", async () => {
        quotas = [quota("A", "Q1", "Yes", {
            targetCompletes: 2, quotaCount: 2, prescreenClicks: 2, completes: 2,
            terminates: 1, overQuotas: 1, oeOverQuotas: 1, quotaPercent: 100,
            status: "Close", totalAccesses: 9,
        })];
        options = [option("Q1", "Yes")];
        const [result] = await recalculateProjectQuotas(PROJECT);
        expect(result).toMatchObject({ targetCompletes: 2, quotaCount: 0, prescreenClicks: 0,
            completes: 0, terminates: 0, overQuotas: 0, oeOverQuotas: 0, quotaPercent: 0,
            status: "Open", totalAccesses: 9 });
        expect(db.projectQuota.update).toHaveBeenCalledTimes(1);
        expect(db.supplierEntry.findMany).not.toHaveBeenCalled();
    });

    it("matches normalized radio and checkbox options, deduplicates respondents and counts all outcomes", async () => {
        quotas = [quota("A", "Q1", "  YES  ", { targetCompletes: 1 })];
        options = [option("Q1", "Yes", "Y")];
        answers = [
            answer("Q1", "R1", "EXT-001", "S1", " y "),
            answer("Q1", "R1", "EXT-001", "S1", null, ["YES"]),
            answer("Q1", "R2", "EXT-002", "S1", null, [" yes ", "other"]),
            answer("Q1", "R3", "EXT-003", "S1", "Yes"),
            answer("Q1", "R4", "EXT-004", "S1", "Y"),
            answer("Q1", "R5", "EXT-005", "S1", "Y"),
            answer("Q1", "R6", "EXT-006", "S1", "Y"),
            answer("Q1", "R7", "EXT-007", "S1", "No"),
            answer("Q1", "R8", "[identifier]", "S1", "Y"),
        ];
        entries = [
            entry("E1", "EXT-001", "S1", "COMPLETE"),
            entry("E2", "EXT-002", "S1", "TERMINATE"),
            entry("E3", "EXT-003", "S1", "QUALITY_TERM"),
            entry("E4", "EXT-004", "S1", "OVER_QUOTA"),
            entry("E5", "EXT-005", "S1", "OVER_QUOTA", "QUOTA_LIMIT"),
            entry("E7", "EXT-007", "S1", "COMPLETE"),
            entry("E8", "[identifier]", "S1", "COMPLETE"),
            entry("OTHER", "EXT-006", "S1", "COMPLETE", "SURVEY_CALLBACK", "OTHER-PROJECT"),
        ];
        const [result] = await recalculateProjectQuotas(PROJECT);
        expect(result).toMatchObject({ quotaCount: 6, prescreenClicks: 6, completes: 1,
            terminates: 2, overQuotas: 1, oeOverQuotas: 1, quotaPercent: 100, status: "Close" });
        expect(db.respondent.findMany).not.toHaveBeenCalled();
        expect(db.projectQuota.update).toHaveBeenCalledTimes(1);
    });

    it("preserves direct supplier matching, supplier ID lookup, unique fallback and ambiguous rejection", async () => {
        quotas = [quota("A", "Q1", "Yes"), quota("B", "Q1", "Y")];
        options = [option("Q1", "Yes", "Y")];
        answers = [
            answer("Q1", "R1", "EXT-001", "S1", "Y"),
            answer("Q1", "R2", "EXT-002", "SUP-DB-ID", "Y"),
            answer("Q1", "R3", "EXT-003", "UNKNOWN", "Y"),
            answer("Q1", "R4", "EXT-004", "UNKNOWN", "Y"),
        ];
        db.supplier.findUnique.mockImplementation(async ({ where }) =>
            where.id === "SUP-DB-ID" ? { code: "S2" } : null);
        entries = [
            entry("E1", "EXT-001", "S1", "COMPLETE"),
            entry("E1b", "EXT-001", "OTHER", "TERMINATE"),
            entry("E2", "EXT-002", "S2", "COMPLETE"),
            entry("E2b", "EXT-002", "OTHER", "TERMINATE"),
            entry("E3", "EXT-003", "S3", "COMPLETE"),
            entry("E4", "EXT-004", "S4", "COMPLETE"),
            entry("E4b", "EXT-004", "S5", "COMPLETE"),
        ];
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        try {
            const result = await recalculateProjectQuotas(PROJECT);
            expect(result).toHaveLength(2);
            for (const q of result) {
                expect(q).toMatchObject({ quotaCount: 4, completes: 3, terminates: 0,
                    targetCompletes: 0, quotaPercent: 0, status: "Open" });
            }
            expect(db.supplier.findUnique).toHaveBeenCalledTimes(2);
            expect(warn).toHaveBeenCalledTimes(2);
            expect(db.prescreenOption.findMany).toHaveBeenCalledTimes(1);
            expect(db.prescreenAnswer.findMany).toHaveBeenCalledTimes(1);
        } finally { warn.mockRestore(); }
    });

    it("keeps unmapped and unmatched quotas unchanged and skips their answer lookups", async () => {
        quotas = [quota("A", null, "Manual", { completes: 2 }),
            quota("B", "Q1", "Missing", { completes: 3 })];
        options = [option("Q1", "Yes")];
        const result = await recalculateProjectQuotas(PROJECT);
        expect(result.map(q => q.completes)).toEqual([2, 3]);
        expect(db.prescreenOption.findMany).toHaveBeenCalledTimes(1);
        expect(db.prescreenAnswer.findMany).not.toHaveBeenCalled();
        expect(db.projectQuota.update).not.toHaveBeenCalled();
    });

    it("keeps question scopes separate even when quota labels are identical", async () => {
        quotas = [quota("A", "Q1", "Yes"), quota("B", "Q2", "Yes")];
        options = [option("Q1", "Yes"), option("Q2", "Yes")];
        answers = [answer("Q1", "R1", "EXT-001", "S1", "Yes")];
        entries = [entry("E1", "EXT-001", "S1", "COMPLETE")];
        const result = await recalculateProjectQuotas(PROJECT);
        expect(result.find(q => q.id === "A")).toMatchObject({ quotaCount: 1, completes: 1 });
        expect(result.find(q => q.id === "B")).toMatchObject({ quotaCount: 0, completes: 0 });
        expect(db.prescreenAnswer.findMany).toHaveBeenCalledTimes(2);
        expect(db.supplierEntry.findMany).toHaveBeenCalledTimes(1);
    });

    it("refreshes answers and outcomes across requests and avoids unchanged writes", async () => {
        quotas = [quota("A", "Q1", "Yes", { targetCompletes: 1 })];
        options = [option("Q1", "Yes")];
        const [first] = await recalculateProjectQuotas(PROJECT);
        expect(first).toMatchObject({ completes: 0, status: "Open" });
        answers = [answer("Q1", "R1", "EXT-001", "S1", "Yes")];
        entries = [entry("E1", "EXT-001", "S1", "COMPLETE")];
        const [second] = await recalculateProjectQuotas(PROJECT);
        expect(second).toMatchObject({ completes: 1, status: "Close" });
        const [third] = await recalculateProjectQuotas(PROJECT);
        expect(third).toEqual(second);
        expect(db.projectQuota.update).toHaveBeenCalledTimes(1);
        expect(db.prescreenAnswer.findMany).toHaveBeenCalledTimes(3);
        expect(db.prescreenOption.findMany).toHaveBeenCalledTimes(3);
    });
});
