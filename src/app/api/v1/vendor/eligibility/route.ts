// POST /api/v1/vendor/eligibility
// Before sending a respondent: can they enter this project now?
// Body: { projectId, respondentId, ip? | ipHash?, country?, answers?: { <questionKey>: value | [values] | "a|b" } }
// Answer: { eligible, reasons: [{ code, detail }] } with codes from GET /termination-reasons.
// Only checks we can make up front; the pre-screener still decides at entry.
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { withVendor } from "@/lib/vendor-api/http";
import { regularProjects, routerProjects } from "@/lib/vendor-api/feed";
import { normalizeAnswers, projectChecks, type EligibilityReason } from "@/lib/vendor-api/eligibility";
import { checkEntrySecurity, ipHash } from "@/lib/respondent-security";
import { studyCountries } from "@/lib/survey-routing";

export async function POST(req: Request) {
  return withVendor(req, async (vendor, prisma, origin) => {
    const b = await req.json().catch(() => null);
    const code = String(b?.projectId ?? "").trim();
    const respondentId = String(b?.respondentId ?? "").trim();
    if (!code || !respondentId) {
      return NextResponse.json({ error: "projectId and respondentId are required" }, { status: 400 });
    }
    const opts = { projectCode: code, includeHidden: true };
    const [regular, router] = await Promise.all([
      regularProjects(prisma, vendor, origin, opts),
      routerProjects(prisma, vendor, origin, opts),
    ]);
    const p = regular[0] ?? router[0];
    if (!p) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    const proj = await prisma.project.findUnique({
      where: { code },
      select: {
        id: true, countryCode: true, uniqueIp: true, uniqueIpDepth: true, groupId: true, sentryEnabled: true,
        countries: { select: { countryCode: true } },
      },
    });
    if (!proj) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    const reasons: EligibilityReason[] = projectChecks(p, {
      answers: normalizeAnswers(b?.answers),
      country: b?.country ?? null,
      studyCountries: studyCountries(proj.countryCode, proj.countries),
    });

    const entered = await prisma.supplierEntry.findUnique({
      where: { projectId_supplierCode_externalId: { projectId: proj.id, supplierCode: vendor.supplierCode, externalId: respondentId } },
      select: { id: true },
    });
    if (entered) reasons.push({ code: "ALREADY_ENTERED" });

    const givenHash = /^[0-9a-f]{64}$/i.test(String(b?.ipHash ?? "")) ? String(b.ipHash).toLowerCase() : null;
    const h = givenHash || (await ipHash(b?.ip ?? null));
    const block = await checkEntrySecurity(prisma, {
      projectId: proj.id,
      supplierCode: vendor.supplierCode,
      externalId: respondentId,
      ipHash: h,
      uniqueIp: !!proj.uniqueIp,
      uniqueIpDepth: proj.uniqueIpDepth,
      groupId: proj.groupId,
      sentry: !!proj.sentryEnabled,
    });
    if (block) reasons.push({ code: block });

    return { projectId: p.projectId, respondentId, eligible: reasons.length === 0, reasons };
  });
}
