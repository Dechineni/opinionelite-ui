// FILE: src/app/api/projects/[projectId]/cint/route.ts
// Buy sample from Cint for this project (Project detail → Cint panel, and the
// "Send to API vendors" switch). The CPI paid to Cint is always the project's Supplier CPI.
//   GET  -> the project's Cint target groups, defaults from the project, what's missing in settings
//   POST { action: "feasibility", locale, completesGoal, loi, ir, endAt }
//   POST { action: "create", locale, countryCode, completesGoal, loi, ir, endAt, name? }  -> draft target group
//   POST { action: "launch", groupId }   -> launch the draft (async job on Cint)
//   POST { action: "refresh", groupId }  -> check the launch job / fielding run
//   POST { action: "close", groupId }    -> stop fielding (Cint marks it completed)
//   POST { action: "pause" | "resume", groupId } -> pause / resume a live target group
//   POST { action: "remove", groupId }   -> take a failed / finished / draft target group off the list
//   POST { action: "launch-all" }        -> every study country: create a target group if needed and launch it
//   POST { action: "close-all" }         -> close every live target group
export const runtime = "edge";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { isLoggedIn } from "@/lib/api-module/auth";
import { isSameOriginRequest } from "@/lib/auth/request";
import {
  cintApi,
  cintErrorText,
  cintExitLinks,
  cintLiveUrl,
  localeCountry,
  cintLocales,
  feasibilityBody,
  loadCintConfig,
  loadProjectState,
  missingSettings,
  moneyText,
  pickLocale,
  saveProjectState,
  targetGroupBody,
  type CintConfig,
  type CintGroup,
  type CintProjectState,
} from "@/lib/cint";
import { cintProfileLibrary, mapDevices, mapQualifications, type MappedCriteria } from "@/lib/cint/qualifications";

const H = { "Cache-Control": "no-store, max-age=0" };
type Ctx = { params: Promise<{ projectId: string }> };

type Project = {
  id: string;
  code: string;
  name: string;
  countryCode: string;
  languageCode: string;
  loi: number;
  ir: number;
  sampleSize: number;
  supplierCpi: any;
  endDate: Date;
  countries: { countryCode: string }[];
  desktop: boolean;
  mobile: boolean;
  tablet: boolean;
  quotasEnabled: boolean;
};

function publicOrigin(req: Request): string {
  return (
    (process.env.APP_PUBLIC_BASE_URL || "").trim() ||
    (process.env.NEXT_PUBLIC_UI_ORIGIN || "").trim() ||
    new URL(req.url).origin
  ).replace(/\/+$/, "");
}

async function loadProject(prisma: any, projectId: string): Promise<Project | null> {
  return prisma.project.findFirst({
    where: { OR: [{ id: projectId }, { code: projectId }] },
    select: {
      id: true,
      code: true,
      name: true,
      countryCode: true,
      languageCode: true,
      loi: true,
      ir: true,
      sampleSize: true,
      supplierCpi: true,
      endDate: true,
      countries: { select: { countryCode: true } },
      desktop: true,
      mobile: true,
      tablet: true,
      quotasEnabled: true,
    },
  });
}

const num = (v: unknown, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};
/** Cint is paid the project's Supplier CPI. */
const supplierCpiOf = (p: Project) => (p.supplierCpi != null ? Number(p.supplierCpi) : 0);
const studyCountries = (p: Project) =>
  [...new Set([p.countryCode, ...p.countries.map((c) => c.countryCode)].filter(Boolean).map((c) => c.toUpperCase()))];

/** Fielding window: starts in 5 minutes, ends at the chosen date (at least 2 hours ahead). */
function fieldingWindow(endAt: unknown) {
  const start = new Date(Date.now() + 5 * 60 * 1000);
  let end = new Date(String(endAt || ""));
  if (isNaN(end.getTime()) || end.getTime() < Date.now() + 2 * 3600 * 1000) end = new Date(Date.now() + 14 * 24 * 3600 * 1000);
  return { startAt: start.toISOString(), endAt: end.toISOString() };
}

const accountPath = (cfg: CintConfig) => `/demand/accounts/${encodeURIComponent(cfg.accountId)}`;
const tgPath = (cfg: CintConfig, state: CintProjectState, g: CintGroup) =>
  `${accountPath(cfg)}/projects/${encodeURIComponent(state.cintProjectId || "")}/target-groups/${encodeURIComponent(g.id)}`;
const nowIso = () => new Date().toISOString();

/** Keep the Cint supplier mapped on the project (quota = all Cint completes, CPI = Supplier CPI). */
async function ensureSupplierMap(prisma: any, origin: string, project: Project, cfg: CintConfig, quota: number, cpi: number) {
  const supplier = await prisma.supplier.findUnique({ where: { code: cfg.supplierCode }, select: { id: true } });
  if (!supplier) throw new Error(`Cint supplier ${cfg.supplierCode} not found. Click "Set up Cint supplier" in API → Cint.`);
  const links = cintExitLinks(origin);
  const supplierUrl = cintLiveUrl(origin, project.code, cfg.supplierCode).replace("[%RID%]", "[identifier]");
  const existing = await prisma.projectSupplierMap.findFirst({ where: { projectId: project.id, supplierId: supplier.id }, select: { id: true } });
  if (existing) {
    await prisma.projectSupplierMap.update({ where: { id: existing.id }, data: { quota, cpi, allowTraffic: true, supplierUrl, ...links } });
  } else {
    await prisma.projectSupplierMap.create({
      data: {
        projectId: project.id,
        supplierId: supplier.id,
        quota,
        clickQuota: Math.max(quota * 20, 100),
        cpi,
        redirectionType: "STATIC_REDIRECT",
        allowTraffic: true,
        supplierUrl,
        ...links,
      },
    });
  }
}

/** Create a draft target group (and the Cint project the first time). */
async function createGroup(
  prisma: any,
  origin: string,
  cfg: CintConfig,
  project: Project,
  state: CintProjectState,
  input: { locale: string; countryCode: string | null; completesGoal: number; loi: number; ir: number; endAt: unknown; name?: string; test?: boolean }
): Promise<CintGroup> {
  const cpi = supplierCpiOf(project);
  if (!(cpi > 0)) throw new Error("Set the project's Supplier CPI first: Cint is paid the Supplier CPI.");

  if (!state.cintProjectId) {
    let name = `${project.code} ${project.name}`.trim().slice(0, 128);
    if (name.length < 5) name = `${name} project`.slice(0, 128);
    const r = await cintApi(prisma, cfg, "POST", `${accountPath(cfg)}/projects`, {
      body: { name, project_manager_id: cfg.projectManagerId },
      idempotencyKey: crypto.randomUUID(),
    });
    if (r.status >= 400 || !r.body?.id) throw new Error(cintErrorText(r.body, r.status));
    state.cintProjectId = String(r.body.id);
    await saveProjectState(prisma, project.id, state);
  }

  const w = fieldingWindow(input.endAt);
  const g = {
    name: String(input.name || `${input.test ? "TEST " : ""}${project.code} ${input.countryCode || ""} ${input.locale}`).replace(/\s+/g, " ").trim(),
    locale: input.locale,
    completesGoal: Math.max(1, Math.round(input.completesGoal)),
    cpi,
    currency: cfg.currency,
    loi: Math.max(1, Math.round(input.loi)),
    ir: Math.max(1, Math.min(100, input.ir)),
    ...w,
  };
  // the pre-screener's qualifications, as Cint targeting for this locale
  let criteria: MappedCriteria = { profiles: [], sent: [], skipped: [] };
  try {
    const questions = await prisma.prescreenQuestion.findMany({
      where: { projectId: project.id },
      orderBy: { sortOrder: "asc" },
      select: {
        title: true, controlType: true, textType: true, textMinLength: true, textMaxLength: true,
        options: { select: { label: true, value: true, enabled: true, validate: true } },
      },
    });
    const quotas = project.quotasEnabled
      ? (
          await prisma.projectQuota.findMany({
            where: { projectId: project.id },
            select: { prescreenQuestionTitle: true, quotaName: true, targetCompletes: true },
          })
        ).map((q: any) => ({ question: String(q.prescreenQuestionTitle || ""), answer: String(q.quotaName || ""), target: Number(q.targetCompletes) || 0 }))
      : [];
    const lib = await cintProfileLibrary(prisma, cfg, input.locale);
    if (questions.length) criteria = mapQualifications(lib, questions, quotas);
    const dev = mapDevices(lib, project);
    criteria = {
      profiles: [...criteria.profiles, ...dev.profiles],
      sent: [...criteria.sent, ...dev.sent],
      skipped: [...criteria.skipped, ...dev.skipped],
    };
    // CSEC classes are worked out from our own questions: Cint can't target them
    const csecOff = await prisma.project.findUnique({ where: { id: project.id }, select: { csecTerminate: true } }).catch(() => null);
    if (csecOff?.csecTerminate?.length) criteria.skipped.push({ name: "CSEC", why: "worked out from our questions; terminated on our side" });
  } catch (e: any) {
    criteria.skipped.push({ name: "all", why: `Cint's question library couldn't be read: ${e?.message || e}` });
  }
  const r = await cintApi(prisma, cfg, "POST", `${accountPath(cfg)}/projects/${encodeURIComponent(state.cintProjectId!)}/target-groups`, {
    body: targetGroupBody(cfg, g, cintLiveUrl(origin, project.code, cfg.supplierCode, false, input.countryCode || localeCountry(input.locale)), cintLiveUrl(origin, project.code, cfg.supplierCode, true, input.countryCode || localeCountry(input.locale)), {
      testSupplier: !!input.test,
      profiles: criteria.profiles,
    }),
  });
  if (r.status >= 400 || !r.body?.id) throw new Error(cintErrorText(r.body, r.status));

  const group: CintGroup = {
    id: String(r.body.id),
    name: g.name,
    locale: g.locale,
    countryCode: input.countryCode,
    completesGoal: g.completesGoal,
    cpi,
    currency: cfg.currency,
    loi: g.loi,
    ir: g.ir,
    startAt: g.startAt,
    endAt: g.endAt,
    status: "DRAFT",
    test: !!input.test,
    criteria: criteria.sent,
    criteriaSkipped: criteria.skipped,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  state.groups.push(group);
  await saveProjectState(prisma, project.id, state);

  const totalGoal = state.groups
    .filter((x) => x.status !== "FAILED" && x.status !== "COMPLETED")
    .reduce((s, x) => s + x.completesGoal, 0);
  await ensureSupplierMap(prisma, origin, project, cfg, totalGoal, cpi);
  return group;
}

/** Check a launching / live target group on Cint. */
async function refreshGroup(prisma: any, cfg: CintConfig, state: CintProjectState, group: CintGroup) {
  if (group.status === "LAUNCHING" && group.launchJobId) {
    const r = await cintApi(prisma, cfg, "GET", `${tgPath(cfg, state, group)}/fielding-run-jobs/launch-from-draft/${encodeURIComponent(group.launchJobId)}`);
    const st = String(r.body?.status || "").toLowerCase();
    if (r.status < 400 && st === "completed") {
      group.status = "LIVE";
      group.fieldingRunId = r.body?.created_fielding_run_id ? String(r.body.created_fielding_run_id) : group.fieldingRunId ?? null;
      group.lastError = null;
    } else if (r.status < 400 && st === "failed") {
      group.status = "FAILED";
      const fr = r.body?.failure_reason;
      group.lastError = `Launch failed: ${fr?.code || ""} ${fr?.description || ""}`.trim();
    } else if (r.status >= 400) {
      group.lastError = cintErrorText(r.body, r.status);
    }
  } else if (group.fieldingRunId && (group.status === "LIVE" || group.status === "PAUSED")) {
    const r = await cintApi(prisma, cfg, "GET", `${tgPath(cfg, state, group)}/fielding-runs/${encodeURIComponent(group.fieldingRunId)}`);
    if (r.status < 400) {
      const st = String(r.body?.status || "").toLowerCase();
      if (st === "live") group.status = "LIVE";
      else if (st === "paused") group.status = "PAUSED";
      else if (st === "completed" || st === "closed") group.status = "COMPLETED";
      group.lastError = null;
    } else {
      group.lastError = cintErrorText(r.body, r.status);
    }
  }
  group.updatedAt = nowIso();
}

/** Launch a draft (or failed) target group. */
async function launchGroup(prisma: any, cfg: CintConfig, state: CintProjectState, group: CintGroup) {
  if (group.status !== "DRAFT" && group.status !== "FAILED") throw new Error(`Target group is ${group.status.toLowerCase()}, not a draft.`);
  const key = crypto.randomUUID();
  const endAt = new Date(group.endAt).getTime() > Date.now() + 2 * 3600 * 1000 ? group.endAt : fieldingWindow(null).endAt;
  const r = await cintApi(prisma, cfg, "POST", `${tgPath(cfg, state, group)}/fielding-run-jobs/launch-from-draft`, {
    body: { end_fielding_at: endAt },
    idempotencyKey: key,
  });
  if (r.status >= 400) {
    group.lastError = cintErrorText(r.body, r.status);
    group.updatedAt = nowIso();
    throw new Error(group.lastError);
  }
  const loc = r.headers.get("location") || "";
  group.launchJobId = loc.split("/").filter(Boolean).pop() || key;
  group.status = "LAUNCHING";
  group.lastError = null;
  await refreshGroup(prisma, cfg, state, group);
}

/** Pause or resume a live target group (read the fielding run's ETag, then POST with If-Match). */
async function pauseResumeGroup(prisma: any, cfg: CintConfig, state: CintProjectState, group: CintGroup, op: "pause" | "resume") {
  if (!group.fieldingRunId) throw new Error("This target group has not gone live.");
  const path = `${tgPath(cfg, state, group)}/fielding-runs/${encodeURIComponent(group.fieldingRunId)}`;
  const run = await cintApi(prisma, cfg, "GET", path);
  if (run.status >= 400) throw new Error(cintErrorText(run.body, run.status));
  const etag = run.headers.get("etag") || (run.body?.version != null ? `W/"${run.body.version}"` : "");
  const r = await cintApi(prisma, cfg, "POST", `${path}/${op}`, { headers: etag ? { "If-Match": etag } : {} });
  if (r.status >= 400) throw new Error(cintErrorText(r.body, r.status));
  group.status = op === "pause" ? "PAUSED" : "LIVE";
  group.lastError = null;
  group.updatedAt = nowIso();
}

/** Close a live target group (two steps: read the fielding run's ETag, then complete it). */
async function closeGroup(prisma: any, cfg: CintConfig, state: CintProjectState, group: CintGroup) {
  if (!group.fieldingRunId) throw new Error("This target group has not gone live.");
  const path = `${tgPath(cfg, state, group)}/fielding-runs/${encodeURIComponent(group.fieldingRunId)}`;
  const run = await cintApi(prisma, cfg, "GET", path);
  if (run.status >= 400) throw new Error(cintErrorText(run.body, run.status));
  const etag = run.headers.get("etag") || (run.body?.version != null ? `W/"${run.body.version}"` : "");
  const r = await cintApi(prisma, cfg, "POST", `${path}/complete`, { headers: etag ? { "If-Match": etag } : {} });
  if (r.status >= 400) throw new Error(cintErrorText(r.body, r.status));
  group.status = "COMPLETED";
  group.lastError = null;
  group.updatedAt = nowIso();
}

export async function GET(req: Request, ctx: Ctx) {
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: H });
  const { projectId } = await ctx.params;
  const prisma = getPrisma();
  const project = await loadProject(prisma, projectId);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404, headers: H });
  const cfg = await loadCintConfig(prisma);
  const state = await loadProjectState(prisma, project.id);
  return NextResponse.json(
    {
      state,
      missing: missingSettings(cfg),
      currency: cfg.currency,
      defaults: {
        name: `${project.code} ${project.name}`.slice(0, 120),
        countries: studyCountries(project),
        languageCode: project.languageCode,
        loi: project.loi,
        ir: project.ir,
        completesGoal: project.sampleSize,
        cpi: supplierCpiOf(project) || null,
        endAt: project.endDate,
      },
      liveUrl: cfg.supplierCode ? cintLiveUrl(publicOrigin(req), project.code, cfg.supplierCode) : null,
    },
    { headers: H }
  );
}

export async function POST(req: Request, ctx: Ctx) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403, headers: H });
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: H });
  const { projectId } = await ctx.params;
  const prisma = getPrisma();
  const project = await loadProject(prisma, projectId);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404, headers: H });
  const cfg = await loadCintConfig(prisma);
  const b: any = await req.json().catch(() => ({}));
  const miss = missingSettings(cfg);
  // a feasibility check only needs the sign-in, account and business unit
  const needed = b?.action === "feasibility" ? miss.api.filter((m) => !/project manager|supplier/i.test(m)) : miss.api;
  if (needed.length) {
    return NextResponse.json({ ok: false, notSetUp: true, error: `Cint settings missing: ${needed.join(", ")}` }, { status: 200, headers: H });
  }

  const origin = publicOrigin(req);
  const state = await loadProjectState(prisma, project.id);

  try {
    /* ---------------- feasibility ---------------- */
    if (b.action === "feasibility") {
      const body = feasibilityBody(cfg, {
        locale: String(b.locale || ""),
        completesGoal: Math.max(1, Math.round(num(b.completesGoal, project.sampleSize))),
        loi: Math.max(1, Math.round(num(b.loi, project.loi))),
        ir: Math.max(1, Math.min(100, num(b.ir, project.ir))),
        cpi: supplierCpiOf(project) || null,
        currency: cfg.currency,
        ...fieldingWindow(b.endAt),
      });
      const r = await cintApi(prisma, cfg, "POST", `${accountPath(cfg)}/target-groups/calculate-feasibility`, { body });
      if (r.status >= 400) return NextResponse.json({ ok: false, error: cintErrorText(r.body, r.status) }, { headers: H });
      const f = r.body || {};
      return NextResponse.json(
        {
          ok: true,
          suggestedPrice: moneyText(f.suggested_price),
          priceRange: f.suggested_price_range ? [moneyText(f.suggested_price_range.min), moneyText(f.suggested_price_range.max)] : null,
          completesRange: f.suggested_filling_goal_range ? [f.suggested_filling_goal_range.min, f.suggested_filling_goal_range.max] : null,
          raw: f,
        },
        { headers: H }
      );
    }

    /* ---------------- create a draft ---------------- */
    if (b.action === "create") {
      const locale = String(b.locale || "").trim();
      if (!locale) return NextResponse.json({ error: "Choose a Cint locale (country + language)." }, { status: 400, headers: H });
      const group = await createGroup(prisma, origin, cfg, project, state, {
        locale,
        countryCode: b.countryCode ? String(b.countryCode).toUpperCase() : null,
        completesGoal: num(b.completesGoal, project.sampleSize),
        loi: num(b.loi, project.loi),
        ir: num(b.ir, project.ir),
        endAt: b.endAt || project.endDate,
        name: b.name,
        test: !!b.test,
      });
      return NextResponse.json({ ok: true, group, state }, { headers: H });
    }

    /* ---------------- launch on every study country (API switch on) ---------------- */
    if (b.action === "launch-all") {
      const countries = studyCountries(project);
      const results: { country: string; status: string; error?: string }[] = [];
      let locales: Awaited<ReturnType<typeof cintLocales>> = [];
      try {
        locales = await cintLocales(prisma, cfg);
      } catch (e: any) {
        return NextResponse.json({ ok: false, error: `Could not load Cint locales: ${e?.message || e}` }, { headers: H });
      }
      // multi-country: the sample size is split across the countries
      const perCountry = Math.max(1, Math.ceil(project.sampleSize / Math.max(1, countries.length)));
      for (const cc of countries) {
        try {
          let group = state.groups.find((g) => g.countryCode === cc && !g.test && g.status !== "COMPLETED" && g.status !== "FAILED");
          if (group && (group.status === "LIVE" || group.status === "LAUNCHING" || group.status === "PAUSED")) {
            results.push({ country: cc, status: group.status });
            continue;
          }
          if (!group) {
            const locale = pickLocale(locales, cc, project.languageCode);
            if (!locale) {
              results.push({ country: cc, status: "SKIPPED", error: "Cint has no locale for this country" });
              continue;
            }
            group = await createGroup(prisma, origin, cfg, project, state, {
              locale,
              countryCode: cc,
              completesGoal: perCountry,
              loi: project.loi,
              ir: project.ir,
              endAt: project.endDate,
            });
          }
          await launchGroup(prisma, cfg, state, group);
          results.push({ country: cc, status: group.status });
        } catch (e: any) {
          results.push({ country: cc, status: "ERROR", error: String(e?.message || e) });
        }
      }
      await saveProjectState(prisma, project.id, state);
      return NextResponse.json({ ok: results.every((r) => r.status !== "ERROR"), results, state }, { headers: H });
    }

    /* ---------------- close everything (API switch off) ---------------- */
    if (b.action === "close-all") {
      const results: { country: string | null; status: string; error?: string }[] = [];
      for (const g of state.groups) {
        if (g.test || (g.status !== "LIVE" && g.status !== "PAUSED")) continue;
        try {
          await closeGroup(prisma, cfg, state, g);
          results.push({ country: g.countryCode, status: g.status });
        } catch (e: any) {
          results.push({ country: g.countryCode, status: "ERROR", error: String(e?.message || e) });
        }
      }
      await saveProjectState(prisma, project.id, state);
      return NextResponse.json({ ok: results.every((r) => r.status !== "ERROR"), results, state }, { headers: H });
    }

    /* ---------------- one target group ---------------- */
    const group = state.groups.find((g) => g.id === String(b?.groupId || ""));
    if (!group) return NextResponse.json({ error: "Target group not found on this project" }, { status: 404, headers: H });

    // take a failed / finished / unused draft off the list (nothing changes on Cint)
    if (b.action === "remove") {
      if (group.status === "LIVE" || group.status === "PAUSED" || group.status === "LAUNCHING") {
        return NextResponse.json({ error: "Close it first: this target group is still running on Cint." }, { status: 400, headers: H });
      }
      state.groups = state.groups.filter((g) => g.id !== group.id);
      await saveProjectState(prisma, project.id, state);
      return NextResponse.json({ ok: true, state }, { headers: H });
    }

    if (b.action === "launch") {
      try {
        await launchGroup(prisma, cfg, state, group);
      } finally {
        await saveProjectState(prisma, project.id, state);
      }
      return NextResponse.json({ ok: true, group, state }, { headers: H });
    }
    if (b.action === "refresh") {
      await refreshGroup(prisma, cfg, state, group);
      await saveProjectState(prisma, project.id, state);
      return NextResponse.json({ ok: !group.lastError, error: group.lastError || undefined, group, state }, { headers: H });
    }
    if (b.action === "pause" || b.action === "resume") {
      await pauseResumeGroup(prisma, cfg, state, group, b.action);
      await saveProjectState(prisma, project.id, state);
      return NextResponse.json({ ok: true, group, state }, { headers: H });
    }
    if (b.action === "close") {
      await closeGroup(prisma, cfg, state, group);
      await saveProjectState(prisma, project.id, state);
      return NextResponse.json({ ok: true, group, state }, { headers: H });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400, headers: H });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e), state }, { headers: H });
  }
}
