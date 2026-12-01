// FILE: src/lib/api-module/router-db.ts
// Database side of the router: loading questions, candidates and suppliers.

import type { PrismaClient } from "@prisma/client";
import { MIN_ROUTER_CPI, type RouterCandidate, type RouterOption } from "./router";
import type { TargetingRules } from "./targeting";

export type PublicQuestion = {
  slot: number;
  slotKey: string;
  text: string;
  controlType: "number" | "single" | "multi";
  options: RouterOption[];
  shownTo: "all" | "employed";
  providerQuestionId: string | null;
};

export async function loadRouterQuestions(prisma: PrismaClient, locale: string) {
  const rows = await prisma.routerQuestion.findMany({
    where: { locale },
    orderBy: { slot: "asc" },
  });
  return rows;
}

export function toPublicQuestions(
  rows: Awaited<ReturnType<typeof loadRouterQuestions>>
): PublicQuestion[] {
  return rows
    .filter((r) => r.available)
    .map((r) => ({
      slot: r.slot,
      slotKey: r.slotKey,
      text: r.questionText || r.slotKey,
      controlType: (r.controlType as PublicQuestion["controlType"]) || "single",
      options: r.controlType === "number" ? [] : safeJson<RouterOption[]>(r.optionsJson, []),
      shownTo: (r.shownTo as PublicQuestion["shownTo"]) || "all",
      providerQuestionId: r.providerQuestionId,
    }));
}

export function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Live API surveys in a country that this respondent has not tried yet,
 * with how many respondents the router sent to each in the last 24 hours.
 */
export async function loadCandidates(
  prisma: PrismaClient,
  args: { countryCode: string; supplierCode: string; rid: string }
): Promise<RouterCandidate[]> {
  const rows = await prisma.apiSurveySelection.findMany({
    where: {
      countryCode: args.countryCode,
      isLive: true,
      project: { status: "ACTIVE" },
    },
    select: {
      cpi: true,
      targetingRulesJson: true,
      project: {
        select: {
          id: true,
          code: true,
          projectCpi: true,
          mobile: true,
          tablet: true,
          desktop: true,
        },
      },
    },
  });

  const projects = rows
    .filter((r) => r.project && Number(r.project.projectCpi ?? r.cpi) >= MIN_ROUTER_CPI)
    .map((r) => r.project!);
  const ids = projects.map((p) => p.id);
  if (ids.length === 0) return [];

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [tried, recent] = await Promise.all([
    prisma.supplierEntry.findMany({
      where: {
        projectId: { in: ids },
        supplierCode: args.supplierCode,
        externalId: args.rid,
      },
      select: { projectId: true },
    }),
    prisma.routerSession.groupBy({
      by: ["projectId"],
      where: { projectId: { in: ids }, routedAt: { gte: since } },
      _count: { _all: true },
    }),
  ]);

  const triedSet = new Set(tried.map((t) => t.projectId));
  const recentBy = new Map(recent.map((g) => [String(g.projectId), g._count._all]));

  return rows
    .filter((r) => r.project && !triedSet.has(r.project.id))
    .map((r) => ({
      projectId: r.project!.id,
      projectCode: r.project!.code,
      cpi: Number(r.project!.projectCpi ?? r.cpi) || 0,
      rules: safeJson<TargetingRules>(r.targetingRulesJson, { layers: [] }),
      mobile: r.project!.mobile,
      tablet: r.project!.tablet,
      desktop: r.project!.desktop,
      recent24h: recentBy.get(r.project!.id) ?? 0,
    }))
    .filter((c) => c.cpi >= MIN_ROUTER_CPI);
}

/** Vendor payout for one complete. null = no rate set. */
export function vendorPayout(
  rs: { payoutType: string; payoutValue: unknown } | null | undefined,
  clientCpi: number
): number | null {
  if (!rs) return null;
  const v = Number(rs.payoutValue) || 0;
  if (v <= 0) return null;
  return rs.payoutType === "PERCENT" ? Math.round(clientCpi * v) / 100 : v;
}
