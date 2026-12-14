// FILE: src/lib/api-module/sync.ts
//
// Automatic launch of client API surveys (Toluna today).
//
// For one client + one country:
//   1. read every live survey/quota from the client API
//   2. create a project for each new one (no quotas, prescreen off — the
//      router does the screening), or update LOI / IR / CPI / sample / devices
//      / targeting when they change
//   3. close (INACTIVE) auto-created projects the client no longer lists
//
// Each call does a limited number of database writes (Cloudflare limits
// sub-requests per request). When it runs out it returns done:false and the
// caller simply calls again; already-synced surveys cost no writes.

import type { PrismaClient } from "@prisma/client";
import {
  fetchTolunaQuotas,
  fetchTolunaReferenceBundle,
  resolveTolunaPanelGuid,
  TOLUNA_EXTRA_CULTURES,
  type TolunaClientConfig,
  type TolunaQuota,
  type TolunaSurvey,
} from "@/lib/providers/toluna";
import {
  buildTolunaTargetingRules,
  isB2BTargeting,
  parseMoney,
  summarizeTargeting,
  tolunaDevices,
} from "./targeting";

/** Countries the Toluna integration supports (one panel GUID each). */
export const TOLUNA_COUNTRIES = ["US", "CA", "GB", "IN", "BR", ...Object.keys(TOLUNA_EXTRA_CULTURES)] as string[];

export { MIN_ROUTER_CPI } from "./router";

const DEFAULT_WRITE_BUDGET = 40;
const PROJECT_DAYS = 30;

export const API_CLIENT_SELECT = {
  id: true,
  code: true,
  name: true,
  providerType: true,
  apiUrl: true,
  apiKey: true,
  memberApiUrl: true,
  refDataUrl: true,
  partnerAuthKey: true,
  partnerGuid: true,
  panelGuidEnUs: true,
  panelGuidEnGb: true,
  panelGuidEnCa: true,
  panelGuidEnIn: true,
  panelGuidPtBr: true,
  panelGuidsJson: true,
} as const;

export type ApiClientRow = TolunaClientConfig & { providerType: string | null };

/** Countries this client is configured for (has a panel GUID). */
export function clientCountries(client: ApiClientRow): string[] {
  if (String(client.providerType || "").toLowerCase() !== "toluna") return [];
  return TOLUNA_COUNTRIES.filter((cc) => !!resolveTolunaPanelGuid(cc, client));
}

export type DesiredSurvey = {
  surveyCode: string;
  quotaId: string;
  surveyName: string;
  remaining: number;
  loi: number;
  ir: number;
  cpi: number;
  mobile: boolean;
  tablet: boolean;
  desktop: boolean;
  isB2B: boolean;
  targetingRulesJson: string;
  targetingJson: string;
  rawSurveyJson: string;
};

/** Flatten the client API response to one row per survey + quota. */
export function toDesiredSurveys(
  surveys: TolunaSurvey[],
  refBundle: Parameters<typeof buildTolunaTargetingRules>[1]
): DesiredSurvey[] {
  const out: DesiredSurvey[] = [];

  for (const survey of surveys) {
    const surveyCode = String(survey.SurveyID ?? "").trim();
    if (!surveyCode) continue;

    const quotas: TolunaQuota[] = Array.isArray(survey.Quotas) ? survey.Quotas : [];
    const devices = tolunaDevices(survey);
    const loi = Math.max(1, Math.round(Number(survey.LOI) || 0));
    const irNum = Number(survey.IR);
    const ir = Number.isFinite(irNum) ? irNum : 0;
    const cpi = parseMoney(survey.Price?.Amount);

    for (const quota of quotas) {
      const quotaId = String(quota.QuotaID ?? "").trim();
      if (!quotaId) continue;

      const rules = buildTolunaTargetingRules(quota, refBundle);
      const remainingRaw = Number(
        quota.EstimatedCompletesRemaining ?? quota.CompletesRequired
      );

      out.push({
        surveyCode,
        quotaId,
        surveyName: String(survey.SurveyName ?? "").trim() || surveyCode,
        remaining: Number.isFinite(remainingRaw) ? Math.max(0, Math.round(remainingRaw)) : 0,
        loi,
        ir,
        cpi,
        ...devices,
        isB2B: isB2BTargeting(rules),
        targetingRulesJson: JSON.stringify(rules),
        targetingJson: JSON.stringify(summarizeTargeting(rules)),
        rawSurveyJson: JSON.stringify({ ...survey, Quotas: [quota] }),
      });
    }
  }

  return out;
}

export type SyncResult = {
  clientId: string;
  countryCode: string;
  runId: string;
  done: boolean;
  surveysSeen: number;
  created: number;
  updated: number;
  closed: number;
  error?: string;
};

function languageFor(countryCode: string) {
  if (countryCode === "BR") return "por";
  return TOLUNA_EXTRA_CULTURES[countryCode]?.language || "eng";
}

function addDays(d: Date, days: number) {
  return new Date(d.getTime() + days * 24 * 60 * 60 * 1000);
}

export async function syncClientCountry(args: {
  prisma: PrismaClient;
  client: ApiClientRow;
  countryCode: string;
  trigger?: string;
  runId?: string | null;
  writeBudget?: number;
  /** create new projects live (true) or paused (false) */
  autoLaunch?: boolean;
  /** pause projects that disappear from the client's list */
  pauseMissing?: boolean;
}): Promise<SyncResult> {
  const { prisma, client } = args;
  const autoLaunch = args.autoLaunch !== false;
  const pauseMissing = args.pauseMissing !== false;
  const countryCode = String(args.countryCode || "").trim().toUpperCase();
  let budget = Math.max(5, args.writeBudget ?? DEFAULT_WRITE_BUDGET);

  // One run row per sync; continuation calls pass the same runId.
  let runId = String(args.runId || "").trim();
  if (runId) {
    const existing = await prisma.apiSyncRun.findUnique({
      where: { id: runId },
      select: { id: true },
    });
    if (!existing) runId = "";
  }
  if (!runId) {
    const run = await prisma.apiSyncRun.create({
      data: {
        clientId: client.id,
        countryCode,
        trigger: args.trigger || "manual",
      },
      select: { id: true },
    });
    runId = run.id;
    budget -= 1;
  }

  const counts = { created: 0, updated: 0, closed: 0 };

  try {
    const [quotasJson, refBundle] = await Promise.all([
      fetchTolunaQuotas({ client, countryCode }),
      fetchTolunaReferenceBundle({ client, countryCode }).catch((err) => {
        console.error("[api-sync] reference data error:", err);
        return null;
      }),
    ]);

    const surveys = Array.isArray(quotasJson.Surveys) ? quotasJson.Surveys : [];
    const desired = toDesiredSurveys(surveys, refBundle);

    const existing = await prisma.apiSurveySelection.findMany({
      where: { clientId: client.id, countryCode },
      select: {
        id: true,
        surveyCode: true,
        quotaId: true,
        projectId: true,
        autoCreated: true,
        isLive: true,
        isB2B: true,
        cpi: true,
        loi: true,
        ir: true,
        quota: true,
        targetingRulesJson: true,
        mobileAllowed: true,
        tabletAllowed: true,
        desktopAllowed: true,
        project: {
          select: {
            id: true,
            status: true,
            loi: true,
            ir: true,
            sampleSize: true,
            projectCpi: true,
            mobile: true,
            tablet: true,
            desktop: true,
          },
        },
      },
    });

    type ExistingRow = (typeof existing)[number];
    const byKey = new Map<string, ExistingRow>(
      existing.map((e): [string, ExistingRow] => [`${e.surveyCode}::${e.quotaId}`, e])
    );
    const now = new Date();
    let outOfBudget = false;

    // ---------- surveys the client no longer lists -> close FIRST, on every call.
    // `desired` is the client's complete current list (fetched above), so this
    // does not need to wait for all updates; for a big country (thousands of
    // quota changes) waiting could mean closed surveys stay live in the router.
    // An empty list is treated as a glitch, never as "everything closed".
    if (pauseMissing && desired.length > 0) {
      const liveKeys = new Set(desired.map((d) => `${d.surveyCode}::${d.quotaId}`));
      const gone = existing.filter(
        (e) => e.isLive && !liveKeys.has(`${e.surveyCode}::${e.quotaId}`)
      );

      if (gone.length > 0) {
        // single SQL statements: updateMany is avoided on the Neon HTTP adapter
        const goneIds = gone.map((g) => g.id);
        await prisma.$executeRaw`UPDATE "ApiSurveySelection" SET "isLive" = false, "closedAt" = ${now}, "updatedAt" = ${now} WHERE "id" = ANY(${goneIds}::text[])`;

        const autoProjectIds = gone
          .filter((g) => g.autoCreated && g.project?.status === "ACTIVE")
          .map((g) => g.project!.id);

        if (autoProjectIds.length > 0) {
          await prisma.$executeRaw`UPDATE "Project" SET "status" = 'INACTIVE', "updatedAt" = ${now} WHERE "id" = ANY(${autoProjectIds}::text[])`;
        }
        counts.closed += gone.length;
        budget -= 2;

        // the rows just closed are not live any more for the loop below
        for (const g of gone) g.isLive = false;
      }
    }

    for (const d of desired) {
      if (budget <= 2) {
        outOfBudget = true;
        break;
      }

      const key = `${d.surveyCode}::${d.quotaId}`;
      const row = byKey.get(key);
      const selectionData = {
        providerType: "toluna",
        surveyName: d.surveyName,
        quota: String(d.remaining),
        loi: String(d.loi),
        ir: `${d.ir}%`,
        cpi: d.cpi.toFixed(2),
        targetingJson: d.targetingJson,
        targetingRulesJson: d.targetingRulesJson,
        rawSurveyJson: d.rawSurveyJson,
        isB2B: d.isB2B,
        isLive: true,
        closedAt: null,
        mobileAllowed: d.mobile,
        tabletAllowed: d.tablet,
        desktopAllowed: d.desktop,
        lastSyncedAt: now,
      };

      // ---------- new survey (or a saved selection that never became a project)
      if (!row || !row.project) {
        const project = await prisma.project.create({
          data: {
            clientId: client.id,
            name: `${d.surveyCode}-${countryCode}-${d.quotaId}`,
            surveyName: d.surveyName,
            managerEmail: "API Sync",
            category: "API Survey",
            projectType: "API",
            status: autoLaunch ? "ACTIVE" : "INACTIVE",
            countryCode,
            languageCode: languageFor(countryCode),
            currency: "USD",
            loi: d.loi,
            ir: d.ir,
            sampleSize: Math.max(1, d.remaining),
            clickQuota: Math.max(100, d.remaining * 50),
            projectCpi: d.cpi.toFixed(2),
            startDate: now,
            endDate: addDays(now, PROJECT_DAYS),
            quotasEnabled: false, // never set quotas on API projects
            preScreen: false, // the router pre-screener does the screening
            mobile: d.mobile,
            tablet: d.tablet,
            desktop: d.desktop,
          },
          select: { id: true },
        });
        budget -= 1;

        if (row) {
          await prisma.apiSurveySelection.update({
            where: { id: row.id },
            data: { ...selectionData, projectId: project.id, autoCreated: true },
          });
        } else {
          await prisma.apiSurveySelection.create({
            data: {
              ...selectionData,
              clientId: client.id,
              countryCode,
              surveyCode: d.surveyCode,
              quotaId: d.quotaId,
              projectId: project.id,
              autoCreated: true,
            },
          });
        }
        budget -= 1;
        counts.created += 1;
        continue;
      }

      // ---------- existing survey: write only when something changed
      const p = row.project;
      const selectionChanged =
        !row.isLive ||
        row.isB2B !== d.isB2B ||
        row.cpi !== d.cpi.toFixed(2) ||
        row.loi !== String(d.loi) ||
        row.ir !== `${d.ir}%` ||
        row.quota !== String(d.remaining) ||
        row.targetingRulesJson !== d.targetingRulesJson ||
        row.mobileAllowed !== d.mobile ||
        row.tabletAllowed !== d.tablet ||
        row.desktopAllowed !== d.desktop;

      // Only auto-created projects are kept in step with the client API;
      // projects someone created by hand are left exactly as they are.
      const projectChanged =
        row.autoCreated &&
        (p.loi !== d.loi ||
          p.ir !== d.ir ||
          p.sampleSize !== Math.max(1, d.remaining) ||
          Number(p.projectCpi) !== d.cpi ||
          p.mobile !== d.mobile ||
          p.tablet !== d.tablet ||
          p.desktop !== d.desktop ||
          (!row.isLive && p.status === "INACTIVE"));

      if (selectionChanged) {
        await prisma.apiSurveySelection.update({
          where: { id: row.id },
          data: selectionData,
        });
        budget -= 1;
      }

      if (projectChanged) {
        await prisma.project.update({
          where: { id: p.id },
          data: {
            loi: d.loi,
            ir: d.ir,
            sampleSize: Math.max(1, d.remaining),
            projectCpi: d.cpi.toFixed(2),
            mobile: d.mobile,
            tablet: d.tablet,
            desktop: d.desktop,
            // re-open a project the sync closed earlier, if the client re-listed it
            ...(!row.isLive && p.status === "INACTIVE" ? { status: "ACTIVE" as const } : {}),
          },
        });
        budget -= 1;
      }

      if (selectionChanged || projectChanged) counts.updated += 1;
    }

    const done = !outOfBudget;

    await prisma.apiSyncRun.update({
      where: { id: runId },
      data: {
        surveysSeen: desired.length,
        created: { increment: counts.created },
        updated: { increment: counts.updated },
        closed: { increment: counts.closed },
        ...(done ? { status: "DONE", finishedAt: new Date() } : {}),
      },
    });

    return {
      clientId: client.id,
      countryCode,
      runId,
      done,
      surveysSeen: desired.length,
      ...counts,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await prisma.apiSyncRun
      .update({
        where: { id: runId },
        data: { status: "FAILED", error: message.slice(0, 1000), finishedAt: new Date() },
      })
      .catch(() => undefined);

    return {
      clientId: client.id,
      countryCode,
      runId,
      done: true,
      surveysSeen: 0,
      ...counts,
      error: message,
    };
  }
}
