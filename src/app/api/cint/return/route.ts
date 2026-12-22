// FILE: src/app/api/cint/return/route.ts
// Exit links of the Cint supplier point here: /api/cint/return?s=<status>&rid=<Cint RID>.
// 1) report the respondent's outcome to Cint server-to-server (Complete 5, Screenout 2,
//    Quota full 3, Quality 4), 2) send the respondent back to Cint's callback page.
// The outcome reported is the one Opinion Elite recorded for this respondent; the
// link's status is only used when nothing is recorded, and never for a Complete.
export const runtime = "edge";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import {
  cintCallbackUrl,
  loadCintConfig,
  logS2s,
  outcomeFromParam,
  outcomeToReport,
  s2sStatusFor,
  s2sTransition,
} from "@/lib/cint";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rid = (url.searchParams.get("rid") || url.searchParams.get("RID") || "").trim();
  if (!rid || rid.includes("[")) {
    return NextResponse.json({ error: "Missing respondent ID" }, { status: 400 });
  }
  const back = cintCallbackUrl(rid);
  const prisma = getPrisma();

  try {
    const cfg = await loadCintConfig(prisma);
    if (!cfg.s2sApiKey || !cfg.supplierCode) {
      await logS2s(prisma, { rid, outcome: null, s2s: null, httpStatus: null, ok: false, note: "Cint S2S key or supplier not set up" });
      return NextResponse.redirect(back, 302);
    }

    const rows: { finalOutcome: string | null }[] = await prisma.$queryRaw`
      SELECT "finalOutcome" FROM "SupplierEntry"
      WHERE "supplierCode" = ${cfg.supplierCode} AND "externalId" = ${rid}
      ORDER BY "firstEnteredAt" DESC NULLS LAST
      LIMIT 1`;
    const recorded = rows[0]?.finalOutcome ?? null;
    const outcome = outcomeToReport(recorded, outcomeFromParam(url.searchParams.get("s")));
    const s2s = s2sStatusFor(outcome);

    if (s2s == null) {
      await logS2s(prisma, { rid, outcome, s2s: null, httpStatus: null, ok: false, note: rows.length ? "no final outcome recorded" : "respondent not found" });
      return NextResponse.redirect(back, 302);
    }

    // Cint: wait for the 200 before sending the respondent back
    const r = await s2sTransition(cfg, rid, s2s);
    await logS2s(prisma, { rid, outcome, s2s, httpStatus: r.status, ok: r.ok, note: r.ok ? undefined : r.text });
  } catch (e: any) {
    console.error("[cint/return] failed:", e);
    await logS2s(prisma, { rid, outcome: null, s2s: null, httpStatus: null, ok: false, note: String(e?.message || e).slice(0, 200) }).catch(() => {});
  }
  return NextResponse.redirect(back, 302);
}
