// src/lib/quotas/recalculateProjectQuotas.ts

import { getPrisma } from "@/lib/prisma";
import { isUsableExternalId } from "@/lib/identifiers";

// Retry a whole pass on a conflicting quota write. Never reuse stale question
// caches across attempts. Non-conflict DB errors propagate immediately.
const MAX_REFRESH_ATTEMPTS = 3;

function isQuotaWriteConflict(error: unknown): boolean {
    return typeof error === "object" && error !== null &&
        "code" in error && error.code === "P2025";
}

async function refreshOnce(projectId: string): Promise<boolean> {
    const prisma = getPrisma();

    const quotas = await prisma.projectQuota.findMany({
        where: { projectId },
    });

    // These caches are local to a single recalculation, not shared across requests.
    // Fetch each question's options/answers only once, even if many quotas use it.
    const loadOptions = (questionId: string) => prisma.prescreenOption.findMany({
        where: { questionId },
    });
    const loadAnswers = (questionId: string) => prisma.prescreenAnswer.findMany({
        where: { projectId, questionId },
        include: { respondent: true },
    });
    const optionsByQuestion = new Map<string, Awaited<ReturnType<typeof loadOptions>>>();
    const answersByQuestion = new Map<string, Awaited<ReturnType<typeof loadAnswers>>>();
    const supplierCodeById = new Map<string, string | null>();

    for (const quota of quotas) {
        if (!quota.prescreenQuestionId) {
            continue; // Skip if there's no associated prescreen questionId
        }

        const normalizedQuotaName = quota.quotaName?.trim().toLowerCase() ?? "";

        const questionId = quota.prescreenQuestionId;
        let options = optionsByQuestion.get(questionId);
        if (!options) {
            options = await loadOptions(questionId);
            optionsByQuestion.set(questionId, options);
        }

        const option = options.find(
            (o) =>
                o.label?.trim().toLowerCase() === normalizedQuotaName ||
                o.value?.trim().toLowerCase() === normalizedQuotaName
        );


        if (!option) {
            continue; // Skip if the option doesn't exist
        }

        let answers = answersByQuestion.get(questionId);
        if (!answers) {
            answers = await loadAnswers(questionId);
            answersByQuestion.set(questionId, answers);
        }

        type MatchedRespondent = NonNullable<(typeof answers)[number]["respondent"]>;
        const matchedRespondents = new Map<string, MatchedRespondent>();
        for (const answer of answers) {
            const respondent = answer.respondent;
            if (!respondent || !isUsableExternalId(respondent.externalId)) {
                continue; // Skip if the respondent's externalId is not usable
            }

            const answerValue = answer.answerValue?.trim().toLowerCase();

            const radioMatch =
                answerValue === option.value?.trim().toLowerCase() ||
                answerValue === option.label?.trim().toLowerCase();

            const selectedValues = (answer.selectedValues ?? []).map(
                (v) => String(v).trim().toLowerCase()
            );

            const checkboxMatch =
                selectedValues.includes(
                    option.value?.trim().toLowerCase() ?? ""
                ) ||
                selectedValues.includes(
                    option.label?.trim().toLowerCase() ?? ""
                );

            if (radioMatch || checkboxMatch) {
                matchedRespondents.set(answer.respondentId, respondent);
            }
        }

        const quotaCount = matchedRespondents.size;
        const prescreenClicks = quotaCount;
        const respondents = Array.from(matchedRespondents.values());
        const externalIds = [...new Set(respondents
            .map((r) => r.externalId)
            .filter((id): id is string => Boolean(id)))];

        // Avoid empty IN queries. Keep entries scoped to this project and
        // to the external IDs relevant to this particular quota.
        const entries = externalIds.length === 0 ? [] : await prisma.supplierEntry.findMany({
            where: { projectId, externalId: { in: externalIds } },
        });

        // Index locally rather than repeatedly scanning all entries per respondent.
        const entriesByExternalId = new Map<string, typeof entries>();
        for (const entry of entries) {
            if (!entry.externalId) continue;
            const existing = entriesByExternalId.get(entry.externalId);
            if (existing) existing.push(entry);
            else entriesByExternalId.set(entry.externalId, [entry]);
        }

        const matchedEntryIds = new Set<string>();

        for (const respondent of respondents) {
            if (!respondent.externalId) {
                continue;
            }

            const externalMatches = entriesByExternalId.get(respondent.externalId) ?? [];
            let matches = externalMatches.filter(
                (entry) => entry.supplierCode === respondent.supplierId
            );

            if (matches.length === 0 && respondent.supplierId) {
                if (!supplierCodeById.has(respondent.supplierId)) {
                    const supplier = await prisma.supplier.findUnique({
                        where: { id: respondent.supplierId },
                        select: { code: true },
                    });
                    supplierCodeById.set(respondent.supplierId, supplier?.code ?? null);
                }
                const supplierCode = supplierCodeById.get(respondent.supplierId);
                if (supplierCode) {
                    matches = externalMatches.filter(
                        (entry) => entry.supplierCode === supplierCode
                    );
                }
            }

            if (matches.length === 0) {
                if (externalMatches.length === 1) {
                    matches = externalMatches;
                } else if (externalMatches.length > 1) {
                    console.warn(`Ambiguous SupplierEntry match for externalId=${respondent.externalId}`);
                    continue;
                }
            }

            for (const match of matches) {
                matchedEntryIds.add(match.id);
            }
        }

        const matchedEntries = entries.filter((entry) => matchedEntryIds.has(entry.id));

        const completeRespondents = new Set<string>();
        const terminateRespondents = new Set<string>();
        const overQuotaRespondents = new Set<string>();
        const oeOverQuotaRespondents = new Set<string>();

        for (const entry of matchedEntries) {

            const key = `${entry.externalId}|${entry.supplierCode}`;
            if (entry.finalOutcome === "COMPLETE") {
                completeRespondents.add(key);
            }
            if (entry.finalOutcome === "TERMINATE" ||
                entry.finalOutcome === "QUALITY_TERM") {
                terminateRespondents.add(key);
            }
            if (entry.finalOutcome === "OVER_QUOTA" &&
                entry.finalSource === "SURVEY_CALLBACK") {
                overQuotaRespondents.add(key);
            }
            if (entry.finalOutcome === "OVER_QUOTA" &&
                entry.finalSource === "QUOTA_LIMIT") {
                oeOverQuotaRespondents.add(key);
            }
        }

        const completes = completeRespondents.size;
        const terminates = terminateRespondents.size;
        const overQuotas = overQuotaRespondents.size;
        const oeOverQuotas = oeOverQuotaRespondents.size;

        const quotaPercent = quota.targetCompletes > 0 ? (completes / quota.targetCompletes) * 100 : 0;

        const status = quota.targetCompletes > 0 &&
            completes >= quota.targetCompletes
            ? "Close"
            : "Open";

        const roundedPercent = Number(quotaPercent.toFixed(2));
        // Recalculate every mapped quota, but do not write unchanged statistics.
        if (
            quota.quotaCount !== quotaCount ||
            quota.prescreenClicks !== prescreenClicks ||
            quota.completes !== completes ||
            quota.terminates !== terminates ||
            quota.overQuotas !== overQuotas ||
            quota.oeOverQuotas !== oeOverQuotas ||
            Number(quota.quotaPercent) !== roundedPercent ||
            quota.status !== status
        ) {
            try {
                // Compare-and-set: an old snapshot must not overwrite changed
                // targets, mappings or statistics. Include the observed fields
                // as well as updatedAt, which has millisecond precision.
                await prisma.projectQuota.update({
                    where: {
                        id: quota.id,
                        projectId,
                        updatedAt: quota.updatedAt,
                        prescreenQuestionId: quota.prescreenQuestionId,
                        quotaName: quota.quotaName,
                        targetCompletes: quota.targetCompletes,
                        quotaCount: quota.quotaCount,
                        prescreenClicks: quota.prescreenClicks,
                        completes: quota.completes,
                        terminates: quota.terminates,
                        overQuotas: quota.overQuotas,
                        oeOverQuotas: quota.oeOverQuotas,
                        quotaPercent: quota.quotaPercent,
                        status: quota.status,
                    },
                    data: {
                        quotaCount,
                        prescreenClicks,
                        completes,
                        terminates,
                        overQuotas,
                        oeOverQuotas,
                        quotaPercent: roundedPercent,
                        status,
                    },
                    select: { id: true },
                });
            } catch (error) {
                // A conditional update that matches no row throws P2025.
                // The quota may have been edited, refreshed or deleted.
                if (isQuotaWriteConflict(error)) return false;
                throw error;
            }
        }
    }
    return true;
}

// Refresh every mapped quota without fetching the entire final result set.
export async function refreshProjectQuotaStatistics(projectId: string): Promise<void> {
    for (let attempt = 0; attempt < MAX_REFRESH_ATTEMPTS; attempt++) {
        if (await refreshOnce(projectId)) return;
    }
    throw new Error("Quota statistics changed concurrently; retry the request");
}

// Keep the existing return contract for legacy callers and enforcement.
export async function recalculateProjectQuotas(projectId: string) {
    await refreshProjectQuotaStatistics(projectId);
    const prisma = getPrisma();
    return await prisma.projectQuota.findMany({
        where: { projectId },
        orderBy: { sortOrder: "asc" },
    });
}
