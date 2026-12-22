// FILE: src/app/api/projects/[projectId]/cint/route.ts
// Buy sample from Cint for this project (Project detail → Cint panel).
//   GET  -> the project's Cint target groups, defaults from the project, what's missing in settings
//   POST { action: "feasibility", locale, completesGoal, loi, ir, cpi?, endAt }
//   POST { action: "create", locale, countryCode, completesGoal, cpi, loi, ir, endAt, name? }  -> draft target group
//   POST { action: "launch", groupId }   -> launch the draft (async job on Cint)
//   POST { action: "refresh", groupId }  -> check the launch job / fielding run
//   POST { action: "close", groupId }    -> stop fielding (Cint marks it completed)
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
  feasibilityBody,
  loadCintConfig,
  loadProjectState,
  missingSettings,
  moneyText,
  saveProjectState,
  targetGroupBody,
  type CintConfig,
  type CintGroup,
} from "@/lib/cint";

const H = { "Cache-Control": "no-store, max-age=0" };
type Ctx = { params: Promise<{ projectId: string }> };

function publicOrigin(req: Request): string {
  return (
    (process.env.APP_PUBLIC_BASE_URL || "").trim() ||
    (process.env.NEXT_PUBLIC_UI_ORIGIN || "").trim() ||
    new URL(req.url).origin
  ).replace(/\/+$/, "");
}

async function loadProject(prisma: any, projectId: string) {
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
    },
  });
}

const num = (v: unknown, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};
/** Fielding window: starts in 5 minutes, ends at the chosen date (at least 2 hours ahead). */
function fieldingWindow(endAt: unknown) {
  const start = new Date(Date.now() + 5 * 60 * 1000);
  let end = new Date(String(endAt || ""));
  if (isNaN(end.getTime()) || end.getTime() < Date.now() + 2 * 3600 * 1000) end = new Date(Date.now() + 14 * 24 * 3600 * 1000);
  return { startAt: start.toISOString(), endAt: end.toISOString() };
}

const accountPath = (cfg: CintConfig) => `/demand/accounts/${encodeURIComponent(cfg.accountId)}`;

/** Keep the Cint supplier mapped on the project (quota = all Cint completes, CPI = Cint CPI). */
async function ensureSupplierMap(prisma: any, req: Request, projectId: string, projectCode: string, cfg: CintConfig, quota: number, cpi: number) {
  const supplier = await prisma.supplier.findUnique({ where: { code: cfg.supplierCode }, select: { id: true } });
  if (!supplier) throw new Error(`Cint supplier ${cfg.supplierCode} not found. Click "Set up Cint supplier" in API → Cint.`);
  const links = cintExitLinks(publicOrigin(req));
  const supplierUrl = cintLiveUrl(publicOrigin(req), projectCode, cfg.supplierCode).replace("[%RID%]", "[identifier]");
  const existing = await prisma.projectSupplierMap.findFirst({ where: { projectId, supplierId: supplier.id }, select: { id: true } });
  if (existing) {
    await prisma.projectSupplierMap.update({
      where: { id: existing.id },
      data: { quota, cpi, allowTraffic: true, supplierUrl, ...links },
    });
  } else {
    await prisma.projectSupplierMap.create({
      data: {
        projectId,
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

export async function GET(req: Request, ctx: Ctx) {
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: H });
  const { projectId } = await ctx.params;
  const prisma = getPrisma();
  const project = await loadProject(prisma, projectId);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404, headers: H });
  const cfg = await loadCintConfig(prisma);
  const state = await loadProjectState(prisma, project.id);
  const countries = [project.countryCode, ...project.countries.map((c: any) => c.countryCode)].filter(Boolean);
  return NextResponse.json(
    {
      state,
      missing: missingSettings(cfg),
      currency: cfg.currency,
      defaults: {
        name: `${project.code} ${project.name}`.slice(0, 120),
        countries: [...new Set(countries.map((c: string) => c.toUpperCase()))],
        languageCode: project.languageCode,
        loi: project.loi,
        ir: project.ir,
        completesGoal: project.sampleSize,
        cpi: project.supplierCpi != null ? Number(project.supplierCpi) : null,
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
  if (needed.length) return NextResponse.json({ error: `Cint settings missing: ${needed.join(", ")}` }, { status: 400, headers: H });

  const state = await loadProjectState(prisma, project.id);
  const now = () => new Date().toISOString();
  const findGroup = () => state.groups.find((g) => g.id === String(b?.groupId || ""));

  try {
    /* ---------------- feasibility ---------------- */
    if (b.action === "feasibility") {
      const w = fieldingWindow(b.endAt);
      const body = feasibilityBody(cfg, {
        locale: String(b.locale || ""),
        completesGoal: Math.max(1, Math.round(num(b.completesGoal, project.sampleSize))),
        loi: Math.max(1, Math.round(num(b.loi, project.loi))),
        ir: Math.max(1, Math.min(100, num(b.ir, project.ir))),
        cpi: b.cpi ? num(b.cpi, 0) : null,
        currency: cfg.currency,
        ...w,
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

    /* ---------------- create a draft target group ---------------- */
    if (b.action === "create") {
      const locale = String(b.locale || "").trim();
      if (!locale) return NextResponse.json({ error: "Choose a Cint locale (country + language)." }, { status: 400, headers: H });
      const cpi = num(b.cpi, 0);
      if (!(cpi > 0)) return NextResponse.json({ error: "Enter the CPI to pay Cint." }, { status: 400, headers: H });
      const completesGoal = Math.max(1, Math.round(num(b.completesGoal, project.sampleSize)));
      const w = fieldingWindow(b.endAt);

      // 1) a Cint project for this Opinion Elite project (once)
      if (!state.cintProjectId) {
        let name = `${project.code} ${project.name}`.trim().slice(0, 128);
        if (name.length < 5) name = `${name} project`.slice(0, 128);
        const r = await cintApi(prisma, cfg, "POST", `${accountPath(cfg)}/projects`, {
          body: { name, project_manager_id: cfg.projectManagerId },
          idempotencyKey: crypto.randomUUID(),
        });
        if (r.status >= 400 || !r.body?.id) return NextResponse.json({ ok: false, error: cintErrorText(r.body, r.status) }, { headers: H });
        state.cintProjectId = String(r.body.id);
        await saveProjectState(prisma, project.id, state);
      }

      // 2) the target group (draft)
      const g = {
        name: String(b.name || `${project.code} ${String(b.countryCode || "").toUpperCase()} ${locale}`).trim(),
        locale,
        completesGoal,
        cpi,
        currency: cfg.currency,
        loi: Math.max(1, Math.round(num(b.loi, project.loi))),
        ir: Math.max(1, Math.min(100, num(b.ir, project.ir))),
        ...w,
      };
      const live = cintLiveUrl(publicOrigin(req), project.code, cfg.supplierCode);
      const test = cintLiveUrl(publicOrigin(req), project.code, cfg.supplierCode, true);
      const r = await cintApi(prisma, cfg, "POST", `${accountPath(cfg)}/projects/${encodeURIComponent(state.cintProjectId!)}/target-groups`, {
        body: targetGroupBody(cfg, g, live, test),
      });
      if (r.status >= 400 || !r.body?.id) return NextResponse.json({ ok: false, error: cintErrorText(r.body, r.status) }, { headers: H });

      const group: CintGroup = {
        id: String(r.body.id),
        name: g.name,
        locale,
        countryCode: b.countryCode ? String(b.countryCode).toUpperCase() : null,
        completesGoal,
        cpi,
        currency: cfg.currency,
        loi: g.loi,
        ir: g.ir,
        startAt: g.startAt,
        endAt: g.endAt,
        status: "DRAFT",
        createdAt: now(),
        updatedAt: now(),
      };
      state.groups.push(group);
      await saveProjectState(prisma, project.id, state);

      // 3) Cint mapped as a supplier on the project
      const totalGoal = state.groups.filter((x) => x.status !== "FAILED").reduce((s, x) => s + x.completesGoal, 0);
      await ensureSupplierMap(prisma, req, project.id, project.code, cfg, totalGoal, cpi);

      return NextResponse.json({ ok: true, group, state }, { headers: H });
    }

    const group = findGroup();
    if (!group) return NextResponse.json({ error: "Target group not found on this project" }, { status: 404, headers: H });
    const tgPath = `${accountPath(cfg)}/projects/${encodeURIComponent(state.cintProjectId || "")}/target-groups/${encodeURIComponent(group.id)}`;

    /* ---------------- launch ---------------- */
    if (b.action === "launch") {
      if (group.status !== "DRAFT" && group.status !== "FAILED") {
        return NextResponse.json({ error: `Target group is ${group.status.toLowerCase()}, not a draft.` }, { status: 400, headers: H });
      }
      const key = crypto.randomUUID();
      const endAt = new Date(group.endAt).getTime() > Date.now() + 2 * 3600 * 1000 ? group.endAt : fieldingWindow(null).endAt;
      const r = await cintApi(prisma, cfg, "POST", `${tgPath}/fielding-run-jobs/launch-from-draft`, {
        body: { end_fielding_at: endAt },
        idempotencyKey: key,
      });
      if (r.status >= 400) {
        group.lastError = cintErrorText(r.body, r.status);
        group.updatedAt = now();
        await saveProjectState(prisma, project.id, state);
        return NextResponse.json({ ok: false, error: group.lastError, state }, { headers: H });
      }
      const loc = r.headers.get("location") || "";
      group.launchJobId = loc.split("/").filter(Boolean).pop() || key;
      group.status = "LAUNCHING";
      group.lastError = null;
      group.updatedAt = now();
      await saveProjectState(prisma, project.id, state);
      // first check right away
      b.action = "refresh";
    }

    /* ---------------- refresh ---------------- */
    if (b.action === "refresh") {
      if (group.status === "LAUNCHING" && group.launchJobId) {
        const r = await cintApi(prisma, cfg, "GET", `${tgPath}/fielding-run-jobs/launch-from-draft/${encodeURIComponent(group.launchJobId)}`);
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
        const r = await cintApi(prisma, cfg, "GET", `${tgPath}/fielding-runs/${encodeURIComponent(group.fieldingRunId)}`);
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
      group.updatedAt = now();
      await saveProjectState(prisma, project.id, state);
      return NextResponse.json({ ok: !group.lastError, error: group.lastError || undefined, group, state }, { headers: H });
    }

    /* ---------------- close ---------------- */
    if (b.action === "close") {
      if (!group.fieldingRunId) return NextResponse.json({ error: "This target group has not gone live." }, { status: 400, headers: H });
      const run = await cintApi(prisma, cfg, "GET", `${tgPath}/fielding-runs/${encodeURIComponent(group.fieldingRunId)}`);
      if (run.status >= 400) return NextResponse.json({ ok: false, error: cintErrorText(run.body, run.status) }, { headers: H });
      const etag = run.headers.get("etag") || (run.body?.version != null ? `W/"${run.body.version}"` : "");
      const r = await cintApi(prisma, cfg, "POST", `${tgPath}/fielding-runs/${encodeURIComponent(group.fieldingRunId)}/complete`, {
        headers: etag ? { "If-Match": etag } : {},
      });
      if (r.status >= 400) return NextResponse.json({ ok: false, error: cintErrorText(r.body, r.status) }, { headers: H });
      group.status = "COMPLETED";
      group.lastError = null;
      group.updatedAt = now();
      await saveProjectState(prisma, project.id, state);
      return NextResponse.json({ ok: true, group, state }, { headers: H });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400, headers: H });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { headers: H });
  }
}
