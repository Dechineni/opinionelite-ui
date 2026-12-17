// FILE: src/app/api/router/route/route.ts
//
// Public. POST { sessionId, answers: { [slotKey]: value } }
// Saves the router pre-screener answers, picks a live API survey and returns
// where to send the respondent:
//   - the survey launch URL (client screener judges the rest), or
//   - the supplier's terminate link when nothing matches.

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { vendorRedirect } from "@/lib/vendor-api/redirects";
import {
  TOLUNA_GENDER_QID,
  birthDateForAge,
  isEmployedLabel,
  pickSurvey,
  type Device,
  type RespondentProfile,
  type RouterOption,
} from "@/lib/api-module/router";
import { loadCandidates, loadRouterQuestions, safeJson } from "@/lib/api-module/router-db";

function fillIdentifier(tpl: string, id: string) {
  return tpl
    .replace(/\[identifier\]/gi, encodeURIComponent(id))
    .replace(/\[id\]/gi, encodeURIComponent(id));
}

function genderFor(answerId: string | null, label: string): "Male" | "Female" | null {
  if (answerId === "2000246") return "Male";
  if (answerId === "2000247") return "Female";
  const l = label.trim().toLowerCase();
  if (/^(male|man|homme|masculino|m)$/.test(l)) return "Male";
  if (/^(female|woman|femme|feminino|f)$/.test(l)) return "Female";
  return null;
}

function launchUrl(
  req: Request,
  projectCode: string,
  session: { supplierCode: string; rid: string },
  age: number,
  gender: "Male" | "Female" | null
) {
  const launch = new URL(`/api/projects/${encodeURIComponent(projectCode)}/launch`, new URL(req.url).origin);
  launch.searchParams.set("supplierId", session.supplierCode);
  launch.searchParams.set("id", session.rid);
  launch.searchParams.set("fromPrescreen", "1");
  launch.searchParams.set("birthDate", birthDateForAge(age));
  if (gender) launch.searchParams.set("gender", gender);
  return launch.toString();
}

export async function POST(req: Request) {
  try {
    const prisma = getPrisma();
    const body = await req.json().catch(() => ({} as any));
    const sessionId = String(body?.sessionId || "").trim();
    const raw: Record<string, unknown> =
      body?.answers && typeof body.answers === "object" ? body.answers : {};

    const session = await prisma.routerSession.findUnique({ where: { id: sessionId } });
    if (!session) {
      return NextResponse.json({ error: "Session expired. Please use your link again." }, { status: 404 });
    }
    if (session.status !== "PRESCREEN") {
      // double click / back button: send an already-routed respondent on to the same survey
      if (session.status === "ROUTED" && session.projectId && !session.isTest && session.age != null) {
        const project = await prisma.project.findUnique({
          where: { id: session.projectId },
          select: { code: true },
        });
        if (project) {
          return NextResponse.json({
            redirectUrl: launchUrl(req, project.code, session, session.age, genderFor(session.genderAnswerId, "")),
          });
        }
      }
      return NextResponse.json({ error: "This link was already used." }, { status: 409 });
    }

    const questions = await loadRouterQuestions(prisma, session.locale);

    // ---- turn answers into a respondent profile (provider question ids)
    const profile: RespondentProfile = { age: null, answers: {} };
    let genderAnswerId: string | null = null;
    let genderLabel = "";
    let employed: boolean | null = null;
    const stored: Record<string, unknown> = {};
    const providerProfile: Record<string, string[]> = {};

    for (const q of questions) {
      if (!q.available) continue;
      const v = raw[q.slotKey];
      if (v == null || v === "") continue;

      if (q.controlType === "number") {
        const n = Math.round(Number(v));
        if (!Number.isFinite(n) || n < 10 || n > 110) {
          return NextResponse.json({ error: "Please enter a valid age." }, { status: 400 });
        }
        profile.age = n;
        stored[q.slotKey] = n;
        continue;
      }

      const options = safeJson<RouterOption[]>(q.optionsJson, []);
      const valid = new Set(options.map((o) => o.id));
      const picked = (Array.isArray(v) ? v : [v]).map((x) => String(x)).filter((x) => valid.has(x));
      if (picked.length === 0) continue;

      stored[q.slotKey] = picked;
      if (q.providerQuestionId) profile.answers[q.providerQuestionId] = picked;
      // region/state are derived by the client from location; never send them to its profile
      if (q.providerQuestionId && q.slotKey !== "region" && q.slotKey !== "state") {
        providerProfile[q.providerQuestionId] = picked;
      }

      if (q.slotKey === "gender") {
        genderAnswerId = picked[0];
        genderLabel = options.find((o) => o.id === picked[0])?.label || "";
      }
      if (q.slotKey === "employment") {
        employed = picked.some((id) => isEmployedLabel(options.find((o) => o.id === id)?.label || ""));
      }
    }

    if (profile.age == null) {
      return NextResponse.json({ error: "Please enter your age." }, { status: 400 });
    }

    // ---- pick a survey
    const candidates = await loadCandidates(prisma, {
      countryCode: session.countryCode,
      supplierCode: session.supplierCode,
      rid: session.rid,
    });
    const picked = pickSurvey(candidates, profile, (session.device as Device) || "desktop");
    const now = new Date();

    await prisma.routerSession.update({
      where: { id: session.id },
      data: {
        // slot answers for reports + provider-keyed answers for the client profile
        answersJson: JSON.stringify({ ...stored, __provider: providerProfile }),
        age: profile.age,
        genderAnswerId: genderAnswerId ?? (profile.answers[TOLUNA_GENDER_QID]?.[0] || null),
        employed,
        status: picked ? "ROUTED" : "NO_MATCH",
        matchLevel: picked?.level ?? null,
        projectId: picked?.candidate.projectId ?? null,
        routedAt: picked && !session.isTest ? now : null,
      },
    });

    // ---- test links: show the decision, send nobody anywhere
    if (session.isTest) {
      return NextResponse.json({
        test: true,
        result: picked
          ? {
              project: picked.candidate.projectCode,
              matchLevel: picked.level,
              cpi: picked.candidate.cpi,
              candidates: candidates.length,
            }
          : { project: null, candidates: candidates.length },
      });
    }

    const rs = await prisma.routerSupplier.findUnique({ where: { id: session.routerSupplierId } });
    const supplier = rs
      ? await prisma.supplier.findUnique({
          where: { id: rs.supplierId },
          select: { code: true, terminateUrl: true },
        })
      : null;

    if (!picked) {
      const tpl = (rs && !rs.useVendorRedirects && rs.terminateUrl) || supplier?.terminateUrl || "";
      const redirectUrl = tpl
        ? await vendorRedirect(prisma, {
            url: fillIdentifier(tpl, session.rid),
            supplier: rs?.supplierId,
            outcome: "TERMINATE",
            identifier: session.rid,
          })
        : null;
      return NextResponse.json({ redirectUrl, noMatch: true });
    }

    // track the entrant the same way supplier links do
    await prisma.supplierEntry.upsert({
      where: {
        projectId_supplierCode_externalId: {
          projectId: picked.candidate.projectId,
          supplierCode: session.supplierCode,
          externalId: session.rid,
        },
      },
      create: {
        projectId: picked.candidate.projectId,
        projectCode: picked.candidate.projectCode,
        supplierCode: session.supplierCode,
        externalId: session.rid,
        currentStage: "ENTERED",
        entrySource: "ROUTER",
      },
      update: { lastEnteredAt: now, entryCount: { increment: 1 } },
    });

    const launch = launchUrl(req, picked.candidate.projectCode, session, profile.age, genderFor(genderAnswerId, genderLabel));
    return NextResponse.json({ redirectUrl: launch });
  } catch (err: any) {
    console.error("router route error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
