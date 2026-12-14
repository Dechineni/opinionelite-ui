// File: src/app/api/projects/[projectId]/quotas/route.ts

export const runtime = "edge";
export const preferredRegion = "auto";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { recalculateProjectQuotas, refreshProjectQuotaStatistics } from "@/lib/quotas/recalculateProjectQuotas";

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

const PAGINATION_PARAMS = ["page", "pageSize", "search", "status"] as const;
const PAGE_SIZES = [10, 25, 50];

function parsePagination(url: string) {
    const params = new URL(url).searchParams;
    if (!PAGINATION_PARAMS.some((key) => params.has(key))) return null;

    for (const key of PAGINATION_PARAMS) {
        if (params.getAll(key).length > 1) {
            throw new Error(`Duplicate ${key} parameter`);
        }
    }

    const pageText = params.get("page") ?? "1";
    const page = Number(pageText);
    if (!/^\d+$/.test(pageText) || !Number.isSafeInteger(page) || page < 1) {
        throw new Error("page must be a positive integer");
    }

    const sizeText = params.get("pageSize") ?? "10";
    const pageSize = Number(sizeText);
    if (!/^\d+$/.test(sizeText) || !PAGE_SIZES.includes(pageSize)) {
        throw new Error("pageSize must be 10, 25 or 50");
    }

    const status = params.get("status") ?? "ALL";
    if (status !== "ALL" && status !== "Open" && status !== "Close") {
        throw new Error("status must be ALL, Open or Close");
    }
    const search = (params.get("search") ?? "").trim();
    if (search.length > 200) throw new Error("search must not exceed 200 characters");

    return { page, pageSize, status, search };
}

function summarize(totalTargetCompletes: number, totalCompletes: number) {
    const percentage = totalTargetCompletes > 0
        ? (totalCompletes / totalTargetCompletes) * 100 : 0;
    return { totalTargetCompletes, totalCompletes, percentage: Number(percentage.toFixed(2)) };
}

function paginationMetadata(requestedPage: number, pageSize: number, totalItems: number, totalProjectQuotas: number) {
    const totalPages = Math.ceil(totalItems / pageSize);
    return {
        page: Math.min(requestedPage, Math.max(1, totalPages)),
        pageSize,
        totalItems,
        totalPages,
        totalProjectQuotas,
    };
}

export async function GET(
    _req: Request,
    ctx: { params: Promise<{ projectId: string }> }
) {
    try {
        const pagination = parsePagination(_req.url);
        const prisma = getPrisma();
        const { projectId } = await ctx.params;
        const projId = await resolveProjectId(projectId);

        if (!projId) {
            return NextResponse.json({
                items: [],
                summary: summarize(0, 0),
                ...(pagination ? { pagination: paginationMetadata(pagination.page, pagination.pageSize, 0, 0) } : {}),
            }, { headers: NO_STORE_HEADERS });
        }

        // Preserve the unpaginated response shape and behavior for existing callers.
        if (!pagination) {
            const quotas = await recalculateProjectQuotas(projId);
            return NextResponse.json({
                items: quotas,
                summary: summarize(
                    quotas.reduce((sum, quota) => sum + quota.targetCompletes, 0),
                    quotas.reduce((sum, quota) => sum + quota.completes, 0),
                ),
            }, { headers: NO_STORE_HEADERS });
        }

        // Keep statistics fresh across the whole project, including closed quotas
        // outside the requested page. Do not fetch the full final array again.
        await refreshProjectQuotaStatistics(projId);
        const projectWhere = { projectId: projId };
        const where: Prisma.ProjectQuotaWhereInput = { ...projectWhere };
        if (pagination.status !== "ALL") where.status = pagination.status;
        if (pagination.search) {
            // PostgreSQL LIKE/ILIKE treats %, _ and backslash specially.
            // Escape these so search matches the literal text entered by the user.
            where.quotaName = { contains: pagination.search.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" };
        }
        const hasFilters = pagination.status !== "ALL" || pagination.search !== "";
        const [totals, filteredCount] = await Promise.all([
            prisma.projectQuota.aggregate({
                where: projectWhere,
                _sum: { targetCompletes: true, completes: true },
                _count: { _all: true },
            }),
            hasFilters ? prisma.projectQuota.count({ where }) : Promise.resolve(null),
        ]);
        const meta = paginationMetadata(
            pagination.page, pagination.pageSize,
            filteredCount ?? totals._count._all, totals._count._all,
        );
        const items = meta.totalItems === 0 ? [] : await prisma.projectQuota.findMany({
            where,
            orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
            skip: (meta.page - 1) * meta.pageSize,
            take: meta.pageSize,
        });

        return NextResponse.json({
            items,
            summary: summarize(totals._sum.targetCompletes ?? 0, totals._sum.completes ?? 0),
            pagination: meta,
        }, { headers: NO_STORE_HEADERS });
    } catch (e: unknown) {
        return NextResponse.json(
            { error: "Failed to load quotas", details: String(typeof e === "object" && e !== null && "message" in e ? e.message || e : e) },
            { status: 400, headers: NO_STORE_HEADERS },
        );
    }
}

export async function DELETE(
    _req: Request,
    ctx: { params: Promise<{ projectId: string }> }
) {
    const prisma = getPrisma();

    try {
        const { projectId } = await ctx.params;
        const projId = await resolveProjectId(projectId);

        if (!projId) {
            return NextResponse.json(
                {
                    error: "Project not found"
                },
                {
                    status: 404,
                    headers: NO_STORE_HEADERS
                }
            );
        }

        const body = await _req.json();
        const quotaIds = body?.quotaIds;

        if (
            !Array.isArray(quotaIds) ||
            quotaIds.length === 0
        ) {
            return NextResponse.json(
                {
                    error: "quotaIds is required"
                },
                {
                    status: 400,
                    headers: NO_STORE_HEADERS
                }
            );
        }

        const result = await prisma.projectQuota.deleteMany({
            where: {
                projectId: projId,
                id: { in: quotaIds },
            },
        });

        return NextResponse.json(
            {
                success: true,
                deletedCount: result.count,
            },
            {
                headers: NO_STORE_HEADERS
            }
        );
    }
    catch (e: unknown) {
        return NextResponse.json(
            {
                error: "Failed to delete selected quotas",
                details: String(typeof e === "object" && e !== null && "message" in e ? e.message || e : e),
            },
            {
                status: 400,
                headers: NO_STORE_HEADERS,
            }
        );
    }
}
