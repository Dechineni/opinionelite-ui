// File: src/app/api/projects/[projectId]/quotas/sync/route.ts

export const runtime = "edge";
export const preferredRegion = "auto";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { getPrisma } from "@/lib/prisma";

const NO_STORE_HEADERS = {
    "Cache-Control": "no-store, max-age=0",
    Pragma: "no-cache",
};

async function resolveProjectId(projectIdOrCode: string) {
    const prisma = getPrisma();
    const p = await prisma.project.findFirst({
        where: { OR: [{ id: projectIdOrCode }, { code: projectIdOrCode }] },
        select: { id: true },
    });
    return p?.id ?? null;
}

export async function POST(
    req: Request,
    ctx: {
        params: Promise<{ projectId: string }>;
    }
) {
    const prisma = getPrisma();

    try {
        const { projectId } = await ctx.params;

        const projId = await resolveProjectId(projectId);

        if (!projId) {
            return NextResponse.json(
                { error: "Project not found" },
                {
                    status: 404,
                    headers: NO_STORE_HEADERS,
                }
            );
        }

        const body = await req.json();

        const prescreenQuestionId =
            body?.prescreenQuestionId;

        if (!prescreenQuestionId) {
            return NextResponse.json(
                {
                    error: "prescreenQuestionId is required",
                },
                {
                    status: 400,
                    headers: NO_STORE_HEADERS,
                }
            );
        }

        const question =
            await prisma.prescreenQuestion.findFirst({
                where: {
                    id: prescreenQuestionId,
                    projectId: projId,
                },
                include: {
                    options: {
                        orderBy: {
                            sortOrder: "asc",
                        },
                    },
                },
            });

        if (!question) {
            return NextResponse.json(
                {
                    error: "Question not found for this project",
                },
                {
                    status: 404,
                    headers: NO_STORE_HEADERS,
                }
            );
        }

        if (question.controlType === "TEXT") {
            return NextResponse.json(
                {
                    message:
                        "A text question (such as a ZIP code list) can't be synced to quotas.",
                },
                {
                    status: 400,
                    headers: NO_STORE_HEADERS,
                }
            );
        }

        // Sync quotas based on the question and its options
        const mappedOptions =
            question.options.filter(
                (option) => option.enabled && option.label?.trim()
            );

        if (mappedOptions.length === 0) {
            return NextResponse.json(
                {
                    message:
                        "No mapped options available to sync.",
                },
                {
                    status: 400,
                    headers: NO_STORE_HEADERS,
                }
            );
        }

        // Load the existing names once, preserving the original exact,
        // trimmed-label identity (case-sensitive).
        const existingQuotas = await prisma.projectQuota.findMany({
            where: {
                projectId: projId,
                prescreenQuestionId: question.id,
            },
            select: { quotaName: true },
        });
        const seenNames = new Set(existingQuotas.map((quota) => quota.quotaName));
        const missingNames: string[] = [];

        for (const option of mappedOptions) {
            const quotaName = option.label.trim();
            if (seenNames.has(quotaName)) continue;
            seenNames.add(quotaName);
            missingNames.push(quotaName);
        }

        if (missingNames.length > 0) {
            const url = process.env.DATABASE_URL;
            if (!url) throw new Error("DATABASE_URL is not set.");
            const sql = neon(url);
            const rows = missingNames.map((quotaName, index) => ({
                id: crypto.randomUUID(),
                quotaName,
                position: index,
            }));

            // Serialize quota allocation for the resolved project ID, not its
            // external code. The next statement gets a fresh Read Committed
            // snapshot after the lock is acquired. Keep these as two statements
            // in one native Neon HTTP transaction (not a Prisma transaction).
            await sql.transaction([
                sql`SELECT pg_advisory_xact_lock(hashtextextended(${`oe:project-quota-sort:${projId}`}::text, 0::bigint))`,
                sql`
                    WITH input AS (
                        SELECT ${projId}::text AS project_id,
                               ${question.id}::text AS question_id,
                               ${question.title}::text AS question_title,
                               ${JSON.stringify(rows)}::jsonb AS payload
                    ), missing AS (
                        SELECT row_data.*
                        FROM input i
                        CROSS JOIN LATERAL jsonb_to_recordset(i.payload)
                            AS row_data("id" text, "quotaName" text, "position" integer)
                        WHERE NOT EXISTS (
                            SELECT 1 FROM public."ProjectQuota" q
                            WHERE q."projectId" = i.project_id
                              AND q."prescreenQuestionId" = i.question_id
                              AND q."quotaName" = row_data."quotaName"
                        )
                    ), current_max AS (
                        SELECT COALESCE(MAX(q."sortOrder"), 0) AS max_order
                        FROM public."ProjectQuota" q
                        CROSS JOIN input i
                        WHERE q."projectId" = i.project_id
                    )
                    INSERT INTO public."ProjectQuota" (
                        "id", "projectId", "prescreenQuestionId", "prescreenQuestionTitle",
                        "quotaName", "status", "targetCompletes", "quotaCount", "quotaPercent",
                        "totalAccesses", "prescreenClicks", "completes", "terminates",
                        "overQuotas", "oeOverQuotas", "sortOrder", "createdAt", "updatedAt"
                    )
                    SELECT
                        m."id", i.project_id, i.question_id, i.question_title,
                        m."quotaName", 'Open', 0, 0, 0,
                        0, 0, 0, 0, 0, 0,
                        (current_max.max_order + ROW_NUMBER() OVER (ORDER BY m."position"))::integer,
                        CURRENT_TIMESTAMP AT TIME ZONE 'UTC', CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
                    FROM missing m CROSS JOIN input i CROSS JOIN current_max
                    WHERE TRUE
                    ON CONFLICT ("projectId", "prescreenQuestionId", "quotaName") DO NOTHING
                `,
            ], { isolationLevel: "ReadCommitted" });
        }

        const quotas =
            await prisma.projectQuota.findMany({
                where: {
                    projectId: projId,
                },
                orderBy: {
                    sortOrder: "asc",
                },
            });

        return NextResponse.json(
            quotas,
            {
                headers: NO_STORE_HEADERS,
            }
        );
    } catch (e: unknown) {
        return NextResponse.json(
            {
                error:
                    "Failed to sync mapped options",
                detail: String(
                    typeof e === "object" && e !== null && "message" in e ? e.message || e : e
                ),
            },
            {
                status: 400,
                headers: NO_STORE_HEADERS,
            }
        );
    }
}
